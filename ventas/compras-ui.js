// Compras reutiliza Productos, Inventario y Por pagar. No contiene credenciales ni costos iniciales.
export function calcularVencimientoCompra(fecha,dias){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha||'')||dias===''||dias==null)return '';
  const base=Date.parse(fecha+'T00:00:00Z'),n=Number(dias);
  if(!Number.isFinite(base)||new Date(base).toISOString().slice(0,10)!==fecha||!Number.isInteger(n)||n<0||n>3650)return '';
  const vence=new Date(base+n*864e5).toISOString().split('T')[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(vence)?vence:'';
}
export function ultimasReferenciasProveedor(compras,proveedor){
  const clave=v=>String(v??'').trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return [...new Set((compras||[]).filter(c=>!c.eliminada&&c.estado!=='anulada'&&clave(c.proveedor)===clave(proveedor)&&c.factura)
    .sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''))||Number(b.creado||0)-Number(a.creado||0)||String(b.id||'').localeCompare(String(a.id||'')))
    .map(c=>String(c.factura)))];
}
export function importesCompra(c){
 if(c.estado==='blanco')return {sinIsv:null,conIsv:null};
 const conIsv=Math.round((Number(c.total)||0)*100)/100,dato=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x));
 const sinIsv=dato(c.isv)?Math.round((conIsv-Number(c.isv))*100)/100:dato(c.base)?Math.round((Number(c.base)+Number(c.cargos||0))*100)/100:null;
 return {sinIsv,conIsv};
}
export function crearCompras(ctx) {
  const {S,esc,empresa=v=>esc(String(v??"").toLocaleUpperCase("es-HN")),L,fdate,today,r2,draw,toast,call,fallo,pagoForm,pagosHtml,saldo,leerPago,clearForm}=ctx;
  const uid=()=>crypto.randomUUID();
  const sumar=(filas,valor)=>filas.reduce((n,f)=>n+Math.round((Number(valor(f))||0)*100),0)/100;
  const cantidades=(filas,valor)=>{const grupos=new Map();filas.forEach(i=>{const clave=String(unidad(i)).trim().toLowerCase();grupos.set(clave,(grupos.get(clave)||0)+Number(valor(i)||0));});return [...grupos].map(([u,n])=>r6(n).toLocaleString('en-US')+' '+esc(u)).join('<br>')||'—';};
  const claveProveedor=v=>String(v??'').trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  let rtnAutomatico=null,referenciaProveedor=null;
  function completarProveedor(){
    const clave=claveProveedor(S.f.cp_prov),fichas=(S.proveedores||[]).filter(p=>claveProveedor(p.nombre)===clave);
    const anteriores=compras().filter(p=>p.estado!=='anulada'&&claveProveedor(p.proveedor)===clave).sort((a,b)=>(b.actualizado||b.creado||0)-(a.actualizado||a.creado||0));
    const rt=[...new Set(fichas.map(p=>String(p.rtn||'').trim()).filter(Boolean))];
    if(rt.length>1){toast('Hay proveedores con el mismo nombre y distinto RTN. Revise su ficha.');return;}
    const rtn=rt[0]||anteriores.find(p=>p.rtn)?.rtn||'';
    if(rtn){S.f.cp_rtn=String(rtn);rtnAutomatico=String(rtn);}
    else if(rtnAutomatico!==null&&S.f.cp_rtn===rtnAutomatico){S.f.cp_rtn='';rtnAutomatico=null;}
    const input=typeof document!=='undefined'&&document.getElementById('cp_rtn');if(input)input.value=S.f.cp_rtn||'';
    if(!S.compraEdit&&clave!==referenciaProveedor){
      referenciaProveedor=clave;
      const referencias=ultimasReferenciasProveedor(compras(),S.f.cp_prov);
      S.f.cp_fact=referencias[0]||'';
      const campo=typeof document!=='undefined'&&document.getElementById('cp_fact');if(campo)campo.value=S.f.cp_fact;
      const lista=typeof document!=='undefined'&&document.getElementById('cp_referencias');if(lista)lista.innerHTML=referencias.map(f=>`<option value="${esc(f)}">`).join('');
    }
  }
  if(typeof document!=='undefined')document.addEventListener('change',e=>{if(e.target.dataset?.k==='cp_prov'){S.f.cp_prov=e.target.value;completarProveedor();}});
  if(typeof document!=='undefined')document.addEventListener('input',e=>{if(e.target.dataset?.k!=='cp_prov')return;const k=claveProveedor(e.target.value);if([...(S.proveedores||[]).map(p=>p.nombre),...compras().map(p=>p.proveedor)].some(n=>claveProveedor(n)===k)){S.f.cp_prov=e.target.value;completarProveedor();}});
  const r6=n=>Math.round(Number(n)*1e6)/1e6;
  const modoBase=i=>/^etiquetas?$/i.test(i.unidad||'')?'presentacion':'unidad';
  const factor=(i,modo=modoBase(i))=>modo==='unidad'?Number(i.unidades)||1:1;
  const unidad=(i,modo=modoBase(i))=>modo==='unidad'?(i.unidad||'unidad'):(i.presentacion||'presentación');
  const cantidadVista=(i,n=i.cantidad)=>r6(n*factor(i));
  let ultimaUnidad=null;
  const ultimaCompra=id=>(S.compras||[]).filter(c=>c.estado!=='anulada'&&/^\d{4}-\d{2}-\d{2}$/.test(c.fecha||''))
    .flatMap(c=>(c.items||[]).filter(i=>i.prod===id&&Number(i.costo)>0&&Number(i.unidades)>0).map(i=>({c,i})))
    .sort((a,b)=>b.c.fecha.localeCompare(a.c.fecha)||(b.c.actualizado||b.c.creado||0)-(a.c.actualizado||a.c.creado||0)||String(b.c.id||'').localeCompare(String(a.c.id||'')))[0];
  const costoReferencia=(p,modo)=>{
    p=p||{};
    const anterior=S.compraLineaEdit!=null?cart()[S.compraLineaEdit]:null;
    const id=p.id||p.prod,ultima=ultimaCompra(id),base=anterior&&anterior.prod===id?anterior.costo:ultima?Number(ultima.i.costo)/Number(ultima.i.unidades)*(Number(p.unidades)||1):S.costos?.[id]?.compra;
    return Number(base)>0?r6(Number(base)/factor(p,modo)):null;
  };
  const v=k=>esc(S.f[k]??'');
  const cart=()=>S.compraCart||(S.compraCart=[]);
  const compras=()=>S.compras||[];
  const estado=c=>({pendiente:'Pendiente de recibir',parcial:'Recepción parcial',recibida:'Recibida',anulada:'Anulada'}[c.estado]||c.estado);
  const contado=c=>c.tipoPago==='contado';
  const cuenta=c=>(S.cxp||[]).find(x=>x.id===c.cxpId);
  const pagoEstado=c=>c.estado==='anulada'?'—':saldoCompra(c)===null?'Cargando…':saldoCompra(c)<=0.005?'Pagada':'Por pagar';
  const saldoCompra=c=>contado(c)?0:cuenta(c)?saldo(cuenta(c)):null;
  const total=()=>r2(cart().reduce((s,i)=>s+r2(i.cantidad*i.costo)+r2(r2(i.cantidad*i.costo)*i.tasa/100),0)+Number(S.f.cp_cargos||0));
  const retirados=()=>S.compraEdit?(S.compraEdit.items||[]).filter(i=>Number(i.recibida)>0&&!cart().some(x=>x.prod===i.prod&&Number(x.recibida)>0)&&!S.compraEdit.costosAnteriores?.[i.prod]):[];
  function limpiarLinea(){ultimaUnidad=null;delete S.compraLineaEdit;['cp_prod','cp_cant','cp_costo','cp_tasa','cp_line_rec','cp_modo'].forEach(k=>delete S.f[k]);}
  function limpiarCompra(){rtnAutomatico=null;referenciaProveedor=null;S.compraForm=false;S.compraCart=[];S.compraIntento=null;S.compraEdit=null;S.compraError=null;limpiarLinea();Object.keys(S.f).filter(k=>k.startsWith('cp_')).forEach(k=>delete S.f[k]);}
  const avisoError=()=>S.compraError?`<p role="alert" style="color:#ff9898">${esc(S.compraError)}</p>`:'';
  const input=(k,label,type='text',valor=null,extra='')=>`<div class="field"><label for="${k}">${label}</label><input id="${k}" data-k="${k}" type="${type}" value="${valor==null?v(k):esc(valor)}" ${extra}></div>`;
  const chk=(k,label)=>`<label style="display:flex;gap:8px;align-items:center;margin:12px 0"><input style="width:20px;min-height:20px" data-k="${k}" type="checkbox" ${S.f[k]?'checked':''}>${label}</label>`;
  const esCredito=()=>S.f.cp_tipoPago!=='contado';
  const vencimiento=()=>calcularVencimientoCompra(S.f.cp_fecha||today(),esCredito()?(S.f.cp_dias??30):0);
  function actualizarPlazo(){
    const fecha=vencimiento();
    if(fecha)S.f.cp_vence=fecha;
    const el=typeof document!=='undefined'&&document.getElementById('cp_vence_calculado');
    if(el)el.textContent=esCredito()?(fecha?'Vence: '+fdate(fecha)+' · Días calendario desde la fecha de compra.':'Indique una fecha de compra y un plazo válido.'):'Compra de contado: pagada completa, sin cuenta por pagar.';
  }
  function vista() {
    const q=String(S.f.cpq||'').trim().toLowerCase();
    const desde=S.f.cq_desde||'',hasta=S.f.cq_hasta||'';
    const list=compras().filter(c=>(!q||[c.proveedor,c.factura,c.numero].join(' ').toLowerCase().includes(q))&&(!desde||(!!c.fecha&&c.fecha>=desde))&&(!hasta||(!!c.fecha&&c.fecha<=hasta))).sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''))||(b.creado||0)-(a.creado||0));
    const vigentes=list.filter(c=>c.estado!=='anulada'),saldosListos=vigentes.every(c=>saldoCompra(c)!==null);
    return `<h1>Compras</h1><p class="sub">Registre la compra una vez: mercadería recibida en Inventario. Las compras a crédito se vinculan con Por pagar; las de contado quedan pagadas.</p>
      <div class="actions"><button class="btn pri" data-a="cpNueva">Nueva compra</button><button class="btn" data-a="cpPagarTab">Por pagar</button><button class="btn" data-a="cpInvTab">Inventario</button></div>
      ${S.compraForm?formulario():''}
      ${input('cpq','Buscar proveedor o referencia')}
      <div class="row">${input('cq_desde','Desde','date',null,'data-redraw="1"')}${input('cq_hasta','Hasta','date',null,'data-redraw="1"')}<div class="actions"><button class="btn" data-a="cpFechasTodas">Todas las fechas</button></div></div>
      ${desde&&hasta&&desde>hasta?'<p class="note">La fecha Desde debe ser anterior o igual a Hasta.</p>':''}
      <div class="panel"><div class="scroll">${list.length?`<table data-sort-default="0:desc"><thead><tr><th>Fecha</th><th>Proveedor / referencia</th><th>Recepción</th><th>Pago</th><th class="num">Total sin ISV</th><th class="num">Total con ISV</th><th class="num">Saldo</th></tr></thead><tbody>${list.map(c=>`<tr class="click" tabindex="0" data-a="cpAbrir" data-v="${esc(c.id)}"><td>${fdate(c.fecha)}</td><td>${empresa(c.proveedor)}<br><small>${esc(c.factura)}</small></td><td>${esc(estado(c))}</td><td>${pagoEstado(c)}</td><td class="num">${importesCompra(c).sinIsv==null?'—':L(importesCompra(c).sinIsv)}</td><td class="num">${L(importesCompra(c).conIsv)}</td><td class="num">${c.estado==='anulada'?'—':saldoCompra(c)!==null?L(saldoCompra(c)):'Cargando…'}</td></tr>`).join('')}</tbody><tfoot><tr class="tfoot"><th scope="row" colspan="4">Total vigente · ${vigentes.length} compras</th><td class="num"><b>${L(sumar(vigentes,c=>importesCompra(c).sinIsv))}</b></td><td class="num"><b>${L(sumar(vigentes,c=>importesCompra(c).conIsv))}</b></td><td class="num"><b>${saldosListos?L(sumar(vigentes,c=>saldoCompra(c))):'Cargando…'}</b></td></tr>${list.some(c=>c.estado==='anulada')?`<tr class="tfoot"><th scope="row" colspan="4">Total anuladas</th><td class="num">${L(sumar(list.filter(c=>c.estado==='anulada'),c=>importesCompra(c).sinIsv))}</td><td class="num">${L(sumar(list.filter(c=>c.estado==='anulada'),c=>importesCompra(c).conIsv))}</td><td></td></tr>`:''}</tfoot></table>`:'<p class="empty">No hay compras con estos filtros.</p>'}</div>${list.some(c=>importesCompra(c).sinIsv==null)?'<p class="note">Hay compras sin desglose de ISV guardado; aparecen como — y no se suman en la columna sin ISV.</p>':''}</div>`;
  }
  function formulario() {
    S.f.cp_tipoPago??='credito';S.f.cp_dias??=30;S.f.cp_vence=vencimiento();
    const ps=S.prod.filter(p=>p.activo!==false);
    const elegida=S.prod.find(p=>p.id===S.f.cp_prod)||{},vieja=S.compraLineaEdit!=null?cart()[S.compraLineaEdit]:null;
    const p=vieja?.prod===elegida.id?{...elegida,...vieja}:elegida,modo=S.f.cp_modo||modoBase(p),f=factor(p,modo),un=unidad(p,modo);
    ultimaUnidad={prod:p.id,modo,factor:f,costo:S.f.cp_costo??costoReferencia(p,modo)};
    return `<section class="panel"><h2>${S.compraEdit?'Modificar compra':'Nueva compra'}</h2>
      <div class="row">${input('cp_prov','Proveedor','text',null,'list="cp_proveedores" autocomplete="off"')}${input('cp_rtn','RTN del proveedor (opcional)')}</div>
      <datalist id="cp_proveedores">${[...new Set([...(S.proveedores||[]).map(p=>p.nombre),...(S.cxp||[]).map(p=>p.proveedor)])].filter(Boolean).map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
      <div class="row">${input('cp_fact','Factura o referencia del proveedor','text',null,'list="cp_referencias" autocomplete="off"')}${input('cp_fecha','Fecha de compra','date',S.f.cp_fecha||today())}</div>
      <datalist id="cp_referencias">${ultimasReferenciasProveedor(compras(),S.f.cp_prov).map(f=>`<option value="${esc(f)}">`).join('')}</datalist>
      <div class="row"><fieldset class="field"><legend>Tipo de pago</legend><div style="display:flex;gap:24px;align-items:center;min-height:44px">${['contado','credito'].map(t=>`<label style="display:flex;gap:8px;align-items:center"><input type="radio" name="cp_tipoPago" data-k="cp_tipoPago" value="${t}" ${S.f.cp_tipoPago===t?'checked':''} style="width:18px;min-height:18px">${t==='contado'?'Contado':'Crédito'}</label>`).join('')}</div></fieldset>
      ${input('cp_dias','Días','number',S.f.cp_dias,'min="0" max="3650" step="1"'+(esCredito()?'':' disabled'))}</div>
      <p class="note" id="cp_vence_calculado">${esCredito()?(vencimiento()?'Vence: '+fdate(vencimiento())+' · Días calendario desde la fecha de compra.':'Indique una fecha de compra y un plazo válido.'):'Compra de contado: pagada completa, sin cuenta por pagar.'}</p>
      <div class="field"><label for="cp_venta">Venta relacionada (opcional)</label><select id="cp_venta" data-k="cp_venta"><option value="">Para inventario, sin venta asociada</option>${(S.cot||[]).filter(c=>!c.eliminada&&!['anulada','perdida'].includes(c.estado)).slice(0,150).map(c=>`<option value="${esc(c.id)}" ${S.f.cp_venta===c.id?'selected':''}>${esc(c.numero)} · ${empresa(c.cliente?.nombre||'')}</option>`).join('')}</select></div>
      <h3>Productos</h3><p class="note">Ingrese lo comprado al proveedor, aunque venga a granel. El sistema convierte la cantidad a sus cajas de venta. El costo no cambia el precio de venta.</p>
      <div class="field"><label for="cp_prod">Producto</label><select id="cp_prod" data-k="cp_prod"><option value="">Seleccione</option>${ps.map(p=>`<option value="${esc(p.id)}" ${S.f.cp_prod===p.id?'selected':''}>${esc(p.codigo||p.id)} · ${esc(p.nombre)} · ${esc(p.presentacion||p.unidad||'Unidad')}</option>`).join('')}</select></div>
      ${Number(p.unidades)>1?`<div class="field"><label for="cp_modo">Comprar por</label><select id="cp_modo" data-k="cp_modo"><option value="unidad" ${modo==='unidad'?'selected':''}>${esc(p.unidad||'Unidad')} · a granel</option><option value="presentacion" ${modo==='presentacion'?'selected':''}>${esc(p.presentacion||'Presentación completa')}</option></select></div>`:''}
      <div class="row">${input('cp_cant','Cantidad · '+esc(un),'number',null,'min="0.001" step="0.001"')}${input('cp_costo','Costo por '+esc(un)+' sin ISV (L)','number',ultimaUnidad.costo,'min="0.000001" step="0.000001"')}${input('cp_tasa','ISV (%)','number',S.f.cp_tasa??15,'min="0" max="100" step="0.01"')}</div>
      ${p.id&&S.compraLineaEdit==null?`<p class="note">Referencia: ${ultimaCompra(p.id)?'última compra del '+fdate(ultimaCompra(p.id).c.fecha):'costo guardado en Productos'}. Puede editar el costo para esta compra.</p>`:''}
      ${S.compraEdit?input('cp_line_rec','Cantidad recibida · '+esc(un),'number',S.f.cp_line_rec??0,'min="0" step="0.001"'):''}
      <button class="btn" data-a="cpAgregar">${S.compraLineaEdit!=null?'Guardar producto':'Agregar producto'}</button>
      ${cart().length?`<div class="scroll"><table><thead><tr><th>Producto / presentación</th><th class="num">Cantidad</th>${S.compraEdit?'<th class="num">Recibido</th>':''}<th class="num">Costo sin ISV</th><th class="num">Con ISV</th><th></th></tr></thead><tbody>${cart().map((i,n)=>`<tr><td>${esc(i.nombre)}<br><small>Venta: ${esc(i.presentacion)} · ${i.unidades} ${esc(i.unidad)}</small></td><td class="num">${cantidadVista(i)} ${esc(unidad(i))}</td>${S.compraEdit?`<td class="num">${cantidadVista(i,i.recibida||0)}</td>`:''}<td class="num">${L(i.costo/factor(i))}</td><td class="num">${L(r2(i.cantidad*i.costo)+r2(r2(i.cantidad*i.costo)*i.tasa/100))}</td><td><button class="btn sm" data-a="cpEditarLinea" data-v="${n}">Editar</button> <button class="btn sm" data-a="cpQuitar" data-v="${n}">Quitar</button></td></tr>`).join('')}</tbody><tfoot><tr class="tfoot"><th scope="row">Totales</th><td class="num">${cantidades(cart(),i=>cantidadVista(i))}</td>${S.compraEdit?`<td class="num">${cantidades(cart(),i=>cantidadVista(i,i.recibida||0))}</td>`:''}<td></td><td class="num"><b>${L(sumar(cart(),i=>r2(i.cantidad*i.costo)+r2(r2(i.cantidad*i.costo)*i.tasa/100)))}</b></td><td></td></tr></tfoot></table></div>`:''}
      <div class="row">${input('cp_cargos','Otros cargos: total con ISV (L)','number',S.f.cp_cargos??0,'min="0" step="0.01"')}${S.compraEdit||!esCredito()?'':input('cp_abono','Pago inicial (L)','number',S.f.cp_abono??0,'min="0" step="0.01"')}</div>
      ${!esCredito()||!S.compraEdit&&Number(S.f.cp_abono)>0?`<div class="row"><div class="field"><label for="cp_metodo">Medio de pago</label><select id="cp_metodo" data-k="cp_metodo">${['Transferencia','Efectivo','Depósito','Cheque'].map(m=>`<option ${S.f.cp_metodo===m?'selected':''}>${m}</option>`).join('')}</select></div>${input('cp_ref','Referencia del pago (opcional)')}</div>`:''}
      <p><b>Total de compra: ${L(total())}</b> ${!esCredito()?'<span class="note">Pagada completa · sin cuenta por pagar.</span>':S.compraEdit?`<span class="note">Pagos registrados: ${L(S.compraEdit.pagado)} · Saldo resultante: ${L(r2(total()-S.compraEdit.pagado))}. Los pagos se conservan.</span>`:''}</p>
      ${input('cp_nota','Nota (opcional)')}
      ${S.compraEdit?'<p class="note">Revise lo comprado y lo recibido en cada producto. Se corregirán las entradas existentes y se conservarán los pagos.</p>':chk('cp_recibida','Ya recibí toda la mercadería (registrar entrada de inventario)')}
      ${retirados().map(i=>input('cp_rest_'+i.prod,'Costo correcto actual sin ISV de '+esc(i.nombre)+' (producto retirado)','number',null,'min="0.0001" step="0.0001"')).join('')}
      <p class="note">Al recibir la mercadería se actualiza automáticamente el último costo de compra en Productos; el precio de venta se conserva. Otros cargos no se reparten en ese costo. Las facturas sin costo guardado aún usan el costo de referencia actual.</p>
      ${avisoError()}<div class="actions"><button class="btn pri" data-a="cpGuardar" ${S.busy?'disabled':''}>${S.compraEdit?'Guardar cambios':'Guardar compra'}</button><button class="btn" data-a="cpCancelar" ${S.busy?'disabled':''}>Cancelar</button></div></section>`;
  }
  function modal() {
    const c=compras().find(x=>x.id===S.m.id);if(!c)return '<p>Cargando compra…</p>';
    const x=cuenta(c),recibir=S.m.mode==='recibir';
    return `<h1>${empresa(c.proveedor)}</h1><p>${esc(c.factura)} · ${fdate(c.fecha)} · ${esc(estado(c))}</p>${avisoError()}${c.cotizacionId?`<button class="btn" data-a="cpVenta" data-v="${esc(c.cotizacionId)}">Ver venta ${esc(c.cotizacionNumero||'')}</button>`:''}
      <div class="scroll"><table><thead><tr><th>Producto / presentación</th><th class="num">Comprado</th><th class="num">Recibido</th>${recibir?'<th>Recibir ahora</th>':''}</tr></thead><tbody>${c.items.map((i,n)=>`<tr><td>${esc(i.nombre)}<br><small>Venta: ${esc(i.presentacion)} · costo por ${esc(unidad(i))} sin ISV ${L(i.costo/factor(i))}</small></td><td class="num">${cantidadVista(i)} ${esc(unidad(i))}</td><td class="num">${cantidadVista(i,i.recibida||0)}</td>${recibir?`<td><input aria-label="Recibir ${esc(i.nombre)}" data-k="cp_rec_${n}" type="number" min="0" max="${cantidadVista(i,r6(i.cantidad-(i.recibida||0)))}" step="0.001" value="${esc(S.f['cp_rec_'+n]??0)}"></td>`:''}</tr>`).join('')}</tbody><tfoot><tr class="tfoot"><th scope="row">Totales</th><td class="num">${cantidades(c.items,i=>cantidadVista(i))}</td><td class="num">${cantidades(c.items,i=>cantidadVista(i,i.recibida||0))}</td>${recibir?'<td></td>':''}</tr></tfoot></table></div>
      <dl class="kv"><dt>Subtotal sin ISV</dt><dd>${L(c.base)}</dd><dt>ISV</dt><dd>${L(c.isv)}</dd><dt>Otros cargos</dt><dd>${L(c.cargos)}</dd><dt>Total</dt><dd>${L(c.total)}</dd><dt>Tipo de pago</dt><dd>${contado(c)?'Contado':'Crédito'}</dd><dt>Saldo</dt><dd>${saldoCompra(c)!==null?L(saldoCompra(c)):'Cargando…'}</dd>${contado(c)?'':`<dt>Vence</dt><dd>${fdate(c.vence)}</dd>`}</dl>
      ${c.nota?`<p>${esc(c.nota)}</p>`:''}
      ${recibir?`<p class="note">Indique solo lo que recibió físicamente. El resto queda pendiente.</p><div class="actions"><button class="btn" data-a="cpRecTodo">Completar lo pendiente</button><button class="btn pri" data-a="cpRecGuardar" ${S.busy?'disabled':''}>Confirmar recepción</button><button class="btn" data-a="cpVolver">Volver</button></div>`:`<div class="actions">${c.estado!=='anulada'?'<button class="btn" data-a="cpModificar">Modificar compra</button>':''}${!['recibida','anulada'].includes(c.estado)?'<button class="btn pri" data-a="cpRecibir">Recibir mercadería</button>':''}${!contado(c)&&x&&!x.anulada?`<button class="btn" data-a="cpCuenta" data-v="${esc(x.id)}">Ver cuenta / registrar pago</button>`:''}<button class="btn" data-a="cpInvTab">Ver inventario</button>${S.admin&&c.estado==='pendiente'&&x&&!(x.pagos||[]).length?'<button class="btn danger" data-a="cpAnular">Anular compra</button>':''}</div>`}`;
  }
  async function enviar(payload,exito) {
    if(S.busy)return false;S.busy=true;S.compraError=null;draw();
    try {await call(payload);exito();return true;}catch(e){
      if(/failed-precondition|invalid-argument/.test(e.code||'')){S.compraIntento=null;if(S.m){delete S.m.intento;delete S.m.intentoPago;}}
      if(/failed-precondition|invalid-argument/.test(e.code||'')){
        S.compraError=String(e.message||'Revise los datos de la compra.').replace(/^FirebaseError:\s*/,'').slice(0,500);toast(S.compraError);
      }else {S.compraError=/unavailable/.test(e.code||'')?'No se confirmó la operación. Intente guardar de nuevo; se conservará la misma referencia para evitar duplicados.':'No se pudo guardar. Sus cambios siguen en el formulario.';fallo(e,'guardar la compra');}
      return false;
    }finally{S.busy=false;draw();}
  }
  const acciones={
    cpFechasTodas(){delete S.f.cq_desde;delete S.f.cq_hasta;draw();},
    cpTipoPago(tipo){if(!['contado','credito'].includes(tipo))return;S.f.cp_tipoPago=tipo;S.f.cp_dias??=30;actualizarPlazo();draw();},
    cpActualizarPlazo:actualizarPlazo,
    cpCompletarProveedor:completarProveedor,
    cpNueva(){if(S.compraEdit){if(!confirm('¿Descartar los cambios de esta compra?'))return;limpiarCompra();}const prod=S.m&&S.m.type==='inv'?S.m.id:null;S.tab='compras';S.m=null;if(!S.compraForm){S.compraForm=true;S.compraId=uid();S.compraCart=[];}if(prod)S.f.cp_prod=prod;draw();},
    cpCancelar(){if(cart().length&&!confirm('¿Descartar esta compra sin guardar?'))return;const id=S.compraEdit?.id;limpiarCompra();if(id)S.m={type:'compra',id};draw();},
    cpAgregar(){
      const p=S.prod.find(x=>x.id===S.f.cp_prod),viejo=S.compraLineaEdit!=null?cart()[S.compraLineaEdit]:null;
      const f=factor(viejo&&viejo.prod===p?.id?viejo:(p||{}),S.f.cp_modo||modoBase(p||{}));
      const cantidad=r6(Number(S.f.cp_cant)/f),costo=r6(Number(S.f.cp_costo??costoReferencia(viejo&&viejo.prod===p?.id?viejo:(p||{}),S.f.cp_modo||modoBase(p||{})))*f),tasa=Number(S.f.cp_tasa??15);
      if(Math.abs(cantidad*f-Number(S.f.cp_cant))>0.00001)return toast('Revise la cantidad; no se puede convertir exactamente a la unidad de inventario.');
      if(!p||!(cantidad>0)||!(costo>0)||!Number.isFinite(cantidad)||!Number.isFinite(costo)||!Number.isFinite(tasa)||tasa<0||tasa>100)return toast('Seleccione producto y revise cantidad, costo e ISV.');
      if(cart().some((i,n)=>i.prod===p.id&&n!==S.compraLineaEdit))return toast('Ese producto ya está agregado. Quite la línea para corregirla.');
      if(cart().length>=30&&S.compraLineaEdit==null)return toast('Máximo 30 productos por compra.');
      const vieja=S.compraLineaEdit!=null?cart()[S.compraLineaEdit]:null,recibida=S.compraEdit?r6(Number(S.f.cp_line_rec??(vieja?.prod===p.id?(vieja.recibida||0)*f:0))/f):0;
      if(S.compraEdit&&(!Number.isFinite(recibida)||recibida<0||recibida>cantidad))return toast('La cantidad recibida debe estar entre cero y la cantidad comprada.');
      const linea={...(vieja||{}),prod:p.id,nombre:p.nombre,presentacion:vieja?.prod===p.id?vieja.presentacion:p.presentacion||p.unidad||'Unidad',unidades:vieja?.prod===p.id?vieja.unidades:Number(p.unidades)||1,unidad:p.unidad||'unidades',cantidad,costo,tasa,recibida};
      if(S.compraLineaEdit!=null)cart()[S.compraLineaEdit]=linea;else cart().push(linea);limpiarLinea();draw();
    },
    cpEditarLinea(n){const i=cart()[Number(n)];if(!i)return;S.compraLineaEdit=Number(n);Object.assign(S.f,{cp_prod:i.prod,cp_modo:modoBase(i),cp_cant:cantidadVista(i),cp_costo:i.costo/factor(i),cp_tasa:i.tasa,cp_line_rec:cantidadVista(i,i.recibida||0)});draw();},
    cpCambioUnidad(){const p=S.prod.find(p=>p.id===S.f.cp_prod)||{},i=cart()[S.compraLineaEdit],base=i?.prod===p.id?i:p;
      const anterior=ultimaUnidad?.prod===p.id?ultimaUnidad:{factor:factor(base),costo:costoReferencia(base,modoBase(base))},costo=S.f.cp_costo??anterior.costo;
      delete S.f.cp_cant;if(costo!=null)S.f.cp_costo=costo===''?'':r6(Number(costo)*anterior.factor/factor(base,S.f.cp_modo));else delete S.f.cp_costo;
      S.f.cp_line_rec=i?r6((i.recibida||0)*factor(i,S.f.cp_modo)):0;draw();},
    cpCambioProducto(){ultimaUnidad=null;delete S.f.cp_modo;['cp_cant','cp_costo'].forEach(k=>delete S.f[k]);S.f.cp_line_rec=0;draw();},
    cpQuitar(n){cart().splice(Number(n),1);limpiarLinea();draw();},
    cpContado(){acciones.cpTipoPago('contado');},
    cpGuardar(){
      if(S.compraLineaEdit!=null)return toast('Guarde primero el producto que está editando.');
      if(!String(S.f.cp_prov||'').trim()||!String(S.f.cp_fact||'').trim()||!cart().length)return toast('Complete proveedor, referencia y productos.');
      const vence=vencimiento();if(!vence||vence<(S.f.cp_fecha||today()))return toast('Revise la fecha de compra y los días de crédito: deben ser un entero de 0 a 3650.');
      // Un reintento conserva la misma operación: no duplica compra, pago ni inventario si se perdió la respuesta.
      const payload=S.compraIntento||(S.compraIntento={accion:S.compraEdit?'modificar':'registrar',id:S.compraId,...(S.compraEdit?{version:S.compraEdit.version,operacion:uid(),costosRestaurar:Object.fromEntries(retirados().map(i=>[i.prod,Number(S.f['cp_rest_'+i.prod])||0]))}:{}),proveedor:S.f.cp_prov,rtn:S.f.cp_rtn||'',factura:S.f.cp_fact,fecha:S.f.cp_fecha||today(),vence,tipoPago:esCredito()?'credito':'contado',diasCredito:esCredito()?Number(S.f.cp_dias??30):0,cotizacionId:S.f.cp_venta||'',items:cart().map(({prod,cantidad,costo,tasa,origen,recibida})=>({prod,cantidad,costo,tasa,...(S.compraEdit?{origen:origen??null,recibida:recibida||0}:{})})),cargos:Number(S.f.cp_cargos||0),abono:esCredito()?Number(S.f.cp_abono||0):total(),metodo:S.f.cp_metodo||'Transferencia',ref:S.f.cp_ref||'',nota:S.f.cp_nota||'',recibido:!!S.f.cp_recibida,actualizarCosto:true});
      return enviar(payload,()=>{limpiarCompra();S.m={type:'compra',id:payload.id};toast(payload.accion==='modificar'?'Compra modificada; inventario y saldo actualizados.':payload.tipoPago==='contado'?'Compra de contado guardada; pagada sin cuenta por pagar.':'Compra a crédito guardada y vinculada con Por pagar.');});
    },
    cpModificar(){const c=compras().find(x=>x.id===S.m?.id);if(!c||c.estado==='anulada'||S.busy)return;if(S.compraForm&&cart().length&&!confirm('¿Descartar el formulario actual?'))return;limpiarCompra();const x=cuenta(c);S.compraEdit={id:c.id,version:c.actualizado||c.creado,items:c.items.map(i=>({...i})),costosAnteriores:c.costosAnteriores||{},pagado:(contado(c)?(c.pagos||[]):x?.pagos||[]).reduce((n,p)=>n+Number(p.monto||0),0)};S.compraId=c.id;S.compraForm=true;S.compraCart=c.items.map((i,origen)=>({...i,origen}));Object.assign(S.f,{cp_prov:c.proveedor,cp_rtn:c.rtn||'',cp_fact:c.factura,cp_fecha:c.fecha,cp_vence:c.vence,cp_tipoPago:c.tipoPago||'credito',cp_dias:contado(c)?30:c.diasCredito??(Math.max(0,Math.round((Date.parse(c.vence)-Date.parse(c.fecha))/864e5))||0),cp_venta:c.cotizacionId||'',cp_cargos:c.cargos||0,cp_nota:c.nota||'',cp_metodo:(c.pagos||[]).find(p=>p.id==='contado-auto')?.metodo||'Transferencia',cp_ref:(c.pagos||[]).find(p=>p.id==='contado-auto')?.ref||''});S.tab='compras';S.m=null;draw();},
    cpAbrir(id){S.m={type:'compra',id};draw();},
    cpVenta(id){S.m={type:'cot',id,mode:'ver'};draw();},
    cpRecibir(){S.m.mode='recibir';S.m.operacion=uid();S.m.intento=null;Object.keys(S.f).filter(k=>k.startsWith('cp_rec_')).forEach(k=>delete S.f[k]);draw();},
    cpRecTodo(){const c=compras().find(x=>x.id===S.m.id);c.items.forEach((i,n)=>S.f['cp_rec_'+n]=cantidadVista(i,r6(i.cantidad-(i.recibida||0))));draw();},
    cpRecGuardar(){const c=compras().find(x=>x.id===S.m.id);const p=S.m.intento||(S.m.intento={accion:'recibir',id:c.id,operacion:S.m.operacion,cantidades:c.items.map((i,n)=>r6(Number(S.f['cp_rec_'+n]||0)/factor(i)))});return enviar(p,()=>{S.m={type:'compra',id:c.id};toast('Recepción registrada en Inventario.');});},
    cpVolver(){S.m.mode='ver';S.m.intento=null;draw();},
    cpCuenta(id){S.m={type:'cxp',id,mode:'ver'};clearForm();draw();},
    cpPagarTab(){S.tab='pagar';S.m=null;draw();},
    cpInvTab(){S.tab='inventario';S.m=null;draw();},
    cpAnular(){if(!confirm('¿Anular esta compra y su cuenta? Se conservará el registro.'))return;const id=S.m.id;return enviar({accion:'anular',id},()=>{S.m=null;toast('Compra anulada.');});}
  };
  async function pagarVinculada(x) {
    const p=leerPago(x);if(!p)return;
    const payload=S.m.intentoPago||(S.m.intentoPago={accion:'pagar',id:x.compraId,operacion:uid(),...p});
    return enviar(payload,()=>{S.m={type:'cxp',id:x.id,mode:'ver'};clearForm();toast('Pago registrado en la compra y Por pagar.');});
  }
  if(typeof document!=='undefined'){
    document.addEventListener('change',e=>{
      const k=e.target.dataset?.k;
      if(k==='cp_tipoPago'&&e.target.checked)acciones.cpTipoPago(e.target.value);
      if(k==='cp_fecha'){S.f.cp_fecha=e.target.value;actualizarPlazo();}
    });
    document.addEventListener('input',e=>{if(e.target.dataset?.k==='cp_dias'){S.f.cp_dias=e.target.value;actualizarPlazo();}});
  }
  return {vista,modal,acciones,pagarVinculada};
}