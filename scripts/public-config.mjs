import {browserConfigFromEnvironment} from '../shared/configuration.mjs';
export function publicConfigJavascript(env) {
 const config=browserConfigFromEnvironment(env);
 return `window.FINANCIAL_SHARED_TARGET = ${JSON.stringify(env.SUPABASE_TARGET||'local')};\nwindow.FINANCIAL_SHARED_CONFIG = ${JSON.stringify(config)};\n`;
}
export function resolvePublicPath(root,pathname,path) {
 const target=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!target.startsWith(root+path.sep)||pathname.split('/').some(p=>p.startsWith('.'))||pathname.includes('/node_modules/'))return null;
 return target;
}
