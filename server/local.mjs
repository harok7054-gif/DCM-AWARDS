import http from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {roomRequest} from './room.js';
import {sourceZip,zipFilename} from '../scripts/source-zip.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),web=resolve(root,'web');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.txt':'text/plain; charset=utf-8','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.zip':'application/zip'};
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
export function makeServer(db){
  let archive;
  return http.createServer(async (req,res)=>{
    try{
      const origin='http://'+req.headers.host,url=new URL(req.url,origin);
      if(url.pathname.startsWith('/api/room/')){
        const chunks=[];let len=0;for await(const chunk of req){len+=chunk.length;if(len>4096){res.writeHead(413);res.end();return;}chunks.push(chunk);}
        // Proxies may terminate HTTPS before forwarding to this local preview.
        const originalOrigin=req.headers.origin;
        if(originalOrigin&&new URL(originalOrigin).host===url.host)url.protocol=new URL(originalOrigin).protocol;
        const init={method:req.method,headers:req.headers};if(!['GET','HEAD'].includes(req.method))init.body=Buffer.concat(chunks);
        const reply=await roomRequest(new Request(url,init),db);res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(Buffer.from(await reply.arrayBuffer()));return;
      }
      if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
      if(url.pathname==='/downloads/DCM_Awards_Demo.zip'){
        if(!archive)archive=sourceZip(root).catch(e=>{archive=null;throw e;});
        const bytes=await archive;
        res.writeHead(200,{'content-type':'application/zip','content-length':bytes.length,'x-content-type-options':'nosniff',
          'content-disposition':'attachment; filename="'+zipFilename+'"','cache-control':'private, no-cache'});
        res.end(req.method==='HEAD'?undefined:bytes);return;
      }
      const path=resolve(web,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!path.startsWith(web+sep)){res.writeHead(404);res.end();return;}
      const meta=await stat(path).catch(()=>null);if(!meta?.isFile()){res.writeHead(404);res.end();return;}
      res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream','content-length':meta.size,'cache-control':'no-cache'});
      res.end(req.method==='HEAD'?undefined:await readFile(path));
    }catch(e){console.error('Gallery request failed:',e.message);if(!res.headersSent)res.writeHead(500);res.end();}
  });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const flag=(...names)=>{for(const name of names){const i=process.argv.indexOf(name);if(i>=0&&process.argv[i+1])return process.argv[i+1];}return null;};
  const host=flag('--host','--hostname','-H')||process.env.HOST||'127.0.0.1';
  const port=Number(flag('--port','-p')||process.env.PORT||8000);
  await mkdir(resolve(root,'.room-data'),{recursive:true});const db=await openDatabase(resolve(root,'.room-data/gallery.sqlite3'));
  makeServer(db).listen(port,host,()=>console.log('DCM gallery http://'+host+':'+port+'/'));
}

