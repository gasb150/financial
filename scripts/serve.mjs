import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {publicConfigJavascript,resolvePublicPath} from './public-config.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const target=resolvePublicPath(root,pathname,path);
  if(!target){res.writeHead(403);res.end();return;}
  if(pathname==='/shared/config.js'){
   try {const config=publicConfigJavascript(process.env);res.setHeader('Content-Type','text/javascript');res.setHeader('Cache-Control','no-store');res.end(req.method==='HEAD'?undefined:config);}
   catch {res.writeHead(503,{'Content-Type':'text/javascript','Cache-Control':'no-store'});res.end('window.FINANCIAL_SHARED_TARGET = "local"; window.FINANCIAL_SHARED_CONFIG = {}; console.warn("Configuración Supabase incompleta o incompatible con el entorno. Revisa los valores públicos.");');}
   return;
  }
  const bytes=await readFile(target);res.setHeader('Content-Type',types[path.extname(target)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(req.method==='HEAD'?undefined:bytes);
 }catch{res.writeHead(404);res.end('Not found');}
});
const port=Number(process.env.PORT||8000);
server.on('error',error=>{console.error(error.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log(`Financial: http://localhost:${port}/shared.html`));
