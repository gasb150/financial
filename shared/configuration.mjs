// Only public configuration crosses the browser boundary.
export function normalizePublicConfig(config) {
 const raw=String(config?.url||'').trim();
 const key=String(config?.publishableKey||'').trim();
 if(!raw&&!key)return {};
 if(!raw||!key)throw new Error('Falta la URL o la clave pública de Supabase.');
 let url;try{url=new URL(raw);}catch{throw new Error('La URL de Supabase no es válida.');}
 const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 const hosted=/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname);
 if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||!(local&&url.protocol==='http:'||hosted&&url.protocol==='https:'))throw new Error('Usa una URL HTTPS de Supabase o HTTP de localhost para desarrollo.');
 if(!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(key)){
  try {
   const parts=key.split('.');if(parts.length!==3)throw new Error();
   const payload=JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')));
   if(payload.role!=='anon')throw new Error();
  }catch{throw new Error('Usa una clave publishable o anon; nunca secret ni service_role.');}
 }
 return {url:url.origin,publishableKey:key};
}
export function browserConfigFromEnvironment(env) {
 const config=normalizePublicConfig({url:env.SUPABASE_URL,publishableKey:env.SUPABASE_PUBLISHABLE_KEY});
 if(!config.url)return config;
 const local=new URL(config.url).protocol==='http:';
 const target=env.SUPABASE_TARGET||'local';
 if(!['local','hosted'].includes(target))throw new Error('SUPABASE_TARGET debe ser local o hosted.');
 if(target==='local'&&!local)throw new Error('El modo local no puede conectarse al proyecto alojado.');
 if(target==='hosted'&&local)throw new Error('El modo hosted requiere la URL del proyecto alojado.');
 return config;
}
