import {datosGuia, medidaGuia, validarGuia, crearGuia} from './guia-envio-v2.js?v=2026-12-02e';
import {telefonoHonduras} from './telefonos.js?v=2026-12-02f';

export function fichaDeCliente(c,clientes=[]){
 const cl=c.cliente||{},texto=v=>String(v||'').trim(),normal=v=>texto(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').toUpperCase();
 let ficha;
 if(cl.id||c.clienteId)ficha=clientes.find(x=>x.id===(cl.id||c.clienteId));
 else{
  const rtn=texto(cl.rtn).replace(/\D/g,'');
  const candidatos=rtn?clientes.filter(x=>texto(x.rtn).replace(/\D/g,'')===rtn):clientes.filter(x=>normal(x.nombre)&&normal(x.nombre)===normal(cl.nombre));
  if(candidatos.length===1)ficha=candidatos[0];
 }
 return ficha;
}
export function receptorDeCliente(c,clientes=[]){
 const cl=c.cliente||{},ficha=fichaDeCliente(c,clientes)||{},texto=v=>String(v||'').trim();
 const contacto=texto(cl.contacto)||texto(ficha.contacto)||(Array.isArray(ficha.contactos)?ficha.contactos:[]).map(p=>texto(p.nombre)).find(Boolean);
 return contacto||texto(cl.nombre)||texto(ficha.nombre);
}
export function telefonoDeCliente(c,clientes=[]){
 const cl=c.cliente||{},texto=v=>String(v||'').trim(),normal=v=>texto(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').toUpperCase();
 if(texto(cl.tel))return telefonoHonduras(cl.tel);
 const ficha=fichaDeCliente(c,clientes);
 if(!ficha)return '';
 const contactos=Array.isArray(ficha.contactos)?ficha.contactos:[];
 const contacto=normal(receptorDeCliente(c,clientes)),coinciden=contacto?contactos.filter(p=>normal(p.nombre)===contacto):[];
 const tel=coinciden.length===1&&texto(coinciden[0].tel)?coinciden[0].tel:ficha.tel||(contactos.length===1?contactos[0].tel:'');
 return telefonoHonduras(tel);
}

export function crearGuiaUI({S,esc,emp,qV,vuDe,logo,draw,toast,medidaGuardada=()=>null,guardarMedida,puedeGuardarMedida=()=>false}){
 const opciones=()=>({empresa:emp(),qV,vuDe});
 function inicializar(c){
  if(S.f.guiaId===c.id)return;
  Object.keys(S.f).filter(k=>k.startsWith('guia_')).forEach(k=>delete S.f[k]);
  const vendedor=(S.usuarios||[]).find(u=>u.id===c.vendedor)||{};
  const g=datosGuia({...c,cliente:{...c.cliente,contacto:receptorDeCliente(c,S.cli),tel:telefonoDeCliente(c,S.cli)},vendedorInfo:{...vendedor,...c.vendedorInfo}},opciones());
  g.telefono=telefonoHonduras(g.telefono);g.vendedorTel=telefonoHonduras(g.vendedorTel);
  Object.entries(g).forEach(([k,v])=>S.f['guia_'+k]=v);
  let medida=medidaGuardada();try{medidaGuia(medida);}catch{medida={ancho:3,alto:3};}
  S.f.guia_ancho=String(medida.ancho);S.f.guia_alto=String(medida.alto);S.f.guiaId=c.id;
 }
 function campo(k,label,multi=false){
  const id='guia_'+k,v=esc(S.f[id]??'');
  return `<div class="field"><label for="${id}">${label}</label>${multi?`<textarea id="${id}" data-k="${id}" rows="2">${v}</textarea>`:`<input id="${id}" data-k="${id}" value="${v}">`}</div>`;
 }
 function html(c){
  if(!S.f.guiaOpc)return '';inicializar(c);
  return `<section class="card guia-form" aria-label="Guía de envío"><h3>Guía de envío</h3>
  <div class="guia-medida" role="group" aria-label="Medida en pulgadas" title="Medida en pulgadas">${['ancho','alto'].map((k,n)=>`${n?'<span aria-hidden="true">×</span>':''}<input id="guia_${k}" aria-label="${k==='ancho'?'Ancho':'Alto'} (pulgadas)" data-k="guia_${k}" inputmode="decimal" autocomplete="off" size="3" value="${esc(S.f['guia_'+k]||'')}">`).join('')}${guardarMedida&&puedeGuardarMedida()?`<button class="btn sm" type="button" data-a="guiaGuardarMedida" ${S.busy?'disabled':''}>Guardar</button>`:''}</div>
  ${campo('direccion','Dirección',true)}
  <div class="grid2">${campo('destinatario','Nombre de quien recibe')}${campo('telefono','Teléfono de quien recibe')}</div>
  ${campo('contenido','Producto y cantidad',true)}
  <div class="grid2">${campo('vendedor','Nombre del vendedor')}${campo('vendedorTel','Teléfono del vendedor')}</div>
  <div class="actions"><button class="btn primary" data-a="guiaGenerar" ${S.busy?'disabled':''}>Descargar guía</button></div></section>`;
 }
 async function generar(){
  const c=S.cot.find(x=>x.id===S.m?.id);if(!c||!window.jspdf)return;
  try{
   const medida={ancho:S.f.guia_ancho,alto:S.f.guia_alto};medidaGuia(medida);
   const g={};for(const k of ['direccion','destinatario','telefono','contenido','vendedor','vendedorTel'])g[k]=String(S.f['guia_'+k]||'').trim();g.telefono=telefonoHonduras(g.telefono);g.vendedorTel=telefonoHonduras(g.vendedorTel);validarGuia(g);
   const pdf=crearGuia({...c,guiaEnvio:g},medida,{...opciones(),logo,jsPDF:window.jspdf.jsPDF});
   S.busy=true;draw();
   pdf.save('Guia '+c.numero+' - '+String(g.destinatario).replace(/[\\/:*?"<>|]+/g,'').slice(0,40)+'.pdf');
   toast('Guía descargada. Imprima a tamaño real (100%).');
  }catch(e){console.error(e);toast(e.message||'No se pudo preparar la guía.');}
  finally{S.busy=false;draw();}
 }
 async function guardar(){
  if(!guardarMedida||!puedeGuardarMedida()||S.busy)return;
  try{
   const medida={ancho:Number(String(S.f.guia_ancho??'').replace(',','.')),alto:Number(String(S.f.guia_alto??'').replace(',','.'))};medidaGuia(medida);
   S.busy=true;draw();await guardarMedida(medida);
   toast('Medida guardada para las próximas guías.');
  }catch(e){console.error(e);toast(e.message||'No se pudo guardar la medida.');}
  finally{S.busy=false;draw();}
 }
 return {html,generar,guardar};
}
