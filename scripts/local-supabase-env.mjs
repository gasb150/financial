import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {normalizePublicConfig} from '../shared/configuration.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const cli=path.join(root,'node_modules','.bin',process.platform==='win32'?'supabase.cmd':'supabase');
let result=spawnSync(cli,['status','--output','json'],{cwd:root,encoding:'utf8'});
if(result.error||result.status!==0){
 result=spawnSync(cli,['stack','status','--output-format','json'],{
  cwd:root,
  encoding:'utf8',
  env:{...process.env,SUPABASE_EXPERIMENTAL_STACK_ENABLED:'1'}
 });
}
if(result.error||result.status!==0)throw new Error('No se pudo consultar Supabase local. Inicia la pila con npx supabase start o el runtime nativo experimental.');
// Do not echo the complete status: it also contains secret local credentials.
const status=JSON.parse(result.stdout);
const values=status.env||status;
const config=normalizePublicConfig({url:values.API_URL||values.SUPABASE_URL,publishableKey:values.PUBLISHABLE_KEY||values.SUPABASE_PUBLISHABLE_KEY||values.ANON_KEY});
if(!config.url||new URL(config.url).protocol!=='http:')throw new Error('Se esperaba Supabase en localhost. No se modificó el entorno.');
const output=`# Generated: local public values only. Never put secrets here.\nSUPABASE_TARGET=local\nSUPABASE_URL=${config.url}\nSUPABASE_PUBLISHABLE_KEY=${config.publishableKey}\n`;
writeFileSync(path.join(root,'.env.supabase.local'),output,{mode:0o600});
console.log('Configuración pública local guardada. Los secretos del status no se copiaron ni imprimieron. Ejecuta npm start.');
