import {datosGuia, medidaGuia, validarGuia, crearGuia} from './guia-envio-v2.js?v=2026-12-02a';

export function crearGuiaUI({S,esc,emp,qV,vuDe,logo,draw,toast}){
 const opciones=()=>({empresa:emp(),qV,vuDe});
 function inicializar(c){
  if(S.f.guiaId===c.id)return;
  Object.keys(S.f).filter(k=>k.startsWith('guia_')).forEach(k=>delete S.f[k]);
  const vendedor=(S.usuarios||[]).find(u=>u.id===c.vendedor)||{};
  const g=datosGuia({...c,vendedorInfo:{...vendedor,...c.vendedorInfo}},opciones());
  Object.entries(g).forEach(([k,v])=>S.f['guia_'+k]=v);
  S.f.guia_ancho='';S.f.guia_alto='';S.f.guiaId=c.id;
 }
 function campo(k,label,multi=false){
  const id='guia_'+k,v=esc(S.f[id]??'');
  return `<div class="field"><label for="${id}">${label}</label>${multi?`<textarea id="${id}" data-k="${id}" rows="3">${v}</textarea>`:`<input id="${id}" data-k="${id}" value="${v}">`}</div>`;
 }
 function html(c){
  if(!S.f.guiaOpc)return '';inicializar(c);
  return `<section class="card" aria-label="Guía de envío" style="margin-top:12px"><h3>Guía de envío</h3>
  <div class="grid2">${['ancho','alto'].map(k=>`<div class="field"><label for="guia_${k}">${k==='ancho'?'Ancho':'Alto'} (pulgadas)</label><input id="guia_${k}" data-k="guia_${k}" inputmode="decimal" autocomplete="off" value="${esc(S.f['guia_'+k]||'')}"></div>`).join('')}</div>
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
   const g={};for(const k of ['direccion','destinatario','telefono','contenido','vendedor','vendedorTel'])g[k]=String(S.f['guia_'+k]||'').trim();validarGuia(g);
   const pdf=crearGuia({...c,guiaEnvio:g},medida,{...opciones(),logo,jsPDF:window.jspdf.jsPDF});
   S.busy=true;draw();
   pdf.save('Guia '+c.numero+' - '+String(g.destinatario).replace(/[\\/:*?"<>|]+/g,'').slice(0,40)+'.pdf');
   toast('Guía descargada. Imprima a tamaño real (100%).');
  }catch(e){console.error(e);toast(e.message||'No se pudo preparar la guía.');}
  finally{S.busy=false;draw();}
 }
 return {html,generar};
}
