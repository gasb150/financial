const test=require('node:test');const assert=require('node:assert/strict');
const domain=()=>import('../shared/domain.mjs');
const demo=async()=>{const {demoRepository}=await import('../shared/demo.mjs');const values=new Map();return demoRepository({getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)});};
test('transfers change account location without increasing household balance',async()=>{
 const {balances,summary}=await domain();const data={accounts:[{id:'a',opening:1000},{id:'b',opening:50}],movements:[{account_id:'a',to_account_id:'b',kind:'transfer',amount:200,movement_date:'2026-12-10'}],obligations:[]};
 assert.deepEqual(balances(data.accounts,data.movements).map(x=>x.balance),[800,250]);assert.equal(summary(data,'2026-12').income,0);assert.equal(summary(data,'2026-12').balance,1050);
});
test('partial payments reject stale versions, overpayment and duplicate operation',async()=>{
 const r=await demo(),sid=await r.createSpace('Casa','shared');await r.command(sid,{action:'account',name:'Banco',opening:1000,date:'2026-12-01'});await r.command(sid,{action:'obligation',title:'Agua',kind:'expense',amount:500,date:'2026-12-15'});let s=await r.snapshot(sid);const c={action:'pay',id:s.obligations[0].id,version:1,account:s.accounts[0].id,amount:200,date:'2026-12-14'};await r.command(sid,c,'same');await r.command(sid,c,'same');assert.equal((await r.snapshot(sid)).movements.length,1);await assert.rejects(r.command(sid,c),/CONFLICT/);await assert.rejects(r.command(sid,{...c,version:2,amount:400}),/supera/);assert.equal((await r.snapshot(sid)).obligations[0].paid,200);
});
test('legacy preview imports planned items and historical paid flags without inventing movements',async()=>{
 const {legacyPreview}=await domain();const preview=legacyPreview({ingresosList:[{nombre:'Sueldo'}],compromisos:[{id:1,nombre:'Luz',valor:200,dia:31,mesKey:'Febrero 2026',pagado:true}]});assert.equal(preview.items[0].date,'2026-02-28');assert.equal(preview.items[0].legacy_paid,true);const r=await demo(),sid=await r.createSpace('Importado','personal');await r.command(sid,{action:'import',items:preview.items});await r.command(sid,{action:'import',items:preview.items});const s=await r.snapshot(sid);assert.equal(s.obligations.length,1);assert.equal(s.movements.length,0);
});
test('forecast combines actual and remaining amounts without counting partial payments twice',async()=>{
 const {forecast}=await domain();const data={accounts:[{id:'a',opening:1000,opening_date:'2026-11-01'}],movements:[{account_id:'a',kind:'expense',amount:200,movement_date:'2026-12-10'}],obligations:[{kind:'expense',amount:500,paid:200,due_date:'2026-12-10'}]};
 const [first,second]=forecast(data,'2026-12',[[1,14,'Q1'],[15,31,'Q2']]);assert.equal(first.opening,1000);assert.equal(first.expense,500);assert.equal(first.closing,500);assert.equal(second.opening,500);
});
test('accounts opened later do not inflate earlier-period balances',async()=>{
 const {balances,forecast}=await domain();const data={accounts:[{id:'a',opening:1000,opening_date:'2026-12-15'}],movements:[],obligations:[]};assert.equal(balances(data.accounts,[],'2026-12-01')[0].balance,0);const rows=forecast(data,'2026-12',[[1,14,'Q1'],[15,31,'Q2']]);assert.equal(rows[0].closing,0);assert.equal(rows[1].closing,1000);
});
