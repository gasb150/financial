import {normalizePublicConfig,browserConfigFromEnvironment} from './configuration.mjs';
import {connectSupabase} from './repository.mjs';
import {demoRepository} from './demo.mjs';
import {amount,isoDate,remaining,balances,summary,forecast,legacyPreview} from './domain.mjs';
const $=selector=>document.querySelector(selector);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cop=n=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
const today=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
let repo,user,space,spaces=[],members=[],data={accounts:[],movements:[],obligations:[],activity:[]};
let view='summary',epoch=0,unwatch=()=>{},authSubscription,refreshTimer,busy=false,refreshing=false,refreshAgain=false;
let role='viewer';
const configKey='financial-shared-public-config';
$('#month').value=today().slice(0,7);
function notify(text){$('#message').textContent=text;$('#message').hidden=!text;}
function status(text){$('#connection').textContent=text;}
async function run(fn){try{await fn();}catch(error){notify(error.message);}}
function field(name,label,type='text',value='',extra=''){return `<label for="field-${name}">${esc(label)}</label><input id="field-${name}" name="${name}" type="${type}" value="${esc(value)}" ${extra}>`;}
function select(name,label,options,value=''){return `<label for="field-${name}">${esc(label)}</label><select id="field-${name}" name="${name}" required>${options.map(([id,title])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(title)}</option>`).join('')}</select>`;}
const optionsAccounts=()=>data.accounts.map(a=>[a.id,a.name]);
const dateField=()=>field('date','Fecha','date',today(),'required');
const amountField=(value='')=>field('amount','Valor en pesos','number',value,'min="1" max="9000000000000" step="1" required inputmode="numeric"');
function openForm(title,html,submit){
 $('#modal-title').textContent=title;$('#modal-form').innerHTML=html+'<button type="submit">Guardar</button>';$('#modal-error').hidden=true;
 let operation={id:crypto.randomUUID(),signature:null};
 $('#modal-form').onsubmit=async event=>{
  event.preventDefault();if(busy)return;const values=Object.fromEntries(new FormData(event.target));
  const signature=JSON.stringify(values);if(operation.signature&&operation.signature!==signature)operation.id=crypto.randomUUID();operation.signature=signature;
  busy=true;$('#modal-form button[type=submit]').disabled=true;$('#modal-error').hidden=true;
  try{await submit(values,operation.id);$('#modal').close();notify('Cambio guardado.');}
  catch(error){$('#modal-error').textContent=error.message;$('#modal-error').hidden=false;}
  finally{busy=false;$('#modal-form button[type=submit]').disabled=false;}
 };
 $('#modal').showModal();
}
$('#close-modal').onclick=()=>{if(!busy)$('#modal').close();};
$('#modal').addEventListener('cancel',event=>{if(busy)event.preventDefault();});
function requireEditor(){if(!['admin','editor'].includes(role))throw new Error('Este espacio está en modo lectura para tu usuario.');}
async function command(c,id){
 requireEditor();if(!navigator.onLine&&!repo.demo)throw new Error('Sin conexión. No se guardó el cambio. Reconecta para confirmar la operación.');
 status('Guardando…');
 try{await repo.command(space.id,c,id);await refresh();status(repo.demo?'Demo local · guardado':'Guardado');}
 catch(error){status('Cambio sin confirmar');throw error;}
}
function currentMonth(){return $('#month').value||today().slice(0,7);}
function nameAccount(id){return data.accounts.find(a=>a.id===id)?.name||'Cuenta';}
function author(id){return members.find(m=>m.user_id===id)?.display_name||'Miembro';}
function pendingRows(kind){return data.obligations.filter(o=>o.kind===kind&&o.due_date.startsWith(currentMonth())).sort((a,b)=>a.due_date.localeCompare(b.due_date));}
function empty(title,body){return `<div class="empty"><h2>${esc(title)}</h2><p>${esc(body)}</p></div>`;}
function button(action,label,extra=''){return `<button class="secondary small" data-action="${action}" ${extra}>${esc(label)}</button>`;}
function transactionRows(rows){return rows.length?rows.slice(0,40).map(m=>`<div class="row"><div><strong>${esc(m.title)}</strong><small>${esc(m.movement_date)} · ${esc(nameAccount(m.account_id))}${m.kind==='transfer'?` → ${esc(nameAccount(m.to_account_id))}`:''}</small><small>${esc(author(m.created_by))} · ${esc(m.category)}</small></div><div class="money ${m.kind==='income'?'positive':m.kind==='expense'?'negative':''}">${m.kind==='income'?'+':m.kind==='expense'?'−':''}${cop(m.amount)}</div></div>`).join(''):empty('Todavía no hay movimientos','Registra lo que recibes y pagas para ver el dinero real.');}
function obligationRows(rows){return rows.length?rows.map(o=>`<div class="row"><div><strong>${esc(o.title)}</strong><small>${esc(o.due_date)} · ${esc(o.category)} · ${o.legacy_paid?'Histórico legado pagado':remaining(o)?'Pendiente':'Completado'}</small><small>${cop(o.amount)} previsto · ${cop(o.paid)} registrado</small></div><div><div class="money">${cop(remaining(o))}</div><div class="actions">${button('edit','Editar',`data-id="${o.id}" ${role==='viewer'?'disabled':''}`)}${remaining(o)?button('pay',o.kind==='income'?'Cobrar':'Pagar',`data-id="${o.id}" ${role==='viewer'||!data.accounts.length?'disabled':''}`):''}</div></div></div>`).join(''):empty('Todo por organizar','Añade lo que esperas recibir o pagar este mes.');}
function statsHtml(){const s=summary(data,currentMonth());return `<div class="stats"><div class="stat"><span class="label">Saldo registrado · todas las fechas</span><strong>${cop(s.balance)}</strong><small>En las cuentas de este espacio</small></div><div class="stat"><span class="label">Recibido este mes</span><strong>${cop(s.income)}</strong><small>${cop(s.expected)} por recibir</small></div><div class="stat"><span class="label">Gastado este mes</span><strong>${cop(s.expense)}</strong><small>Transferencias excluidas</small></div><div class="stat"><span class="label">Pendiente del mes</span><strong>${cop(s.pending)}</strong><small>Obligaciones aún por pagar</small></div></div>`;}
function renderSummary(){
 const movementRows=data.movements.filter(m=>m.movement_date.startsWith(currentMonth())).sort((a,b)=>b.movement_date.localeCompare(a.movement_date)||b.created_at.localeCompare(a.created_at));
 const pending=pendingRows('expense').filter(o=>remaining(o)).slice(0,5);
 const accountCards=balances(data.accounts,data.movements).map(a=>`<div class="row"><div><strong>${esc(a.name)}</strong><small>Saldo inicial: ${cop(a.opening)} · ${esc(a.opening_date)}</small></div><strong class="money">${cop(a.balance)}</strong></div>`).join('');
 const s=summary(data,currentMonth());
 return statsHtml()+`<div class="columns"><section class="card"><div class="section-heading"><h2>Movimientos recientes</h2>${button('record','+ Registrar',role==='viewer'?'disabled':'')}</div>${transactionRows(movementRows)}${movementRows.length>40?'<p class="help">Se muestran los 40 más recientes del mes; exporta para consultar todos.</p>':''}</section><div><section class="card"><div class="section-heading"><h2>Nuestras cuentas</h2>${button('account','+ Cuenta',role==='viewer'?'disabled':'')}</div>${accountCards||empty('Tu punto de partida','Crea una cuenta y registra su saldo actual.')}</section><section class="card"><div class="section-heading"><h2>Próximos compromisos</h2>${button('obligation','+ Añadir',role==='viewer'?'disabled':'')}</div>${obligationRows(pending)}<p class="help">Saldo registrado menos pendientes del mes: <strong>${cop(s.balance-s.pending)}</strong>. Es una referencia; no incluye reservas ni compromisos de otros meses.</p></section></div></div>`;
}
function renderPeriods(weekly){
 const cut=Math.max(1,Math.min(27,Number(localStorage.getItem(`financial-cut:${user.id}:${space.id}`))||14));
 const parts=weekly?[[1,7,'Días 1–7'],[8,14,'Días 8–14'],[15,21,'Días 15–21'],[22,31,'Días 22–fin de mes']]:[[1,cut,`Días 1–${cut}`],[cut+1,31,`Días ${cut+1}–fin de mes`]];
 const rows=forecast(data,currentMonth(),parts);
 return `<div class="section-heading"><div><h2>${weekly?'Semana a semana':'Quincena a quincena'}</h2><p class="muted">Movimiento real y pendiente previsto, con arrastre entre periodos.</p></div></div><p class="help">Las semanas se agrupan por días del mes; el corte quincenal se ajusta en Configuración para este navegador. Los ingresos previstos se registran con fechas explícitas. Esta proyección no incluye intereses, reservas ni recurrencias automáticas.</p><div class="plan-grid">${rows.map(r=>`<article class="card"><p class="eyebrow">${esc(r.label)}</p><h2 class="${r.closing<0?'negative':'positive'}">${cop(r.closing)}</h2><p class="muted">Cierre estimado</p><div class="row"><span>Arrastre inicial</span><strong>${cop(r.opening)}</strong></div><div class="row"><span>Entradas reales y pendientes</span><strong>${cop(r.income)}</strong></div><div class="row"><span>Salidas reales y pendientes</span><strong>${cop(r.expense)}</strong></div></article>`).join('')}</div>`;
}
function renderObligations(income){return `<div class="section-heading"><div><h2>${income?'Ingresos previstos y recibidos':'Obligaciones y pagos'}</h2><p class="muted">${income?'Registra lo esperado; al cobrarlo se convierte en un movimiento real.':'Pagar una obligación registra el movimiento en la cuenta que elijas.'}</p></div>${button(income?'expected-income':'obligation',income?'+ Ingreso previsto':'+ Obligación',role==='viewer'?'disabled':'')}</div><section class="card">${obligationRows(pendingRows(income?'income':'expense'))}</section>${income?`<section class="card"><h2>Cobros registrados</h2>${transactionRows(data.movements.filter(m=>m.kind==='income'&&m.movement_date.startsWith(currentMonth())).sort((a,b)=>b.movement_date.localeCompare(a.movement_date)))}</section>`:''}`;}
function renderSettings(){return `<div class="columns"><div><section class="card"><div class="section-heading"><h2>Personas del espacio</h2>${button('invite','Invitar',role!=='admin'||space.kind!=='shared'?'disabled':'')}</div><p class="muted">${space.kind==='personal'?'Este espacio es personal. Crea otro compartido para invitar.':'Los miembros pueden consultar los datos de todas las cuentas de este espacio.'}</p>${members.map(m=>`<div class="row"><div><strong>${esc(m.display_name||'Miembro')}</strong><small>${m.user_id===user.id?'Tú · ':''}${esc({admin:'Administrador',editor:'Editor',viewer:'Lector'}[m.role])}</small></div>${role==='admin'?button('member','Gestionar',`data-id="${m.user_id}"`):''}</div>`).join('')}<p class="help">Al retirar acceso, se bloquean nuevas lecturas y cambios remotos. No se puede retirar lo ya visto o exportado.</p>${button('invitations','Ver invitaciones',role!=='admin'||repo.demo?'disabled':'')}</section><section class="card"><h2>Historial reciente</h2>${data.activity.slice().sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,15).map(a=>`<div class="row"><div><strong>${esc(activityLabel(a.action))}</strong><small>${esc(author(a.created_by))} · ${esc(new Date(a.created_at).toLocaleString('es-CO'))}</small></div></div>`).join('')||'<p class="muted">Los cambios financieros aparecerán aquí.</p>'}</section></div><div><section class="card"><h2>Tus datos</h2><p class="muted">Exporta este espacio o trae un respaldo de la versión anterior.</p><div class="actions">${button('export','Exportar JSON')}${button('csv','Exportar CSV')}${button('import','Importar versión anterior',role==='viewer'?'disabled':'')}</div><p class="help">La importación muestra una vista previa. Conserva obligaciones y pagos históricos sin inventar saldos; las fuentes recurrentes se recrean manualmente. El JSON nuevo es una exportación; su restauración automática se implementará en fase 5.</p></section><section class="card"><h2>Preferencias de vista</h2><p class="help">El corte quincenal es personal para este navegador; no cambia los movimientos del hogar.</p>${button('cutoff','Cambiar corte quincenal')}<h2 style="margin-top:24px">Conexión</h2><p>${repo.demo?'Demo local: sin usuarios remotos ni permisos reales.':'Conectado a tu proyecto Supabase. Los permisos se validan en la base de datos.'}</p><p class="help">Primera versión online: los cambios sin conexión no se encolan. Actualiza al volver a conectarte.</p>${button('refresh','Actualizar ahora')}<p class="help"><a href="docs/SUPABASE_SETUP.md">Guía Supabase</a> · <a href="docs/COLLABORATION_QA.md">Verificación de colaboración</a></p></section></div></div>`;}
function activityLabel(a){return ({account:'Cuenta creada',record:'Movimiento registrado',obligation:'Obligación creada',pay:'Pago o cobro registrado',edit_obligation:'Obligación editada',import:'Respaldo importado',invitation_created:'Invitación creada',invitation_accepted:'Invitación aceptada',membership_changed:'Permisos actualizados'})[a]||'Cambio registrado';}
function render(){
 $('#welcome').hidden=true;$('#workspace').hidden=false;$('#logout').hidden=false;$('#demo-banner').hidden=!repo.demo;
 $('#space-select').innerHTML=spaces.map(s=>`<option value="${s.id}" ${s.id===space?.id?'selected':''}>${esc(s.name)}</option>`).join('');
 $('#space-name').textContent=space?.name||'Tu primer espacio';$('#space-kind').textContent=space?.kind==='shared'?'FINANZAS COMPARTIDAS':'FINANZAS PERSONALES';
 $('#space-subtitle').textContent=space?`${members.length} ${members.length===1?'persona':'personas'} · COP · ${role==='viewer'?'Solo lectura':role==='admin'?'Administrador':'Editor'}`:'Empieza en privado o crea un hogar para compartir.';
 $('#quick-add').disabled=!space||role==='viewer'||!data.accounts.length;$('#month').disabled=!space;$('#space-select').disabled=!spaces.length;
 $('#navigation').hidden=!space;
 for(const b of document.querySelectorAll('[data-view]')){if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 if(!space){$('#content').innerHTML=`<section class="onboarding"><p class="eyebrow">BIENVENIDO</p><h2>Un espacio para cada parte de tu vida</h2><ol><li>Crea un espacio personal o un hogar compartido.</li><li>Añade una cuenta con su saldo inicial.</li><li>Registra movimientos y próximos pagos.</li><li>Invita a tu pareja desde Configuración.</li></ol>${button('space','Crear mi primer espacio')}</section>`;return;}
 $('#content').innerHTML=view==='summary'?renderSummary():view==='weeks'?renderPeriods(true):view==='fortnights'?renderPeriods(false):view==='obligations'?renderObligations(false):view==='income'?renderObligations(true):renderSettings();
}
async function refresh(){
 if(!repo||!user)return;
 if(refreshing){refreshAgain=true;return;}
 refreshing=true;
 const stamp=epoch,currentRepo=repo;
 try{
  const nextSpaces=await currentRepo.spaces();if(stamp!==epoch)return;
  spaces=nextSpaces;
  if(space&&!spaces.some(s=>s.id===space.id)){unwatch();space=null;data={accounts:[],movements:[],obligations:[],activity:[]};notify('El espacio ya no está disponible para esta sesión.');}
  if(!space&&spaces.length){await selectSpace(spaces[0].id);return;}
  if(space){
   const id=space.id;const [nextMembers,nextData]=await Promise.all([currentRepo.members(id),currentRepo.snapshot(id)]);
   if(stamp!==epoch||space?.id!==id)return;
   members=nextMembers;role=members.find(m=>m.user_id===user.id)?.role||'viewer';data=nextData;
   if(!members.some(m=>m.user_id===user.id)){unwatch();space=null;data={accounts:[],movements:[],obligations:[],activity:[]};notify('Tu acceso a este espacio terminó.');}
  }
  render();
 }finally{refreshing=false;if(refreshAgain){refreshAgain=false;scheduleRefresh();}}
}
function scheduleRefresh(){clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>run(refresh),200);}
async function selectSpace(id){
 unwatch();epoch++;space=spaces.find(s=>s.id===id)||null;members=[];role='viewer';data={accounts:[],movements:[],obligations:[],activity:[]};
 if($('#modal').open)$('#modal').close();
 if(!space){render();return;}
 const stamp=epoch;
 status('Cargando…');$('#content').innerHTML='<p role="status">Cargando espacio…</p>';$('#quick-add').disabled=true;
 const [nextMembers,nextData]=await Promise.all([repo.members(id),repo.snapshot(id)]);
 if(stamp!==epoch)return;
 members=nextMembers;role=members.find(m=>m.user_id===user.id)?.role||'viewer';data=nextData;
 if(!members.some(m=>m.user_id===user.id)){space=null;data={accounts:[],movements:[],obligations:[],activity:[]};render();throw new Error('Sin acceso al espacio.');}
 render();
 unwatch=repo.watch?.(id,scheduleRefresh,s=>{if(stamp===epoch)status(s==='SUBSCRIBED'?'Sincronizado':s==='CHANNEL_ERROR'?'Reconectando…':'Conectando…');})||(()=>{});
 status(repo.demo?'Demo local':'Conectado');
}
async function start(repository){
 unwatch();authSubscription?.unsubscribe();epoch++;repo=repository;space=null;spaces=[];members=[];data={accounts:[],movements:[],obligations:[],activity:[]};
 const session=await repo.session();user=session?.user;
 if(!user){$('#welcome').hidden=false;$('#workspace').hidden=true;$('#logout').hidden=true;status('Sin sesión');return;}
 if(repo.client){const result=repo.client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){setTimeout(()=>run(logout),0);}});authSubscription=result.data.subscription;}
 await refresh();
 const token=sessionStorage.getItem('financial-invite');
 if(token&&!repo.demo){notify('Tienes una invitación pendiente. Acéptala con el correo invitado.');openAccept(token);}
}
function openSpace(){openForm('Nuevo espacio',field('name','Nombre','text','','required maxlength="100" placeholder="Ej. Nuestro hogar"')+select('kind','Visibilidad',[['personal','Personal: solo tú'],['shared','Compartido: puedes invitar']])+'<p class="help">Crear un espacio compartido no comparte tus espacios personales.</p>',async f=>{const id=await repo.createSpace(f.name.trim(),f.kind);spaces=await repo.spaces();await selectSpace(id);});}
function openAccount(){requireEditor();openForm('Añadir cuenta',field('name','Nombre de la cuenta','text','','required maxlength="100" placeholder="Banco, efectivo, ahorro…"')+field('opening','Saldo inicial en pesos','number','0','step="1" min="-9000000000000" max="9000000000000" required')+dateField()+'<p class="help">Registra el saldo de partida. Las transferencias posteriores no crean ingresos.</p>',async(f,id)=>{const n=Number(f.opening);if(!Number.isSafeInteger(n)||Math.abs(n)>9e12)throw new Error('Saldo inicial inválido');await command({action:'account',name:f.name.trim(),opening:n,date:isoDate(f.date)},id);});}
function openRecord(){requireEditor();if(!data.accounts.length){openAccount();return;}openForm('Registrar movimiento',select('kind','Tipo',[['expense','Gasto'],['income','Ingreso'],['transfer','Transferencia entre cuentas']])+field('title','Descripción','text','','required maxlength="150" placeholder="Ej. Mercado del hogar"')+amountField()+select('account','Cuenta',optionsAccounts())+`<div id="destination-field" hidden>${select('destination','Cuenta destino',optionsAccounts())}</div>`+dateField()+field('category','Categoría','text','General','maxlength="80" required'),async(f,id)=>{await command({action:'record',title:f.title.trim(),kind:f.kind,amount:amount(f.amount),account:f.account,destination:f.kind==='transfer'?f.destination:'',date:isoDate(f.date),category:f.category.trim()},id);});$('#field-kind').onchange=()=>{$('#destination-field').hidden=$('#field-kind').value!=='transfer';};}
function openObligation(kind='expense',id){requireEditor();const ob=id?data.obligations.find(o=>o.id===id):null;if(id&&!ob)throw new Error('Actualiza la lista');openForm(ob?'Editar obligación':kind==='income'?'Ingreso previsto':'Nueva obligación',field('title','Descripción','text',ob?.title||'','required maxlength="150"')+amountField(ob?.amount||'')+field('date','Fecha prevista','date',ob?.due_date||today(),'required')+(!ob?field('category','Categoría','text','General','required maxlength="80"'):'')+`<p class="help">${ob?'Se comprobará que nadie haya editado la misma versión.':'Esto es un compromiso previsto: todavía no cambia el saldo real.'}</p>`,async(f,operation)=>{await command(ob?{action:'edit_obligation',id:ob.id,version:ob.version,title:f.title.trim(),amount:amount(f.amount),date:isoDate(f.date)}:{action:'obligation',title:f.title.trim(),kind,amount:amount(f.amount),date:isoDate(f.date),category:f.category.trim()},operation);});}
function openPay(id){requireEditor();const ob=data.obligations.find(o=>o.id===id);if(!ob)throw new Error('Actualiza la lista');openForm(ob.kind==='income'?'Registrar cobro':'Registrar pago',`<p><strong>${esc(ob.title)}</strong></p><p>Pendiente: ${cop(remaining(ob))}</p>`+amountField(remaining(ob))+select('account','Cuenta utilizada',optionsAccounts())+dateField()+'<p class="help">Puedes registrar un pago parcial. El saldo de la cuenta cambia al confirmar.</p>',async(f,operation)=>{await command({action:'pay',id:ob.id,version:ob.version,account:f.account,amount:amount(f.amount),date:isoDate(f.date)},operation);});}
function download(name,contents,type){const url=URL.createObjectURL(new Blob([contents],{type}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),500);}
function exportData(csv=false){if(csv){const cell=v=>'"'+String(v??'').replace(/^[=+@-]/,"'").replace(/"/g,'""')+'"';const rows=[['fecha','tipo','descripcion','valor','cuenta','destino','autor'],...data.movements.map(m=>[m.movement_date,m.kind,m.title,m.amount,nameAccount(m.account_id),m.to_account_id?nameAccount(m.to_account_id):'',author(m.created_by)])];download('financial-movimientos.csv','\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');}else download('financial-espacio.json',JSON.stringify({format:'financial-shared-export-v1',exportedAt:new Date().toISOString(),space,data},null,2),'application/json');}
function openImport(){requireEditor();let preview;openForm('Importar respaldo anterior',field('file','Respaldo JSON','file','','accept=".json,application/json" required')+'<div id="import-preview" class="preview" hidden></div><label class="check-row"><input type="checkbox" name="confirm" required>Confirmo importar en este espacio</label><p class="help">Se conserva el identificador de origen para evitar duplicados. No importa cuentas ni sesiones.</p>',async(_f,id)=>{if(!preview)throw new Error('Selecciona un respaldo válido');await command({action:'import',items:preview.items},id);});$('#field-file').onchange=()=>run(async()=>{preview=null;const file=$('#field-file').files[0];if(!file)return;if(file.size>5_000_000)throw new Error('El respaldo supera 5 MB.');const p=legacyPreview(JSON.parse(await file.text()));if(p.items.length>2000)throw new Error('Máximo 2000 obligaciones por importación.');preview=p;$('#import-preview').hidden=false;$('#import-preview').innerHTML=`<strong>${p.items.length} obligaciones · ${esc(space.name)}</strong><ul>${p.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul><ul>${p.items.slice(0,10).map(o=>`<li>${esc(o.title)} · ${esc(o.date)} · ${cop(o.amount)}</li>`).join('')}</ul>`;});}
function openInvite(){if(repo.demo){notify('Las invitaciones requieren conectar Supabase e iniciar sesión.');return;}openForm('Invitar a una persona',field('email','Correo del invitado','email','','required')+select('role','Permiso',[['editor','Editor: registra y modifica'],['viewer','Lector: consulta'],['admin','Administrador: también gestiona miembros']])+'<p class="help">Se genera un enlace de un uso que vence en 7 días. Lo compartes tú; no se envía correo automáticamente.</p>',async f=>{const token=await repo.invite(space.id,f.email,f.role);const url=new URL('shared.html',location.href);url.searchParams.set('invite',token);setTimeout(()=>{openForm('Enlace de invitación',field('link','Copia y comparte este enlace','url',url.href,'readonly')+'<p class="help">La otra persona debe entrar con el correo invitado antes de aceptar. El enlace da acceso a todas las cuentas de este espacio.</p>',async()=>{});$('#modal-form button[type=submit]').textContent='Listo';},0);});}
function openAccept(token){openForm('Aceptar invitación','<p>Entraste como <strong>'+esc(user.email)+'</strong>. La invitación solo funciona con el correo destinatario.</p>',async()=>{const id=await repo.accept(token);sessionStorage.removeItem('financial-invite');spaces=await repo.spaces();await selectSpace(id);});$('#modal-form button[type=submit]').textContent='Aceptar y abrir espacio';}
function openMember(id){const m=members.find(m=>m.user_id===id);if(!m)return;if(repo.demo){notify('La gestión de miembros se prueba con Supabase; la demo solo tiene tu usuario local.');return;}openForm('Gestionar acceso',`<p>${esc(m.display_name)}</p>`+select('role','Permiso',[['admin','Administrador'],['editor','Editor'],['viewer','Lector'],['remove','Retirar del espacio']],m.role)+'<p class="help">No puedes retirar al último administrador.</p>',async f=>{await repo.setMember(space.id,id,f.role==='remove'?null:f.role);await refresh();});}
async function showInvitations(){const list=await repo.invitations(space.id);openForm('Invitaciones',list.map(i=>`<div class="row"><div><strong>${esc(i.email)}</strong><small>${esc(i.role)} · ${i.accepted_at?'Aceptada':i.revoked_at?'Revocada':new Date(i.expires_at)<new Date()?'Vencida':'Pendiente'}</small></div>${!i.accepted_at&&!i.revoked_at?button('revoke-invitation','Revocar',`data-id="${i.id}"`):''}</div>`).join('')||'<p>No hay invitaciones.</p>',async()=>{});$('#modal-form button[type=submit]').textContent='Cerrar';}
async function action(name,id){if(name==='space')return openSpace();if(!space)throw new Error('Crea un espacio primero');if(name==='record')openRecord();else if(name==='account')openAccount();else if(name==='obligation')openObligation();else if(name==='expected-income')openObligation('income');else if(name==='edit')openObligation('expense',id);else if(name==='pay')openPay(id);else if(name==='export')exportData();else if(name==='csv')exportData(true);else if(name==='import')openImport();else if(name==='invite')openInvite();else if(name==='member')openMember(id);else if(name==='invitations')await showInvitations();else if(name==='revoke-invitation'){await repo.revokeInvitation(space.id,id);$('#modal').close();notify('Invitación revocada.');}else if(name==='cutoff'){openForm('Corte de quincena',field('cut','Último día del primer tramo','number',localStorage.getItem(`financial-cut:${user.id}:${space.id}`)||'14','required min="1" max="27" step="1"'),async f=>{const cut=Number(f.cut);if(!Number.isInteger(cut)||cut<1||cut>27)throw new Error('Selecciona un día entre 1 y 27');localStorage.setItem(`financial-cut:${user.id}:${space.id}`,String(cut));render();});}else if(name==='refresh'){await refresh();notify('Datos actualizados.');}}
document.addEventListener('click',event=>{const b=event.target.closest('button[data-action]');if(b&&!b.disabled)run(()=>action(b.dataset.action,b.dataset.id));});
$('#navigation').onclick=event=>{const b=event.target.closest('[data-view]');if(!b)return;view=b.dataset.view;render();};
$('#month').onchange=()=>{if($('#month').value)render();};$('#space-select').onchange=()=>run(()=>selectSpace($('#space-select').value));$('#new-space').onclick=()=>run(openSpace);$('#quick-add').onclick=()=>run(openRecord);
async function logout(){unwatch();authSubscription?.unsubscribe();authSubscription=null;epoch++;clearTimeout(refreshTimer);if(repo&&!repo.demo&&user){const current=repo;user=null;await current.logout().catch(()=>notify('Sesión local cerrada. El cierre remoto no pudo confirmarse.'));}user=null;space=null;spaces=[];members=[];data={accounts:[],movements:[],obligations:[],activity:[]};repo=null;if($('#modal').open)$('#modal').close();$('#content').replaceChildren();$('#welcome').hidden=false;$('#workspace').hidden=true;$('#logout').hidden=true;status('Sin sesión');notify('Sesión cerrada.');}
$('#logout').onclick=()=>run(logout);
function configForThisEnvironment(value){
 const config=normalizePublicConfig(value);
 return window.FINANCIAL_SHARED_TARGET?browserConfigFromEnvironment({SUPABASE_TARGET:window.FINANCIAL_SHARED_TARGET,SUPABASE_URL:config.url,SUPABASE_PUBLISHABLE_KEY:config.publishableKey}):config;
}
function getConfig(){try{const candidate=window.FINANCIAL_SHARED_CONFIG?.url?window.FINANCIAL_SHARED_CONFIG:JSON.parse(localStorage.getItem(configKey)||'null');const config=configForThisEnvironment(candidate);return config.url?config:null;}catch{return null;}}
$('#config-form').onsubmit=event=>{event.preventDefault();run(async()=>{
 const f=new FormData(event.target),config=configForThisEnvironment({url:f.get('url'),publishableKey:f.get('key')});
 localStorage.setItem(configKey,JSON.stringify(config));
 notify('Configuración pública guardada. Ya puedes entrar con Google o email.');
});};
async function remoteRepository(){const config=getConfig();if(!config)throw new Error('Configura Supabase en la sección inferior o explora la demostración.');return connectSupabase(config);}
function emailPasswordForm(title,submit,handler){openForm(title,field('email','Email','email','','required autocomplete="email"')+field('password','Contraseña','password','','required minlength="8" autocomplete="current-password"')+'<p class="help">Usa al menos 8 caracteres. Tu contraseña no se guarda en este dispositivo por la app.</p>',handler);$('#modal-form button[type=submit]').textContent=submit;}
$('#login-google').onclick=()=>run(async()=>{const remote=await remoteRepository();await remote.loginWithGoogle();});
$('#login-email').onclick=()=>emailPasswordForm('Entrar con email','Entrar',async f=>{const remote=await remoteRepository();await remote.loginWithPassword(f.email.trim(),f.password);await start(remote);});
$('#signup-email').onclick=()=>emailPasswordForm('Crear cuenta','Crear cuenta',async f=>{const remote=await remoteRepository();const result=await remote.signUpWithPassword(f.email.trim(),f.password);if(result.session)await start(remote);else notify('Revisa tu email para confirmar la cuenta antes de entrar.');});
$('#demo').onclick=()=>run(async()=>{await start(demoRepository());if(!spaces.length){const id=await repo.createSpace('Nuestro hogar · demo','shared');await repo.command(id,{action:'account',name:'Cuenta del hogar',opening:2500000,date:today()});const snap=await repo.snapshot(id);await repo.command(id,{action:'record',title:'Mercado de la semana',kind:'expense',amount:185000,account:snap.accounts[0].id,date:today(),category:'Mercado'});await repo.command(id,{action:'obligation',title:'Servicios del hogar',kind:'expense',amount:280000,date:today(),category:'Servicios'});await repo.command(id,{action:'obligation',title:'Próximo ingreso',kind:'income',amount:1800000,date:today(),category:'Ingreso'});spaces=await repo.spaces();await selectSpace(id);}notify('Estás en la demostración. Estos datos no son tus finanzas reales.');});
window.addEventListener('online',()=>{status('Reconectando…');scheduleRefresh();});window.addEventListener('offline',()=>status(repo?.demo?'Demo local':'Sin conexión · sin guardar cambios nuevos'));
window.addEventListener('focus',scheduleRefresh);setInterval(()=>{if(!document.hidden&&repo&&!repo.demo)scheduleRefresh();},30000);
const invite=new URL(location.href).searchParams.get('invite');if(invite){sessionStorage.setItem('financial-invite',invite);history.replaceState({},'',location.pathname);notify('Entra con el correo invitado para aceptar el acceso al espacio.');}
const config=getConfig();if(config){$('#project-setup').hidden=Boolean(window.FINANCIAL_SHARED_CONFIG?.url);$('#project-url').value=config.url;$('#project-key').value=config.publishableKey;run(async()=>start(await connectSupabase(config)));}
// Shared shell is installed separately; no legacy cache controls shared data.
if('serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js').catch(()=>{});
