#!/usr/bin/env python3
"""Preview media path changes in a copied ScreenpipeOS DB. Stop engine first."""
import argparse, pathlib, sqlite3, subprocess, time
p=argparse.ArgumentParser();p.add_argument('old');p.add_argument('new');p.add_argument('--apply',action='store_true');a=p.parse_args()
old=pathlib.Path(a.old).resolve();new=pathlib.Path(a.new).resolve();db=new/'db.sqlite'
assert old!=new and db.is_file(), 'Copy the complete directory to a different existing destination first'
if subprocess.run(['lsof','-t',str(db)],capture_output=True,text=True).stdout.strip():
    raise SystemExit('Database is open. Stop the engine and other DB readers first.')
source=str(old)+'/'
c=sqlite3.connect(db)
targets=[('frames','snapshot_path'),('video_chunks','file_path'),('audio_chunks','file_path')]
for table,column in targets:
    rows=c.execute(f'SELECT {column} FROM {table} WHERE substr({column},1,?)=?',(len(source),source)).fetchall()
    missing=sum(not (new/path[len(source):]).is_file() for (path,) in rows)
    print(table, 'paths:',len(rows),'missing destination files:',missing)
if not a.apply:raise SystemExit('Preview only. Add --apply after reviewing and confirming the complete copy.')
backup=new/f'db.before-relocation-{time.time_ns()}.sqlite'
with sqlite3.connect(backup) as dest:c.backup(dest)
with c:
    for table,column in targets:
        c.execute(f'UPDATE {table} SET {column}=? || substr({column},?) WHERE substr({column},1,?)=?',(str(new)+'/',len(source)+1,len(source),source))
print('Updated copied database. Backup:',backup)
