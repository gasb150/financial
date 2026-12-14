// Isolated local demonstration. It is not an authentication or authorization system.
import {amount, isoDate, remaining} from './domain.mjs';
const key='financial-shared-demo-v1';
const fresh=()=>({spaces:[],memberships:[],accounts:[],movements:[],obligations:[],activity:[],operations:[]});
export function demoRepository(storage=localStorage) {
 let db;
 try {db=JSON.parse(storage.getItem(key))||fresh();}catch{db=fresh();}
 let listener=()=>{};
 const user={id:'demo-user',email:'demo@local'};
 const persist=()=>{storage.setItem(key,JSON.stringify(db));listener();};
 const uuid=()=>crypto.randomUUID();
 const role=sid=>db.memberships.find(m=>m.space_id===sid&&m.user_id===user.id)?.role;
 return {
  demo:true, user,
  async session(){return {user};},async logout(){},
  async spaces(){return structuredClone(db.spaces);},
  async members(sid){return structuredClone(db.memberships.filter(m=>m.space_id===sid));},
  async createSpace(name,kind){if(!name.trim())throw new Error('Escribe un nombre.');const id=uuid();db.spaces.push({id,name,kind,currency:'COP'});db.memberships.push({space_id:id,user_id:user.id,role:'admin',display_name:'Tú · demo'});persist();return id;},
  async snapshot(sid){if(!role(sid))throw new Error('Sin acceso');return Object.fromEntries(['accounts','movements','obligations','activity'].map(t=>[t,structuredClone(db[t].filter(r=>r.space_id===sid))]));},
  watch(_sid,fn){listener=fn;return()=>{listener=()=>{};};},
  async command(sid,command,operationId=uuid()){
   if(!['admin','editor'].includes(role(sid)))throw new Error('Sin permiso de edición');
   if(db.operations.includes(operationId))return;
   const before=structuredClone(db);
   try {
    const c=command,id=uuid(), base={id,space_id:sid,created_by:user.id,created_at:new Date().toISOString()};
    const account=x=>{if(!db.accounts.some(a=>a.id===x&&a.space_id===sid))throw new Error('Cuenta no disponible');};
    if(c.action==='account')db.accounts.push({...base,name:c.name,opening:Number(c.opening)||0,opening_date:isoDate(c.date)});
    else if(c.action==='obligation')db.obligations.push({...base,title:c.title,kind:c.kind,amount:amount(c.amount),due_date:isoDate(c.date),category:c.category||'General',paid:0,version:1});
    else if(c.action==='record'){
     account(c.account);if(c.kind==='transfer'){account(c.destination);if(c.account===c.destination)throw new Error('Elige dos cuentas diferentes');}
     db.movements.push({...base,title:c.title,kind:c.kind,amount:amount(c.amount),account_id:c.account,to_account_id:c.kind==='transfer'?c.destination:null,movement_date:isoDate(c.date),category:c.category||'General'});
    }else if(c.action==='pay'||c.action==='edit_obligation'){
     const ob=db.obligations.find(o=>o.id===c.id&&o.space_id===sid);
     if(!ob||ob.version!==Number(c.version))throw new Error('CONFLICT: actualiza y compara los cambios de la obligación.');
     if(c.action==='pay'){
      account(c.account);const n=amount(c.amount);if(n>remaining(ob))throw new Error('El pago supera el pendiente');
      db.movements.push({...base,title:ob.title,kind:ob.kind,amount:n,account_id:c.account,movement_date:isoDate(c.date),obligation_id:ob.id,category:ob.category});ob.paid+=n;
     }else{const n=amount(c.amount);if(n<ob.paid)throw new Error('El valor no puede ser menor a lo pagado');Object.assign(ob,{title:c.title,amount:n,due_date:isoDate(c.date)});}
     ob.version++;
    }else if(c.action==='import'){
     for(const item of c.items){if(db.obligations.some(o=>o.space_id===sid&&o.origin_key===item.origin_key))continue;db.obligations.push({...base,...item,id:uuid(),due_date:isoDate(item.date),paid:0,version:1,category:'Legado'});}
    }else throw new Error('Acción desconocida');
    db.operations.push(operationId);db.activity.push({...base,action:c.action});persist();
   }catch(error){db=before;throw error;}
  }
 };
}
