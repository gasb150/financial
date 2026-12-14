export function amount(value, allowZero=false) {
 const n=Number(value);
 if (!Number.isSafeInteger(n) || n < (allowZero?0:1) || n>9_000_000_000_000) throw new Error('Usa un valor entero en pesos, mayor que cero.');
 return n;
}
export function isoDate(value) {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(value+'T12:00:00Z').toISOString().slice(0,10)!==value) throw new Error('Selecciona una fecha válida.');
 return value;
}
export function remaining(o) {return o.legacy_paid?0:Math.max(0,o.amount-o.paid);}
export function balances(accounts,movements,until='9999-12-31') {
 return accounts.map(a=>({...a,balance:(a.opening_date && a.opening_date>until?0:Number(a.opening))+movements.filter(m=>m.movement_date<=until).reduce((s,m)=>{
   if(m.account_id===a.id) s+=m.kind==='income'?Number(m.amount):-Number(m.amount);
   if(m.to_account_id===a.id) s+=Number(m.amount);
   return s;
 },0)}));
}
export function summary(data,month) {
 const movements=data.movements.filter(m=>m.movement_date.startsWith(month));
 const obligations=data.obligations.filter(o=>o.due_date.startsWith(month));
 const total=kind=>movements.filter(m=>m.kind===kind).reduce((s,m)=>s+Number(m.amount),0);
 const pending=kind=>obligations.filter(o=>o.kind===kind).reduce((s,o)=>s+remaining(o),0);
 return {income:total('income'),expense:total('expense'),pending:pending('expense'),expected:pending('income'),balance:balances(data.accounts,data.movements).reduce((s,a)=>s+a.balance,0)};
}
export function forecast(data,month,parts) {
 const year=Number(month.slice(0,4)), mon=Number(month.slice(5,7));
 const end=new Date(Date.UTC(year,mon,0)).getUTCDate();
 const before=new Date(Date.UTC(year,mon-1,0)).toISOString().slice(0,10);
 let carry=balances(data.accounts,data.movements,before).reduce((s,a)=>s+a.balance,0);
 // Planned cash flow is illustrative: do not add already received/paid commitments again.
 return parts.map(([start,last,label])=>{
   last=Math.min(last,end);
   const day=d=>Number(d.slice(8,10));
   const entries=data.obligations.filter(o=>o.due_date.startsWith(month)&&day(o.due_date)>=start&&day(o.due_date)<=last);
   const actual=data.movements.filter(m=>m.movement_date.startsWith(month)&&day(m.movement_date)>=start&&day(m.movement_date)<=last);
   const accountOpenings=data.accounts.filter(a=>a.opening_date?.startsWith(month)&&day(a.opening_date)>=start&&day(a.opening_date)<=last).reduce((s,a)=>s+Number(a.opening),0);
   const income=actual.filter(m=>m.kind==='income').reduce((s,m)=>s+Number(m.amount),0)+entries.filter(o=>o.kind==='income').reduce((s,o)=>s+remaining(o),0);
   const expense=actual.filter(m=>m.kind==='expense').reduce((s,m)=>s+Number(m.amount),0)+entries.filter(o=>o.kind==='expense').reduce((s,o)=>s+remaining(o),0);
   const opening=carry+accountOpenings; carry=opening+income-expense;
   return {label,start,last,income,expense,opening,closing:carry};
 });
}
const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export function legacyPreview(payload) {
 const data=payload?.data||payload;
 if(!Array.isArray(data?.compromisos)||!Array.isArray(data?.ingresosList)) throw new Error('El archivo no tiene el esquema de respaldo anterior.');
 const items=[], warnings=[];
 function convert(row,kind,key,month,day) {
  try {
   const [name,year]=String(month||'').split(' '), mi=months.indexOf(name);
   if(mi<0||!/^\d{4}$/.test(year)) throw new Error('mes inválido');
   if(!Number.isInteger(Number(day))||Number(day)<1) throw new Error('día sin fecha determinada');
   const d=Math.min(Number(day),new Date(Date.UTC(Number(year),mi+1,0)).getUTCDate());
   const date=`${year}-${String(mi+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
   items.push({title:String(row.nombre||'Legado').slice(0,150),amount:amount(row.valor),date,kind,legacy_paid:!!row.pagado,origin_key:`legacy:${key}:${row.id}:${month}`});
  } catch(error) {warnings.push(`${row.nombre||row.id}: ${error.message}`);}
 }
 for(const c of data.compromisos) convert(c,'expense','expense',c.mesKey,c.dia);
 for(const p of data.primasList||[]) convert(p,'income','bonus',p.mesKey,p.diaPago);
 // Income recurrence was computed by the legacy engine; avoid inventing dates or duplicating actual receipts.
 if(data.ingresosList.length) warnings.push(`${data.ingresosList.length} fuentes recurrentes deben recrearse con fechas explícitas; no se convierten en cobros reales.`);
 warnings.push('Lo pagado se conserva como histórico legado; no cambia saldos de cuentas. No se importan secretos ni sesiones.');
 return {items,warnings};
}
