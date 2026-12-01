"""Functional checks on a temporary catalog and loopback server. Run: python server/verify.py"""
import asyncio
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory

from aiohttp.test_utils import TestClient, TestServer
from service import EDITION, ROOT, open_catalog, make_app


async def frame(ws,kind,uid=None):
    while True:
        data=await ws.receive_json(timeout=3)
        if data['t']==kind and (uid is None or data.get('id')==uid): return data


async def run(path):
    app=make_app(path)
    async with TestClient(TestServer(app)) as http:
        async with http.get('/api/v1/exhibitions/'+EDITION) as resp:
            expected=json.loads((ROOT/'dist/exhibition.json').read_text(encoding='utf-8'))
            assert resp.status==200 and (await resp.json())==expected
        async with http.get('/room-lab') as resp:
            assert resp.status==200 and 'new WebSocket' in await resp.text()
        print('PASS  published catalog matches six browser works; room client loads')
        clients=[]
        async def join(q=''):
            w=await http.ws_connect('/api/v1/rooms/ws'+q);clients.append(w)
            return w,await w.receive_json(timeout=3)
        a,ax=await join();b,bx=await join()
        assert len(bx['peers'])==2 and ax['self'] in bx['peers']
        assert (await frame(a,'join'))['id']==bx['self']
        await a.send_json({'t':'move','seq':1,'dx':1,'dz':0})
        pa,pb=await asyncio.gather(frame(a,'pose',ax['self']),frame(b,'pose',ax['self']))
        assert pa['pose']==pb['pose'] and 0<pa['pose']['x']<=.525
        print('PASS  two separate WebSockets receive the same server-set position')
        await b.close();assert (await frame(a,'leave'))['id']==bx['self']
        r,rx=await join();assert bx['self'] not in rx['peers'] and ax['self'] in rx['peers']
        print('PASS  departed visitor removed from later snapshots')
        for _ in range(28):
            _,snap=await join();assert snap['room']==ax['room']
        other,ox=await join();assert ox['room']!=ax['room'] and len(ox['peers'])==1
        full,fx=await join('?room='+ax['room']);assert fx['code']=='ROOM_FULL'
        await asyncio.sleep(.1);await a.send_json({'t':'move','seq':2,'dx':0,'dz':-1})
        await frame(r,'pose',ax['self'])
        try: await other.receive_json(timeout=.15)
        except asyncio.TimeoutError: pass
        else: raise AssertionError('movement leaked across rooms')
        print('PASS  30-seat room, overflow allocation, full invitations and room isolation')
        await asyncio.gather(*(w.close() for w in clients))
    db=open_catalog(path)
    db.execute("INSERT INTO events VALUES ('event',?,'voting','설계 시험',10,100,'scheduled')",(EDITION,))
    db.execute("INSERT INTO ballot_rounds VALUES ('round',?,'event','open',10,100,1,'{}')",(EDITION,))
    for work in ['threshold','dove']:
        db.execute("INSERT INTO candidates VALUES ('round',?,?,'{}')",(EDITION,work))
    db.execute("INSERT INTO votes VALUES ('round','voter-key','threshold','attempt-1',20)")
    try: db.execute("INSERT INTO votes VALUES ('round','voter-key','dove','attempt-2',21)")
    except sqlite3.IntegrityError: pass
    else: raise AssertionError('duplicate ballot')
    try: db.execute("INSERT INTO votes VALUES ('round','voter-2','unlisted','attempt-3',21)")
    except sqlite3.IntegrityError: pass
    else: raise AssertionError('unlisted candidate')
    db.rollback();db.close()
    print('PASS  database persists catalog; SQL blocks duplicate voting and unlisted choices')


if __name__=='__main__':
    with TemporaryDirectory() as d: asyncio.run(run(Path(d)/'catalog.sqlite3'))

