#!/usr/bin/env python3
import argparse, json, time, urllib.parse, urllib.error
from fixture import directory, auth, request
p=argparse.ArgumentParser();p.add_argument('data');p.add_argument('--port',type=int,default=3031);p.add_argument('--destructive-fixture-checks',action='store_true');a=p.parse_args()
data=directory(a.data)
assert (data/'FIXTURE.json').is_file()
base=f'http://127.0.0.1:{a.port}';token=auth(data)
def api(path,payload=None):
    with request(base,token,path,payload) as r:return json.load(r)
status=api('/history/status');assert status['storage_available'];assert not status['retention']['enabled']
assert api('/history/bounds')['earliest']['timestamp'].startswith('2024')
for asc in ['true','false']:
    cursor=None;ids=[]
    while True:
        params={'limit':5,'ascending':asc}
        if cursor:params['cursor']=cursor
        page=api('/history?'+urllib.parse.urlencode(params));ids += [r['id'] for r in page['items']]
        cursor=page['next_cursor']
        if not cursor:break
    assert len(ids)==42 and len(set(ids))==42,(len(ids),len(set(ids)))
old=api('/history?'+urllib.parse.urlencode({'q':'YEAR-OLD-ANCHOR','ascending':'true','limit':2}))
assert len(old['items'])==2 and old['next_cursor']
with request(base,token,old['items'][0]['media_url']) as r:
    assert r.status==200 and r.read(2)==b'\xff\xd8'
audio=api('/history?'+urllib.parse.urlencode({'q':'synthetic transcript','ascending':'true','limit':1}))['items'][0]
with request(base,token,audio['media_url'],extra={'Range':'bytes=0-15'}) as r:
    assert r.status==206 and len(r.read())==16
for extra in [{'Host':'127.0.0.1.evil.test:'+str(a.port)},{'Origin':'https://evil.test'},{'Origin':'http://localhost.evil.test'}]:
    try:request(base,token,'/history',extra=extra);raise AssertionError('unsafe origin accepted')
    except urllib.error.HTTPError as e:assert e.code==403
try:api('/retention/run',{});raise AssertionError('disabled retention ran')
except urllib.error.HTTPError as e:assert e.code==400
assert api('/history/bounds')['earliest']['timestamp'].startswith('2024')
print('PASS all-time pagination: 42 records, both orders, ties; old search/JPEG/audio range; origin/Host guards; indefinite retains oldest')
if a.destructive_fixture_checks:
    assert data.name=='retention', 'destructive checks use a separate retention fixture'
    api('/data/delete-range',{'start':'2026-06-01T00:00:00Z','end':'2026-06-02T00:00:00Z','local_only':True})
    assert len(api('/history?limit=100')['items'])==28
    api('/retention/configure',{'enabled':True,'retention_days':90,'mode':'all'})
    api('/retention/run',{})
    for _ in range(60):
        s=api('/retention/status')
        if s['last_cleanup']:break
        time.sleep(1)
    assert s['last_cleanup'] and not s['last_error'],s
    remaining=api('/history?limit=100')['items']
    assert len(remaining)==14 and all(not r['timestamp'].startswith('2024') for r in remaining)
    print('PASS deliberate deletion (14 records) and finite retention (14 old records); 14 fresh records preserved')
