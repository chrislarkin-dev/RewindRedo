import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,open,readFile,rm,symlink,unlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {acquireControl} from '../engine-control.mjs';

const dir=await mkdtemp(join(tmpdir(),'Rewind Restart-'));
const marker=join(dir,'engine-control.lock');
try {
  const controller=new URL('../engine-control.mjs',import.meta.url);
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
