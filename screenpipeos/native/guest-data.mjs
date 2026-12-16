// Synthetic rows and user-selected public WebKit snapshots for the guest build only.
import {DatabaseSync} from 'node:sqlite';
import {existsSync,copyFileSync,mkdirSync} from 'node:fs';
import {resolve,basename} from 'node:path';
import {homedir} from 'node:os';
const root=resolve(homedir(),'Library/Application Support/RewindRedo Guest Demo');
if(root!==process.env.SCREENPIPEOS_DATA_DIR||!existsSync(resolve(root,'db.sqlite')))throw Error('Start Browse only in the guest demo.');
const media=resolve(root,'data/demo');
mkdirSync(media,{recursive:true,mode:0o700});
const db=new DatabaseSync(resolve(root,'db.sqlite'));
db.exec('PRAGMA busy_timeout=3000; BEGIN IMMEDIATE');
const frame=db.prepare('INSERT INTO frames(timestamp,full_text,accessibility_text,snapshot_path,app_name,window_name,device_name) VALUES(?,?,?,?,?,?,?)');
function insert(when,text,file,app,title) {
  frame.run(when,text,text,resolve(media,file),app,title,'Guest demo');
}
const [action,filename,title,path]=process.argv.slice(2);
if(action==='seed') {
  if(!db.prepare("SELECT 1 FROM frames WHERE device_name='Guest demo' AND app_name='Preview' LIMIT 1").get()){
    for(const f of ['cover.jpg','monday.jpg','review.wav'])copyFileSync(resolve('samples',f),resolve(media,f));
    const speaker=db.prepare("INSERT INTO speakers(name,metadata) VALUES('', '{}')").run().lastInsertRowid;
    const chunk=db.prepare("INSERT INTO audio_chunks(file_path,timestamp,transcription_status) VALUES(?,?,'transcribed')").run(resolve(media,'review.wav'),'2026-12-14T15:15:00Z').lastInsertRowid;
    db.prepare('INSERT INTO audio_transcriptions(audio_chunk_id,offset_index,timestamp,transcription,device,start_time,end_time,speaker_id) VALUES(?,0,?,?,?,0,2.6,?)').run(chunk,'2026-12-14T15:15:00Z','Use the blue from the first Glacier cover.','Design review',speaker);
    insert('2026-12-14T15:16:00Z','Glacier / Cover 01 / #245BFF','cover.jpg','Preview','Cover 01');
    insert('2026-12-14T15:18:00Z','Monday · Studio board · In the works','monday.jpg','Preview','Studio board');
  }
} else if(action==='page' && basename(filename)===filename && /^[a-f0-9-]+\.jpg$/i.test(filename) && existsSync(resolve(media,filename))) {
  insert(new Date().toISOString(),title+' · www.apple.com'+path,filename,'Apple.com',title);
} else throw Error('Unsupported guest demo action');
db.exec('COMMIT');
db.close();
