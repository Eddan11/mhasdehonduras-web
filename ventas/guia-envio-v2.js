import { unidadTexto, abreviarTexto } from './unidades-texto.js?v=2026-11-05g';

export function medidaGuia(formato){
 const medidas=[formato?.ancho,formato?.alto].map(x=>Number(String(x??'').replace(',','.'))*25.4);
 if(medidas.some(x=>!Number.isFinite(x)||x<25.4||x>500))throw new Error('Escriba ancho y alto entre 1 y 19.68 pulgadas.');
 return medidas;
}
export function datosGuia(c,{empresa={},qV=i=>i.cantidad||1,vuDe=()=>({n:'UNIDAD'})}={}){
 const cl=c.cliente||{},v=c.vendedorInfo||{};
 return {
  direccion:cl.direccion||'',destinatario:cl.contacto||cl.nombre||'',telefono:cl.tel||'',
  contenido:(c.items||[]).map(i=>`${qV(i)} ${unidadTexto(vuDe(i).n,qV(i))} ${abreviarTexto(i.nombre)}`).join('\n'),
  vendedor:c.vendedorNombre||v.nombre||'',vendedorTel:v.tel||'',...c.guiaEnvio
 };
}
export function validarGuia(g){
 for(const [k,nombre] of [['direccion','la dirección'],['destinatario','el nombre de quien recibe'],['telefono','el teléfono de quien recibe'],['contenido','el producto y la cantidad'],['vendedor','el nombre del vendedor'],['vendedorTel','el teléfono del vendedor']]){
  if(!String(g[k]||'').trim())throw new Error('Complete '+nombre+'.');
 }
}
// Etiqueta de identificación MHAS: no emite ni sustituye la guía oficial del transportista.
export function crearGuia(c,fmt,{jsPDF,logo,qV,vuDe,empresa={}}){
 const [pw,ph]=medidaGuia(fmt),g=datosGuia(c,{empresa,qV,vuDe});validarGuia(g);
 const d=new jsPDF({unit:'mm',format:[pw,ph],orientation:pw>ph?'landscape':'portrait'});
 const W=pw-8,maxH=ph-8;
 const rows=[
  {s:'RECIBE: '+g.destinatario,size:12,bold:true},
  {s:'TELÉFONO: '+g.telefono,size:10,bold:true},
  {s:'DIRECCIÓN: '+g.direccion,size:10,rule:true},
  {s:'PRODUCTO Y CANTIDAD:\n'+g.contenido,size:9,rule:true},
  {s:'VENDEDOR: '+g.vendedor+'\nTELÉFONO: '+g.vendedorTel,size:9,bold:true,rule:true}
 ];
 let layout,scale=1;
 for(;scale>=.549;scale-=.05){
  layout=rows.map(r=>{const size=Math.max(7,r.size*scale);d.setFont('helvetica',r.bold?'bold':'normal');d.setFontSize(size);const lines=d.splitTextToSize(String(r.s),W),lineH=size*.352778*1.15;return {...r,size,lines,lineH,height:lines.length*lineH+2};});
  if(layout.reduce((n,r)=>n+r.height,0)+13<=maxH)break;
 }
 if(scale<.549)throw new Error('La información no cabe legible en esta medida. Use una etiqueta más grande o reduzca el texto; no se recortó ningún dato.');
 if(!logo)throw new Error('No cargó el logo de MHAS. Vuelva a abrir la guía.');
 d.setTextColor(0);d.setDrawColor(0);d.setLineWidth(.2);
 const lw=Math.min(24,W*.5);d.addImage(logo,'JPEG',(pw-lw)/2,4,lw,lw*.4975);
 let y=17;
 for(const r of layout){
  if(r.rule)d.line(4,y-.7,pw-4,y-.7);
  d.setFont('helvetica',r.bold?'bold':'normal');d.setFontSize(r.size);
  d.text(r.lines,4,y+r.lineH*.82,{lineHeightFactor:1.15});y+=r.height;
 }
 return d;
}
