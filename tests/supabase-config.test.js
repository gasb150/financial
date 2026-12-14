const test=require('node:test');const assert=require('node:assert/strict');
const publicKey='sb_publishable_example_public_key';
test('local Supabase URL works; remote or credential-bearing URLs do not pass as local',async()=>{
 const {normalizePublicConfig,browserConfigFromEnvironment}=await import('../shared/configuration.mjs');
 assert.deepEqual(normalizePublicConfig({url:'http://127.0.0.1:54321/',publishableKey:publicKey}),{url:'http://127.0.0.1:54321',publishableKey:publicKey});
 assert.throws(()=>normalizePublicConfig({url:'https://user:password@example.supabase.co',publishableKey:publicKey}));
 assert.throws(()=>browserConfigFromEnvironment({SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:publicKey}),/modo local/);
 assert.equal(browserConfigFromEnvironment({SUPABASE_TARGET:'hosted',SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:publicKey}).url,'https://example.supabase.co');
});
test('server public configuration never serializes database or OAuth secrets',async()=>{
 const {publicConfigJavascript}=await import('../scripts/public-config.mjs');
 const js=publicConfigJavascript({SUPABASE_URL:'http://localhost:54321',SUPABASE_PUBLISHABLE_KEY:publicKey,DATABASE_URL:'postgres://private',SUPABASE_SECRET_KEY:'do-not-serve',SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET:'also-private'});
 assert.match(js,/localhost:54321/);assert.doesNotMatch(js,/postgres|private|do-not-serve|GOOGLE/);
});
test('secret keys and service-role JWTs are rejected, while legacy anon keys are accepted',async()=>{
 const {normalizePublicConfig}=await import('../shared/configuration.mjs');
 const key=role=>`header.${Buffer.from(JSON.stringify({role})).toString('base64url')}.signature`;
 for(const value of ['sb_secret_example',key('service_role'),key('authenticated')])assert.throws(()=>normalizePublicConfig({url:'http://localhost:54321',publishableKey:value}),/publishable o anon/);
 assert.equal(normalizePublicConfig({url:'http://localhost:54321',publishableKey:key('anon')}).publishableKey,key('anon'));
});
test('static server refuses environment files and Git metadata',async()=>{
 const {resolvePublicPath}=await import('../scripts/public-config.mjs');const path=require('node:path');
 for(const url of ['/.env.local','/.env.supabase.local','/supabase/.env','/.git/config','/../outside','/node_modules/private'])assert.equal(resolvePublicPath('/project',url,path),null);
 assert.equal(resolvePublicPath('/project','/shared.html',path),'/project/shared.html');
});
