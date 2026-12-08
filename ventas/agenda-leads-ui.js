export function crearLeadsAgenda({S,esc,draw,toast,call}) {
 let uid='',leads=null,cargando=false,ocupado=false,error='';
 const telefono=t=>/^504\d{8}$/.test(t)?'+504 '+t.slice(3,7)+'-'+t.slice(7):'+'+t;
 function reiniciar(){uid='';leads=null;cargando=false;ocupado=false;error='';}
 async function cargar(){
  if(!S.admin||cargando)return;
  const actual=S.me.uid;uid=actual;cargando=true;error='';
  try{const r=await call({accion:'agendaLeads'});if(uid===actual&&S.me?.uid===actual)leads=r.data.leads||[];}
  catch(e){if(uid===actual)error=e.message||'No se pudo cargar la lista.';}
  finally{if(uid===actual){cargando=false;draw();}}
 }
 function vista(){
  if(uid!==S.me?.uid)reiniciar();
  if(leads===null&&!cargando&&!error)cargar();
  return `<section class="panel"><h2>Leads · atención manual</h2><p class="sub">El agente no responderá ni enviará recordatorios a estos números mientras estén en esta lista.</p>
   <div class="actions" style="align-items:end"><div class="field" style="flex:1 1 220px"><label for="ag_lead_nombre">Nombre o empresa</label><input id="ag_lead_nombre" data-k="ag_lead_nombre" maxlength="120" value="${esc(S.f.ag_lead_nombre||'')}"></div>
   <div class="field" style="flex:0 1 210px"><label for="ag_lead_tel">WhatsApp</label><input id="ag_lead_tel" data-k="ag_lead_tel" type="tel" placeholder="+504 9979-2276" value="${esc(S.f.ag_lead_tel||'')}"></div>
   <button class="btn pri" data-a="agLeadGuardar" ${ocupado||cargando?'disabled':''}>Agregar lead</button><button class="btn" data-a="agLeadsActualizar" ${ocupado||cargando?'disabled':''}>Actualizar</button></div>
   ${error?`<p role="alert">${esc(error)}</p>`:cargando&&leads===null?'<p class="empty">Cargando leads…</p>':leads?.length?`<table><thead><tr><th>Nombre o empresa</th><th>WhatsApp</th><th>Agente</th><th></th></tr></thead><tbody>${leads.map(l=>`<tr><td>${esc(l.nombre)}</td><td><a href="https://wa.me/${esc(l.tel)}" target="_blank" rel="noopener">${esc(telefono(l.tel))}</a></td><td>Sin respuestas automáticas</td><td><button class="btn sm" data-a="agLeadQuitar" data-v="${esc(l.tel)}" ${ocupado?'disabled':''}>Quitar de lista</button></td></tr>`).join('')}</tbody></table>`:'<p class="empty">Todavía no has agregado leads.</p>'}</section>`;
 }
 const acciones={
  agLeadsActualizar:cargar,
  async agLeadGuardar(){
   if(!S.admin||ocupado)return;
   const nombre=String(S.f.ag_lead_nombre||'').trim(),tel=String(S.f.ag_lead_tel||'').trim();
   if(!nombre||!tel)return toast('Escribe el nombre y el WhatsApp del lead.');
   ocupado=true;draw();
   try{await call({accion:'agendaLeadGuardar',nombre,tel});S.f.ag_lead_nombre='';S.f.ag_lead_tel='';await cargar();toast('Lead guardado. El agente no le responderá.');}
   catch(e){toast(e.message||'No se pudo guardar el lead.');}finally{ocupado=false;draw();}
  },
  async agLeadQuitar(tel){
   if(!S.admin||ocupado||!confirm('¿Quitar este lead de la lista? El agente podrá volver a responderle, respetando las demás pausas del chat.'))return;
   ocupado=true;draw();
   try{await call({accion:'agendaLeadQuitar',tel});await cargar();toast('Lead quitado de la lista.');}
   catch(e){toast(e.message||'No se pudo quitar el lead.');}finally{ocupado=false;draw();}
  }
 };
 return {vista,acciones,reiniciar};
}
