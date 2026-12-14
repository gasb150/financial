const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {loadFunctionsFromFile} = require('./helpers/sourceFnLoader');
test('corrupt local JSON leaves seed unmodified and allows IndexedDB recovery', () => {
  const seed = {compromisos: []};
  const ctx = loadFunctionsFromFile(path.join(__dirname, '../app.js'), ['readInitialData'], {
    localStorage: {getItem: () => '{broken'}, STORAGE_KEY: 'test', datosDefault: seed,
    clonarJSONSeguro: x => structuredClone(x), console: {error() {}}
  });
  const data = ctx.readInitialData();
  data.compromisos.push({id: 1});
  assert.equal(seed.compromisos.length, 0);
});
test('month navigation explicitly avoids persistence and data normalization', () => {
  let options;
  const ctx = loadFunctionsFromFile(path.join(__dirname, '../app.render.js'), ['changeDisplayedMonth'], {
    mesActivoGlobal: '', semanaSeleccionadaIndex: 2, diaSeleccionadoActivo: 5,
    limpiarFiltroFechaDeudas() {}, initApp: opts => { options = opts; }
  });
  ctx.changeDisplayedMonth('Enero 2027');
  assert.equal(options.skipPersist, true);
  assert.equal(options.skipDataNormalization, true);
});

test('newer local copy wins over stale IndexedDB after interrupted persistence', () => {
  const ctx=loadFunctionsFromFile(path.join(__dirname,'../app.data.js'),['chooseMostRecentData'],{validatePrimaryData:d=>!!d.valid});
  const local={valid:true,persistenceRevision:10}, indexed={valid:true,persistenceRevision:9};
  assert.equal(ctx.chooseMostRecentData(local,indexed),local);
  assert.equal(ctx.chooseMostRecentData({...local,valid:false},indexed),indexed);
});
test('IndexedDB write resolves only when the transaction commits', async () => {
  const tx={objectStore:()=>({put:()=>request})}, request={};
  const ctx=loadFunctionsFromFile(path.join(__dirname,'../app.data.js'),['idbSetRaw'],{openIndexedDB:async()=>({transaction:()=>tx}),IDB_STORE:'data'});
  let resolved=false;const promise=ctx.idbSetRaw('key','value').then(()=>{resolved=true;});
  await new Promise(resolve=>setImmediate(resolve));
  if(request.onsuccess) request.onsuccess();
  await new Promise(resolve=>setImmediate(resolve));assert.equal(resolved,false);
  tx.oncomplete();await promise;assert.equal(resolved,true);
});
test('IndexedDB transaction abort is reported instead of confirming a save', async () => {
  const tx={objectStore:()=>({put:()=>({})}),error:new Error('quota')};
  const ctx=loadFunctionsFromFile(path.join(__dirname,'../app.data.js'),['idbSetRaw'],{openIndexedDB:async()=>({transaction:()=>tx}),IDB_STORE:'data'});
  const promise=ctx.idbSetRaw('key','value');await new Promise(resolve=>setImmediate(resolve));tx.onabort();await assert.rejects(promise,/quota/);
});
