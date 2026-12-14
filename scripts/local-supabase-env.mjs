import {spawnSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {normalizePublicConfig} from '../shared/configuration.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const cli=path.join(root,'node_modules','.bin',process.platform==='win32'?'supabase.cmd':'supabase');
const result=spawnSync(cli,['status','--output','json'],{cwd:root,encoding:'utf8'});
if(result.error||result.status!==0)throw new Error('No se pudo consultar Supabase local. Instala la CLI y ejecuta npx supabase start en tu terminal.');
// Do not echo the complete status: it also contains secret local credentials.
const status=JSON.parse(result.stdout);
const config=normalizePublicConfig({url:status.API_URL||status.SUPABASE_URL,publishableKey:status.PUBLISHABLE_KEY||status.SUPABASE_PUBLISHABLE_KEY||status.ANON_KEY});
if(!config.url||new URL(config.url).protocol!=='http:')throw new Error('Se esperaba Supabase en localhost. No se modificó el entorno.');
const output=`# Generated: local public values only. Never put secrets here.\nSUPABASE_TARGET=local\nSUPABASE_URL=${config.url}\nSUPABASE_PUBLISHABLE_KEY=${config.publishableKey}\n`;
writeFileSync(path.join(root,'.env.supabase.local'),output,{mode:0o600});
console.log('Configuración pública local guardada. Los secretos del status no se copiaron ni imprimieron. Ejecuta npm start.');
