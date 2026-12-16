#!/usr/bin/env python3
"""Synthetic history only; refuses any path outside this checkout's test directory."""
import argparse, datetime, json, math, os, pathlib, shutil, sqlite3, struct, subprocess, urllib.request, urllib.parse, wave
from PIL import Image, ImageDraw, ImageFont
ROOT = pathlib.Path(__file__).resolve().parents[2]
TEST = ROOT / '.screenpipeos-test'

def directory(value):
    p = pathlib.Path(value).resolve()
    if not p.is_relative_to(TEST) or not (p/'db.sqlite').is_file():
        raise SystemExit('Only an engine-initialized .screenpipeos-test directory is permitted')
    return p

def auth(data):
    env = dict(os.environ, SCREENPIPE_DATA_DIR=str(data), SCREENPIPE_NO_UPDATE_CHECK='1', SCREENPIPE_NO_REMINDERS='1')
    return subprocess.check_output([str(ROOT/'target/debug/screenpipe'),'auth','token'],env=env,text=True).strip()

def request(base, token, path, payload=None, extra=None):
    headers={'Authorization':'Bearer '+token, **(extra or {})}
    body=None
    if payload is not None:
        body=json.dumps(payload).encode();headers['Content-Type']='application/json'
    req=urllib.request.Request(base+path,data=body,headers=headers)
    return urllib.request.urlopen(req,timeout=25)

def seed(data):
    c=sqlite3.connect(data/'db.sqlite')
    if c.execute('select count(*) from frames').fetchone()[0] or c.execute('select count(*) from audio_transcriptions').fetchone()[0]:
        raise SystemExit('Refusing to seed nonempty history')
    media=data/'data'/'fixtures';media.mkdir(parents=True,exist_ok=True)
    img=Image.new('RGB',(1120,700),'#13243a');d=ImageDraw.Draw(img)
    font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',36)
    d.text((70,90),'ScreenpipeOS | Shared history',font=font,fill='#86e2c1')
    d.text((70,200),'YEAR-OLD-ANCHOR',font=font,fill='white')
    d.text((70,285),'Synthetic fixture / January 2024',font=font,fill='white')
    d.text((70,430),'One engine. Two interfaces.',font=font,fill='#aabbd0')
    img.save(media/'year-old.jpg')
    with wave.open(str(media/'tone.wav'),'wb') as w:
        w.setparams((1,2,16000,0,'NONE','not compressed'))
        w.writeframes(b''.join(struct.pack('<h',int(4000*math.sin(2*math.pi*440*i/16000))) for i in range(32000)))
    dates=['2024-01-15T12:00:00+00:00','2026-06-01T12:00:00+00:00',datetime.datetime.now(datetime.timezone.utc).isoformat()]
    for date in dates:
        for n in range(7):
            jpg=media/f'{date[:10]}-{n}.jpg';wav=media/f'{date[:10]}-{n}.wav'
            shutil.copyfile(media/'year-old.jpg',jpg);shutil.copyfile(media/'tone.wav',wav)
            text=f'YEAR-OLD-ANCHOR shared history synthetic screen {n}' if date.startswith('2024') else f'SHARED-HISTORY synthetic screen {n}'
            c.execute('INSERT INTO frames(timestamp,full_text,accessibility_text,snapshot_path,app_name,window_name,device_name) VALUES(?,?,?,?,?,?,?)',(date,text,text,str(jpg),'Fixture','Shared history','Synthetic'))
            chunk=c.execute("INSERT INTO audio_chunks(file_path,timestamp,transcription_status) VALUES(?,?,'transcribed')",(str(wav),date)).lastrowid
            c.execute('INSERT INTO audio_transcriptions(audio_chunk_id,offset_index,timestamp,transcription,device,start_time,end_time) VALUES(?,0,?,?,?,0,2)',(chunk,date,f'SHARED-HISTORY synthetic transcript {n}','Synthetic tone'))
    c.commit();c.close()
    (data/'FIXTURE.json').write_text(json.dumps({'synthetic':True,'dates':dates,'records':42},indent=2))
    print('Seeded 42 synthetic records, including 14 from 2024 and timestamp ties')

def fresh(data):
    if not (data/'FIXTURE.json').exists():raise SystemExit('Fixture marker missing')
    now=datetime.datetime.now(datetime.timezone.utc).isoformat()
    c=sqlite3.connect(data/'db.sqlite')
    text='FRESH-SHARED-CAPTURE synthetic acceptance record'
    rid=c.execute('INSERT INTO frames(timestamp,full_text,accessibility_text,snapshot_path,app_name,window_name,device_name) VALUES(?,?,?,?,?,?,?)',(now,text,text,str(data/'data/fixtures/year-old.jpg'),'Fixture','Fresh capture','Synthetic')).lastrowid
    c.commit();c.close();print(json.dumps({'id':f'screen:{rid}','timestamp':now,'synthetic':True}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('action',choices=['seed','fresh']);p.add_argument('data');a=p.parse_args()
    {'seed':seed,'fresh':fresh}[a.action](directory(a.data))
