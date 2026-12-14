export async function connectSupabase(config) {
  if (!config?.url || !config?.publishableKey) throw new Error('Falta configurar Supabase. Puedes explorar la demostración sin cuenta.');
  if (!/^https:\/\/[^/]+\.supabase\.co$/.test(config.url)) throw new Error('La URL debe ser https://TU_PROYECTO.supabase.co');
  const {createClient} = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
  const client = createClient(config.url, config.publishableKey, {auth:{flowType:'pkce',detectSessionInUrl:true}});
  const checked = result => { if (result.error) throw new Error(result.error.message); return result.data; };
  return {
    client,
    async session() { return checked(await client.auth.getSession()).session; },
    async login() { checked(await client.auth.signInWithOAuth({provider:'google', options:{redirectTo:new URL('shared.html',location.href).href}})); },
    async logout() { checked(await client.auth.signOut()); },
    async spaces() { return checked(await client.from('spaces').select('*').order('created_at')); },
    async createSpace(name, kind) { return checked(await client.rpc('create_space',{space_name:name,space_kind:kind})); },
    async members(id) { return checked(await client.from('memberships').select('*').eq('space_id',id)); },
    async snapshot(id) {
      const entries = await Promise.all(['accounts','movements','obligations'].map(async table=>{
        let all=[], from=0;
        while(true){
          const rows=checked(await client.from(table).select('*').eq('space_id',id).order('id').range(from,from+499));
          all.push(...rows); if(rows.length<500)break; from+=500;
        }
        return [table,all];
      }));
      return {...Object.fromEntries(entries),activity:[]};
    },
    async command(id,command,operationId=crypto.randomUUID()) {return checked(await client.rpc('apply_command',{sid:id,operation_id:operationId,command}));},
    checked
  };
}
