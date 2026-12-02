import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {dirname,extname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {crc32,deflateRawSync} from 'node:zlib';

export const zipFilename='DCM_Awards_Park_v8_2.zip';
const originalMedia=new Set(['.webp','.woff','.png','.mp3']);
const sourceTypes=new Set(['.md','.py','.js','.mjs','.sql','.json','.html','.txt','.svg']);
const webTypes=new Set([...originalMedia,'.js','.html','.css','.json','.txt']);
const archiveDate=((2026-1980)<<9)|(12<<5)|2;
async function collect(root,dir,allowed,entries){
  for(const entry of await readdir(join(root,dir),{withFileTypes:true})){
    if(entry.name.startsWith('.')||entry.name==='__pycache__'||(dir==='web'&&entry.name==='downloads'))continue;
    const name=dir+'/'+entry.name;
    if(entry.isDirectory())await collect(root,name,allowed,entries);
    else if(entry.isFile()&&allowed.has(extname(name)))entries.set(name,await readFile(join(root,name)));
  }
}
// Local development and hosted builds share the same deterministic, standard ZIP.
export async function sourceZip(root){
  const entries=new Map();
  await collect(root,'web',webTypes,entries);
  for(const dir of ['server','scripts','design','drizzle'])await collect(root,dir,sourceTypes,entries);
  for(const name of ['README.md','package.json'])entries.set(name,await readFile(join(root,name)));
  entries.set('.openai/hosting.json',Buffer.from('{"d1":"DB","r2":"MEDIA"}\n'));
  const dataParts=[],directory=[];let offset=0;
  for(const name of [...entries.keys()].sort()){
    const bytes=entries.get(name),path=Buffer.from(name,'utf8'),method=originalMedia.has(extname(name))?0:8;
    const compressed=method===0?bytes:deflateRawSync(bytes),crc=crc32(bytes);
    // The local header and central-directory record share method, flags, date, CRC and sizes.
    const common=Buffer.alloc(24);
    common.writeUInt16LE(20,0);common.writeUInt16LE(0x800,2);
    common.writeUInt16LE(method,4);common.writeUInt16LE(archiveDate,8);
    common.writeUInt32LE(crc,10);common.writeUInt32LE(compressed.length,14);
    common.writeUInt32LE(bytes.length,18);common.writeUInt16LE(path.length,22);
    const header=Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50,0);common.copy(header,4);
    dataParts.push(header,path,compressed);
    const record=Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50,0);record.writeUInt16LE(0x0314,4);common.copy(record,6);
    record.writeUInt32LE(0o100644*65536,38);record.writeUInt32LE(offset,42);
    directory.push(record,path);offset+=header.length+path.length+compressed.length;
  }
  const central=Buffer.concat(directory),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.size,8);end.writeUInt16LE(entries.size,10);
  end.writeUInt32LE(central.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...dataParts,central,end]);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const root=fileURLToPath(new URL('../',import.meta.url)),out=process.argv[2];
  if(!out)throw Error('Provide the output ZIP path');
  await mkdir(dirname(resolve(out)),{recursive:true});await writeFile(out,await sourceZip(root));
}

