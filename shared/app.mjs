import {connectSupabase} from './repository.mjs';
const message = document.querySelector('#message');
let repository;
async function run(action) { try {await action();} catch(error) {message.textContent=error.message;} }
async function refresh() {
 const session=await repository.session();
 document.querySelector('#space-form').hidden=!session;
 document.querySelector('#logout').hidden=!session;
 document.querySelector('#login').hidden=!!session;
 document.querySelector('#spaces').replaceChildren();
 if(!session) return;
 message.textContent=`Sesión: ${session.user.email}`;
 for(const space of await repository.spaces()) {
   const card=document.createElement('article'); card.className='card'; card.textContent=`${space.name} · ${space.kind==='shared'?'Compartido':'Personal'}`;
   document.querySelector('#spaces').append(card);
 }
}
document.querySelector('#login').onclick=()=>run(async()=>{repository ||= await connectSupabase(window.FINANCIAL_SHARED_CONFIG); await repository.login();});
document.querySelector('#logout').onclick=()=>run(async()=>{await repository.logout();await refresh();});
document.querySelector('#space-form').onsubmit=event=>{event.preventDefault();run(async()=>{const data=new FormData(event.target);await repository.createSpace(data.get('name'),data.get('kind'));event.target.reset();await refresh();});};
if(window.FINANCIAL_SHARED_CONFIG) run(async()=>{repository=await connectSupabase(window.FINANCIAL_SHARED_CONFIG);await refresh();});
