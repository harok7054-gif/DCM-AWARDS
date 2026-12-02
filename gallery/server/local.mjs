import http from 'node:http';
import {Readable} from 'node:stream';
import {createReadStream} from 'node:fs';
import {readFile,stat,mkdir,writeFile,rename} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import {safeManagement,mediaMax,contentMax} from './management.js';
import {staticAssetReply} from './static-assets.js';
import {audioMax} from './audio.js';
import {roomRequest} from './room.js';
import {sourceZip,zipFilename} from '../scripts/source-zip.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),web=resolve(root,'web');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.mp3':'audio/mpeg','.zip':'application/zip'};
export async function openDatabase(filename=':memory:'){
  const sql=new DatabaseSync(filename);sql.exec('PRAGMA journal_mode=WAL;');
  sql.exec('CREATE TABLE IF NOT EXISTS local_migrations(name text PRIMARY KEY NOT NULL)');
  const journal=JSON.parse(await readFile(resolve(root,'drizzle/meta/_journal.json'),'utf8'));
  for(const {tag} of journal.entries){
    const name=tag.split('_')[0];
    if(sql.prepare('SELECT name FROM local_migrations WHERE name=?').get(name))continue;
    const migration=await readFile(resolve(root,'drizzle',tag+'.sql'),'utf8');
    sql.exec('BEGIN IMMEDIATE');
    try{
      if(!sql.prepare('SELECT name FROM local_migrations WHERE name=?').get(name)){
        sql.exec(migration);sql.prepare('INSERT INTO local_migrations VALUES (?)').run(name);
      }
      sql.exec('COMMIT');
    }catch(e){sql.exec('ROLLBACK');throw e;}
  }
  function statement(source,values=[]){
    const result=()=>({results:sql.prepare(source).all(...values)});
    return {bind:(...args)=>statement(source,args),all:async()=>result(),first:async()=>sql.prepare(source).get(...values)??null,
      run:async()=>sql.prepare(source).run(...values),execute:result};
  }
  return {prepare:statement,async batch(stmts){sql.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>s.execute());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}},close:()=>sql.close()};
}
const baseCatalog=JSON.parse(await readFile(resolve(web,'exhibition.json'),'utf8'));
export function localMedia(dir){
  return {async head(k){const s=await stat(resolve(dir,k)).catch(()=>null);return s?{size:s.size}:null;},
    async get(k,options){const path=resolve(dir,k),meta=await stat(path).catch(()=>null);if(!meta)return null;
      const range=options?.range,stream=createReadStream(path,range?{start:range.offset,end:range.offset+range.length-1}:undefined);
      return {size:meta.size,body:Readable.toWeb(stream)};},
    async put(k,bytes){await mkdir(dir,{recursive:true});const tmp=resolve(dir,'.'+randomBytes(10).toString('hex'));
      await writeFile(tmp,bytes);await rename(tmp,resolve(dir,k));}};
}
export function makeServer(db,{adminAuth='',publicOrigin='',mediaDir=resolve(root,'.room-data/media')}={}){
  let archive;
  const media=localMedia(mediaDir),fileDigests=new Map();
  return http.createServer(async (req,res)=>{
    try{
      const origin=publicOrigin||'http://'+req.headers.host,url=new URL(req.url,origin);
      if(url.pathname.startsWith('/api/')){
        const chunks=[];let len=0;
        const limit=url.pathname==='/api/admin/media'?mediaMax:url.pathname==='/api/admin/audio'?audioMax:url.pathname==='/api/admin/content'?contentMax:16500;
        for await(const chunk of req){len+=chunk.length;if(len>limit){res.writeHead(413);res.end();return;}chunks.push(chunk);}
        const body=Buffer.concat(chunks),headers=new Headers();
        for(const [key,value] of Object.entries(req.headers))if(value&&!key.startsWith('oai-'))headers.set(key,String(value));
        const init={method:req.method,headers};if(!['GET','HEAD'].includes(req.method))init.body=body;
        const request=new Request(url,init);
        const reply=url.pathname.startsWith('/api/room/')?await roomRequest(request,db):await safeManagement(request,{DB:db,MEDIA:media,GALLERY_ADMIN_AUTH:adminAuth,LOCAL_CLIENT_IP:req.socket.remoteAddress},baseCatalog);
        const out=Object.fromEntries(reply.headers);
        res.writeHead(reply.status,out);
        if(reply.ok&&reply.body&&(url.pathname==='/api/room/stream'||url.pathname.startsWith('/api/audio/'))){
          res.flushHeaders();const source=Readable.fromWeb(reply.body);
          res.on('close',()=>source.destroy());source.on('error',()=>res.end());source.pipe(res);
        }else res.end(Buffer.from(await reply.arrayBuffer()));return;
      }
      if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
      if(url.pathname==='/downloads/DCM_Awards_Demo.zip'){
        if(!archive)archive=sourceZip(root).catch(e=>{archive=null;throw e;});
        const bytes=await archive;
        res.writeHead(200,{'content-type':'application/zip','content-length':bytes.length,'x-content-type-options':'nosniff',
          'content-disposition':'attachment; filename="'+zipFilename+'"','cache-control':'private, no-cache'});
        res.end(req.method==='HEAD'?undefined:bytes);return;
      }
      const path=resolve(web,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':['/admin','/guide','/awards'].includes(url.pathname)?url.pathname+'.html':url.pathname));if(!path.startsWith(web+sep)){res.writeHead(404);res.end();return;}
      const meta=await stat(path).catch(()=>null);if(!meta?.isFile()){res.writeHead(404);res.end();return;}
      const type=mime[extname(path)]||'application/octet-stream';
      let bytes,entry=fileDigests.get(path);
      if(!entry||entry.mtime!==meta.mtimeMs||entry.size!==meta.size){
        bytes=await readFile(path);entry={mtime:meta.mtimeMs,size:bytes.length,digest:createHash('sha256').update(bytes).digest('hex')};fileDigests.set(path,entry);
      }
      // Defer disk reads on HEAD and successful revalidation.
      const request=new Request(url,{method:req.method,headers:req.headers});
      const reply=await staticAssetReply(request,url,{type,...entry},()=>bytes??readFile(path));
      res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(reply.body?Buffer.from(await reply.arrayBuffer()):undefined);

    }catch(e){console.error('Gallery request failed:',e.message);if(!res.headersSent)res.writeHead(500);res.end();}
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const flag=(...names)=>{for(const name of names){const i=process.argv.indexOf(name);if(i>=0&&process.argv[i+1])return process.argv[i+1];}return null;};
  const host=flag('--host','--hostname','-H')||process.env.HOST||'127.0.0.1';
  const port=Number(flag('--port','-p')||process.env.PORT||8000);
  await mkdir(resolve(root,'.room-data'),{recursive:true});const db=await openDatabase(resolve(root,'.room-data/gallery.sqlite3'));
  const configPath=resolve(root,'.room-data/admin-auth.json');
  const adminAuth=process.env.GALLERY_ADMIN_AUTH||await readFile(configPath,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;});
  if(!adminAuth)console.log('운영실 최초 설정은 node scripts/set-admin.mjs 로 진행하세요.');
  makeServer(db,{adminAuth,publicOrigin:process.env.GALLERY_PUBLIC_ORIGIN||''}).listen(port,host,()=>console.log('DCM gallery http://'+host+':'+port+'/'));
}
