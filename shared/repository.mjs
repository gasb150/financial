import {normalizePublicConfig} from './configuration.mjs';
export async function connectSupabase(config) {
  if (!config?.url || !config?.publishableKey) throw new Error('Falta configurar Supabase. Puedes explorar la demostración sin cuenta.');
  config = normalizePublicConfig(config);
  const {createClient} = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
  const client = createClient(config.url, config.publishableKey, {auth:{flowType:'pkce',detectSessionInUrl:true}});
  const checked = result => { if (result.error) throw new Error(result.error.message); return result.data; };
  return {
    client,
    async session() { return checked(await client.auth.getSession()).session; },
    async loginWithGoogle() { checked(await client.auth.signInWithOAuth({provider:'google', options:{redirectTo:new URL('shared.html',location.href).href}})); },
    async loginWithPassword(email,password) { return checked(await client.auth.signInWithPassword({email,password})); },
    async signUpWithPassword(email,password) { return checked(await client.auth.signUp({email,password,options:{emailRedirectTo:new URL('shared.html',location.href).href}})); },
    async logout() { checked(await client.auth.signOut()); },
    async spaces() { return checked(await client.from('spaces').select('*').order('created_at')); },
    async createSpace(name, kind) { return checked(await client.rpc('create_space',{space_name:name,space_kind:kind})); },
    async members(id) { return checked(await client.from('memberships').select('*').eq('space_id',id)); },
    async snapshot(id) {
      const entries = await Promise.all(['accounts','movements','obligations','activity'].map(async table=>{
        let all=[], from=0;
        while(true){
          const rows=checked(await client.from(table).select('*').eq('space_id',id).order('id').range(from,from+499));
          all.push(...rows); if(rows.length<500)break; from+=500;
        }
        return [table,all];
      }));
      return Object.fromEntries(entries);
    },
    async command(id,command,operationId=crypto.randomUUID()) {return checked(await client.rpc('apply_command',{sid:id,operation_id:operationId,command}));},
    async invite(id,email,role){return checked(await client.rpc('create_invitation',{sid:id,recipient:email,invited_role:role}));},
    async accept(token){return checked(await client.rpc('accept_invitation',{invite_token:token}));},
    async invitations(id){return checked(await client.rpc('list_invitations',{sid:id}));},
    async revokeInvitation(id,invitationId){checked(await client.rpc('revoke_invitation',{sid:id,invitation_id:invitationId}));},
    async setMember(id,userId,role){checked(await client.rpc('set_member',{sid:id,member_id:userId,member_role:role}));},
    watch(id,onChange,onStatus=()=>{}) {
      const channel=client.channel(`space:${id}:${crypto.randomUUID()}`);
      for(const table of ['accounts','movements','obligations','activity','memberships']) channel.on('postgres_changes',{event:'*',schema:'public',table,filter:`space_id=eq.${id}`},onChange);
      channel.subscribe(status=>{onStatus(status);if(status==='SUBSCRIBED')onChange();});
      return ()=>{client.removeChannel(channel);};
    },
    checked
  };
}
