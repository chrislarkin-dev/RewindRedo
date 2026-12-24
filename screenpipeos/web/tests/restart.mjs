import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,open,readFile,rm,symlink,unlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {acquireControl,consumePause} from '../engine-control.mjs';

const dir=await mkdtemp(join(tmpdir(),'Rewind Restart-'));
const marker=join(dir,'engine-control.lock');
try {
  const ticket=join(dir,'pending-pause.id');
  const token='11111111-2222-4333-8444-555555555555';
  await writeFile(ticket,token);
  const stop=await acquireControl(dir,'stop');
  await unlink(ticket);
  await stop();
  const start=await acquireControl(dir,'start');
  try {
    await assert.rejects(consumePause(token,dir),/cancelled/);
    await writeFile(ticket,token);
    await assert.rejects(consumePause(token.replace('1','2'),dir),/cancelled/);
    await consumePause(token,dir);
    await assert.rejects(consumePause(token,dir),/cancelled/);
  } finally { await start(); }
  console.log('PASS stop before startup lock, replacement and replay refusal');
  const controller=new URL('../engine-control.mjs',import.meta.url);
  // Exercise the actual CLI entry point in a child with a disposable home,
  // a browse-only controller and no engine binary in the fixture repo.
  const support=join(dir,'Library/Application Support/RewindRedo');
  await mkdir(support,{recursive:true});
  const script=new URL('../../scripts/control.mjs',import.meta.url);
  const source=await readFile(script,'utf8');
  const fixture=source.replace("from '../web/storage.mjs'", "from '"+new URL('../storage.mjs',import.meta.url).href+"'")
    .replace("from '../web/engine-control.mjs'", "from '"+controller.href+"'")
    .replace('createEngineControl({repo,','createEngineControl({capture:false,repo,');
  const entry=join(dir,'scripts/control.mjs');
  await mkdir(join(dir,'scripts'));
  await writeFile(entry,fixture);
  const attempt=()=>execFileSync(process.execPath,[entry,'start'],{
    env:{HOME:dir,SCREENPIPEOS_DATA_DIR:join(dir,'history'),RR_PAUSE_TOKEN:token},
    stdio:'pipe',timeout:5000
  });
  const approval=join(support,'pending-pause.id');
  await writeFile(approval,token);
  await unlink(approval);
  const cancelled=e=>e.status===1 && e.stderr.toString().includes('Timed resume was cancelled');
  assert.throws(attempt,cancelled);
  await writeFile(approval,token.replace('1','2'));
  assert.throws(attempt,cancelled);
  assert.equal(await readFile(approval,'utf8'),token.replace('1','2'));
  console.log('PASS child controller rejects revoked and superseded resume approvals');
  const abandon="const {acquireControl}=await import(process.argv[1]); await acquireControl(process.argv[2]); process.exit(0)";
  execFileSync(process.execPath,['--input-type=module','-e',abandon,controller.href,dir]);
  assert.equal((await readFile(marker)).length,0);
  const first=await acquireControl(dir);
  await assert.rejects(acquireControl(dir),/in progress/);
  if (process.platform === 'darwin') {
    const pending=acquireControl(dir,'stop');
    const delay=new Promise(resolve=>setTimeout(()=>resolve('waiting'),120));
    assert.equal(await Promise.race([pending,delay]),'waiting');
    await first();
    const releaseStop=await pending;
    try {
      await assert.rejects(acquireControl(dir,'start'),/in progress/);
      const began=performance.now();
      await assert.rejects(acquireControl(dir,'stop'),/in progress/);
      assert.ok(performance.now()-began>=2500);
      await assert.rejects(acquireControl(dir,'browse'),/in progress/);
    } finally { await releaseStop(); }
    console.log('PASS queued stop, stop timeout and exclusive ownership');
  } else await first();
  const legacy=await open(marker,'wx');
  try { await assert.rejects(acquireControl(dir),/in progress/); }
  finally { await legacy.close(); }
  const contenders=await Promise.allSettled(Array.from({length:5},()=>acquireControl(dir)));
  const winners=contenders.filter(r=>r.status==='fulfilled');
  assert.equal(winners.length,1);
  await winners[0].value();
  await writeFile(marker,'unexpected');
  await assert.rejects(acquireControl(dir),/Unrecognized/);
  assert.equal(await readFile(marker,'utf8'),'unexpected');
  await unlink(marker);
  await symlink(join(dir,'engine-control.guard'),marker);
  await assert.rejects(acquireControl(dir),/Unrecognized/);
  console.log('PASS interrupted controller, live legacy owner, concurrent attempts, unknown file and symlink refusal');
} finally { await rm(dir,{recursive:true,force:true}); }
