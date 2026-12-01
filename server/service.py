"""Local reference server for DCM. Run from the project root: python server/service.py."""
import argparse
import asyncio
import json
import math
from pathlib import Path
import sqlite3
import time
from typing import NamedTuple
from urllib.parse import urlsplit
from uuid import uuid4

from aiohttp import WSMsgType, web

ROOT = Path(__file__).resolve().parents[1]
EDITION = 'dcm-winter-preview'
ROOM_CAP = 30
DATABASE = web.AppKey('database', sqlite3.Connection)
HUB = web.AppKey('rooms', dict)
LOCK = web.AppKey('room_lock', asyncio.Lock)


def open_catalog(path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.executescript((ROOT / 'design/schema.sql').read_text(encoding='utf-8'))
    if db.execute('SELECT 1 FROM exhibitions WHERE id=?', (EDITION,)).fetchone():
        return db
    data = json.loads((ROOT / 'dist/exhibition.json').read_text(encoding='utf-8'))
    ex = data['edition']
    with db:
        db.execute('INSERT INTO exhibitions(id,name,title,season,status) VALUES (?,?,?,?,?)',
                   (ex['id'],ex['name'],ex['title'],ex['season'],ex['status']))
        for work in data['works']:
            key = work['id']
            db.execute('INSERT INTO assets VALUES (?,?,?,?,?,?,?)',
                       (key,work['image'],'image/webp',512,512,work['alt'],'AI로 제작한 시안 작품'))
            db.execute('INSERT INTO works VALUES (?,?,?,?,?,?,?,?)',
                       (key,work['title'],work['en'],work['kind'],work['description'],None,1,key))
            db.execute('INSERT INTO placements VALUES (?,?,?,?,?)',
                       (ex['id'],key,int(work['no']),work['wall'],work['offset']))
    return db


async def catalog(request):
    db = request.app[DATABASE]
    eid = request.match_info.get('eid',EDITION)
    ex = db.execute("SELECT * FROM exhibitions WHERE id=? AND status IN ('design_preview','published')",(eid,)).fetchone()
    if not ex:
        raise web.HTTPNotFound()
    rows = db.execute('''SELECT w.id,w.title,w.title_en AS en,w.kind,a.storage_key AS image,
        w.description,a.alt_text AS alt,p.wall,p.offset_m AS offset,printf('%02d',p.slot) AS no
        FROM placements p JOIN works w ON w.id=p.work_id JOIN assets a ON a.id=w.image_id
        WHERE p.exhibition_id=? ORDER BY p.slot''',(eid,))
    keys=('id','name','title','season','status')
    ed={k:ex[k] for k in keys}
    ed['sample'] = ex['status']=='design_preview'
    return web.json_response({'schemaVersion':1,'edition':ed,'works':[dict(x) for x in rows]},
                             headers={'ETag':'"edition-'+str(ex['revision'])+'"','Cache-Control':'no-cache'})


class Guest(NamedTuple):
    socket: web.WebSocketResponse
    pose: dict


def pick_room(rooms, invite):
    if invite:
        if len(rooms.get(invite,{}))>=ROOM_CAP:
            return None
        return invite
    i=1
    while len(rooms.get(f'winter-{i}',{}))>=ROOM_CAP:
        i+=1
    return f'winter-{i}'


def clear_point(x,z):
    if not (-28<=x<=28 and -23<=z<=35): return False
    r=.24
    obstacles=[(-8.7,8.7,-6.26,-6.01),(-8.69,-8.42,-6.26,6.26),(8.42,8.7,-6.26,6.26),
               (-8.65,-2.24,5.96,6.26),(2.24,8.65,5.96,6.26),(-1.95,1.95,-.47,.47)]
    return all(not (a-r<x<b+r and c-r<z<d+r) for a,b,c,d in obstacles)


def next_pose(old,data,elapsed):
    if not isinstance(data,dict) or data.get('t')!='move': return None
    seq,dx,dz=data.get('seq'),data.get('dx'),data.get('dz')
    if type(seq) is not int or seq<=old['seq'] or seq>2**53-1: return None
    if any(type(v) not in (float,int) or not -1<=v<=1 for v in (dx,dz)): return None
    scale=3.5*min(elapsed,.15)/max(1.0,math.hypot(dx,dz))
    x,z=old['x'],old['z']
    if clear_point(x+dx*scale,z): x+=dx*scale
    if clear_point(x,z+dz*scale): z+=dz*scale
    return {'x':round(x,4),'z':round(z,4),'seq':seq}


async def broadcast(peers,frame,skip=None):
    targets=[g.socket for uid,g in peers.items() if uid!=skip and not g.socket.closed]
    if targets:
        await asyncio.gather(*(s.send_json(frame) for s in targets),return_exceptions=True)


async def remove_guest(lock,rooms,room_id,uid):
    async with lock:
        members=rooms.get(room_id,{})
        if members.pop(uid,None):
            await broadcast(members,{'t':'leave','id':uid})
        if not members: rooms.pop(room_id,None)


async def room_socket(request):
    origin=request.headers.get('Origin')
    if origin and urlsplit(origin).netloc!=request.host: raise web.HTTPForbidden()
    invite=request.query.get('room','')
    if invite and (not invite.isascii() or not invite.replace('-','').isalnum() or len(invite)>32):
        raise web.HTTPBadRequest(text='Invalid room')
    ws=web.WebSocketResponse(heartbeat=25,max_msg_size=2048)
    await ws.prepare(request)
    rooms=request.app[HUB]; lock=request.app[LOCK]; uid=uuid4().hex[:12]
    room_id=None
    try:
        async with lock:
            room_id=pick_room(rooms,invite)
            if room_id is not None:
                room=rooms.setdefault(room_id,{})
                pose={'x':0.0,'z':8.45,'seq':0}
                room[uid]=Guest(ws,pose)
                await ws.send_json({'t':'snapshot','self':uid,'room':room_id,'capacity':ROOM_CAP,
                                    'peers':{k:g.pose for k,g in room.items()}})
                await broadcast(room,{'t':'join','id':uid,'pose':pose},skip=uid)
        if room_id is None:
            await ws.send_json({'t':'error','code':'ROOM_FULL'})
            await ws.close()
            return ws
        last=time.monotonic()-.10
        async for msg in ws:
            if msg.type!=WSMsgType.TEXT: continue
            try: data=json.loads(msg.data)
            except (ValueError,RecursionError):continue
            now=time.monotonic()
            if now-last<.075:continue
            new=next_pose(pose,data,now-last)
            if new:
                async with lock:
                    pose.update(new);last=now
                    await broadcast(room,{'t':'pose','id':uid,'pose':pose,'server_ms':round(time.time()*1000)})
    finally:
        if room_id:
            # A socket closing may cancel the HTTP handler after the close reply.
            # Let room cleanup and the notification to the remaining clients finish.
            await asyncio.shield(remove_guest(lock,rooms,room_id,uid))
    return ws


def make_app(db_path):
    app=web.Application();app[DATABASE]=open_catalog(db_path);app[HUB]={};app[LOCK]=asyncio.Lock()
    async def close_db(app): app[DATABASE].close()
    async def index(_):return web.FileResponse(ROOT/'dist/index.html')
    async def room_client(_):return web.FileResponse(ROOT/'server/room-client.html')
    app.on_cleanup.append(close_db)
    app.router.add_get('/api/v1/exhibitions/{eid}',catalog)
    app.router.add_get('/exhibition.json',catalog)
    app.router.add_get('/api/v1/rooms/ws',room_socket)
    app.router.add_get('/room-lab',room_client)
    app.router.add_get('/',index)
    app.router.add_static('/',ROOT/'dist',show_index=False)
    return app


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host',default='127.0.0.1');parser.add_argument('--port',type=int,default=8080)
    parser.add_argument('--db',default=str(ROOT/'dcm-demo.sqlite3'))
    args=parser.parse_args();web.run_app(make_app(args.db),host=args.host,port=args.port)

