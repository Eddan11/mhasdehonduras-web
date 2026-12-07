// Orden visual: mueve filas completas, sin cambiar datos ni índices de las acciones.
const texto=v=>String(v??'').replace(/\s+/g,' ').trim();
const natural=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
export function claveOrden(v){
 const s=texto(v);if(!s||/^(?:—|–|-|Cargando…|Sin dato)$/i.test(s))return null;
 const fecha=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/);
 if(fecha)return {tipo:'numero',valor:Number(fecha[3])*10000+Number(fecha[2])*100+Number(fecha[1])};
 const iso=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if(iso)return {tipo:'numero',valor:Number(iso[1]+iso[2]+iso[3])};
 const num=s.replace(/^(?:L\.?|HNL|\$)\s*/i,'').replace(/\s*%$/,'').replace(/,/g,'');
 if(/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(num))return {tipo:'numero',valor:Number(num)};
 return {tipo:'texto',valor:s};
}
export function compararOrden(a,b,direccion='asc'){
 const x=claveOrden(a),y=claveOrden(b);if(x===null||y===null)return x===y?0:x===null?1:-1;
 const n=x.tipo==='numero'&&y.tipo==='numero'?x.valor-y.valor:natural.compare(String(x.valor),String(y.valor));
 return direccion==='desc'?-n:n;
}
const icono='<svg class="orden-icono" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path class="orden-arriba" d="M5 16V4m-3 3 3-3 3 3"/><path class="orden-abajo" d="M14 4v12m-3-3 3 3 3-3"/></svg>';
export function crearOrdenTablas({document:doc=globalThis.document,ambito=()=>'',Observer=globalThis.MutationObserver}={}){
 const estados=new Map(),claves=new WeakMap(),raices=['view','sheet'].map(id=>doc.getElementById(id)).filter(Boolean);
 const celdas=fila=>Array.from(fila.cells);
 function valor(fila,col){const celda=celdas(fila)[col];if(!celda)return '';return celda.dataset.sortValue??celda.querySelector('input:not([type="checkbox"]),select,textarea')?.value??celda.innerText??celda.textContent;}
 function aplicar(tabla,estado){
  if(!estado)return;
  for(const cuerpo of tabla.tBodies){
   let grupo=[];
   const ordenar=()=>{if(grupo.length<2){grupo=[];return;}const inicial=grupo.slice(),orden=grupo.map((fila,i)=>({fila,i})).sort((a,b)=>compararOrden(valor(a.fila,estado.col),valor(b.fila,estado.col),estado.dir)||a.i-b.i).map(x=>x.fila);
    if(orden.some((fila,i)=>fila!==inicial[i])){const fin=inicial.at(-1).nextSibling;orden.forEach(fila=>cuerpo.insertBefore(fila,fin));}grupo=[];};
   for(const fila of Array.from(cuerpo.rows)){
    if(celdas(fila).some(c=>c.colSpan>1||c.rowSpan>1)||fila.classList.contains('tfoot'))ordenar();
    else grupo.push(fila);
   }ordenar();
  }
 }
 function indicadores(tabla,estado){
  tabla.querySelectorAll('thead th').forEach((th,col)=>{const boton=th.querySelector('button[data-orden-col]');if(!boton)return;const activo=estado?.col===col;th.setAttribute('aria-sort',activo?(estado.dir==='asc'?'ascending':'descending'):'none');boton.dataset.direccion=activo?estado.dir:'';boton.title='Ordenar '+(activo&&estado.dir==='asc'?'de mayor a menor':'de menor a mayor');});
 }
 function actualizar(){
  const repetidas=new Map();
  for(const raiz of raices)for(const tabla of raiz.querySelectorAll('table')){
   const fila=tabla.tHead?.rows[0];if(!fila||tabla.tHead.rows.length!==1)continue;
   const heads=celdas(fila),firma=raiz.id+'|'+ambito(raiz.id)+'|'+(tabla.getAttribute('aria-label')||'')+'|'+heads.map(h=>texto(h.textContent)).join('|'),n=repetidas.get(firma)||0;repetidas.set(firma,n+1);
   const key=firma+'|'+n;claves.set(tabla,key);
   if(!estados.has(key)&&tabla.dataset.sortDefault){const [col,dir]=tabla.dataset.sortDefault.split(':');estados.set(key,{col:Number(col),dir:dir==='desc'?'desc':'asc'});}
   heads.forEach((th,col)=>{if(th.tagName!=='TH'||!texto(th.textContent)||th.colSpan>1||th.querySelector('input,select,button,a'))return;
    const boton=doc.createElement('button');boton.type='button';boton.className='orden-columna';boton.dataset.ordenCol=String(col);
    const etiqueta=doc.createElement('span');while(th.firstChild)etiqueta.appendChild(th.firstChild);boton.appendChild(etiqueta);boton.insertAdjacentHTML('beforeend',icono);th.appendChild(boton);th.scope='col';
   });
   const estado=estados.get(key);aplicar(tabla,estado);indicadores(tabla,estado);
  }
 }
 const observador=Observer?new Observer(()=>ejecutar()):null;
 function observar(){raices.forEach(r=>observador?.observe(r,{childList:true,subtree:true}));}
 function ejecutar(){observador?.disconnect();try{actualizar();}finally{observar();}}
 doc.addEventListener('click',e=>{const boton=e.target.closest?.('button[data-orden-col]');if(!boton||!raices.some(r=>r.contains(boton)))return;e.preventDefault();e.stopPropagation();const tabla=boton.closest('table'),key=claves.get(tabla),col=Number(boton.dataset.ordenCol),prev=estados.get(key);estados.set(key,{col,dir:prev?.col===col&&prev.dir==='asc'?'desc':'asc'});ejecutar();},true);
 ejecutar();return {actualizar:ejecutar};
}

