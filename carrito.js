(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MhasCarrito=api;})(typeof window!=='undefined'?window:this,function(){
 'use strict';
 var MAX=9999,KEY='mhas_carrito_v1';
 function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
 function cantidad(v){var n=Number(v);return Number.isSafeInteger(n)&&n>=1&&n<=MAX?n:null;}
 function limpiar(items){var map=new Map();(Array.isArray(items)?items:[]).slice(0,100).forEach(function(i){if(!i||typeof i.id!=='string'||!i.id||i.id.length>150)return;var n=cantidad(i.cantidad);if(n)map.set(i.id,{id:i.id,cantidad:n});});return Array.from(map.values());}
 function sumar(items,id,n){n=cantidad(n);if(!n)throw Error('Escriba una cantidad entera entre 1 y '+MAX+'.');var out=limpiar(items),i=out.find(function(x){return x.id===id;});if(i){if(!cantidad(i.cantidad+n))throw Error('La cantidad máxima por producto es '+MAX+'.');i.cantidad+=n;}else out.push({id:id,cantidad:n});return out;}
 function detalle(items,productos){var mapa=new Map(productos.map(function(p){return [p[0],p];}));return limpiar(items).filter(function(i){return mapa.has(i.id);}).map(function(i){var p=mapa.get(i.id);return {id:i.id,cantidad:i.cantidad,nombre:String(p[1]||''),presentacion:String(p[2]||''),tamano:String(p[8]||'')};});}
 function mensaje(items,productos,inicio,nota){var filas=detalle(items,productos);if(!filas.length)return '';var texto=(inicio||'Hola MHAS, vi su página web y quiero cotizar.')+'\n\nProductos de mi carrito:\n'+filas.map(function(i,n){return (n+1)+'. '+i.cantidad+' × '+i.nombre+(i.presentacion?'\n   Presentación: '+i.presentacion:'');}).join('\n\n');if(String(nota||'').trim())texto+='\n\nNota: '+String(nota).trim().slice(0,400);return texto;}
 function crear(ctx){
  var doc=ctx.document||document,storage=ctx.storage,items=[],listo=false,nota='',aviso='';
  try{items=limpiar(JSON.parse(storage.getItem(KEY)||'[]'));}catch(e){}
  function productos(){return ctx.productos();}
  function guardar(){try{storage.setItem(KEY,JSON.stringify(items));}catch(e){}}
  function anunciar(t){aviso=t;var el=doc.getElementById('carrito-status');if(el)el.textContent=t;}
  function base(){return new URL(ctx.urlBase());}
  function texto(){return mensaje(items,productos(),base().searchParams.get('text'),nota);}
  function enlace(){var link=doc.querySelector('[data-cart-send]');if(!link)return;var u=base(),t=texto(),filas=detalle(items,productos());u.searchParams.set('text',t);var largo=u.href.length>16000;link.href=largo?'#cotizar':u.href;link.setAttribute('aria-disabled',!listo||!filas.length||largo?'true':'false');link.tabIndex=listo&&filas.length&&!largo?0:-1;var alternativa=doc.getElementById('carrito-largo');if(alternativa)alternativa.hidden=!largo;var abrir=doc.querySelector('[data-cart-open]');if(abrir)abrir.href=ctx.urlBase();}
  function selectorCantidad(id,n,nombre,editar){return '<div class="cart-cantidad"><span>Cantidad</span><div class="cart-stepper" role="group" aria-label="Cantidad de '+esc(nombre)+'"><button type="button" data-cart-step="-1" aria-label="Disminuir cantidad de '+esc(nombre)+'">−</button><input type="number" min="1" max="'+MAX+'" step="1" value="'+n+'" inputmode="numeric" '+(editar?'data-cart-edit':'data-cart-qty')+'="'+esc(id)+'" aria-label="Cantidad '+(editar?'en carrito ':'')+'de '+esc(nombre)+'"><button type="button" data-cart-step="1" aria-label="Aumentar cantidad de '+esc(nombre)+'">+</button></div></div>';}
  function controles(p){return '<div class="qbtns cart-controls" data-cart-control>'+selectorCantidad(p[0],1,p[1],false)+'<button class="qbtn cart-add" type="button" data-cart-add="'+esc(p[0])+'">Agregar al carrito</button><small data-cart-added role="status"></small></div>';}
  function render(){
   var filas=detalle(items,productos()),count=filas.reduce(function(n,i){return n+i.cantidad;},0),el=doc.getElementById('carrito-lista');
   doc.querySelectorAll('[data-cart-count]').forEach(function(e){e.textContent=count;});
   var flotante=doc.getElementById('carrito-acceso');if(flotante)flotante.hidden=!count;
   if(!el)return;
   el.innerHTML=!listo?'<p>Cargando productos del carrito…</p>':!filas.length?'<p class="cart-empty">Su carrito está vacío. Elija productos y cantidades en el catálogo.</p><a class="btn btn-orange" href="#productos">Ver productos</a>':filas.map(function(i){return '<article class="cart-line"><div><h3>'+esc(i.nombre)+'</h3><p>'+esc(i.presentacion||'Presentación por confirmar')+'</p></div>'+selectorCantidad(i.id,i.cantidad,i.nombre,true)+'<button type="button" class="cart-remove" data-cart-remove="'+esc(i.id)+'" aria-label="Quitar '+esc(i.nombre)+' del carrito">Quitar</button></article>';}).join('');
   var actions=doc.getElementById('carrito-acciones');if(actions)actions.hidden=!listo||!filas.length;
   enlace();
   var status=doc.getElementById('carrito-status');if(status)status.textContent=aviso;
  }
  function actualizar(){listo=true;var ids=new Set(productos().map(function(p){return p[0];})),prev=items.length;items=items.filter(function(i){return ids.has(i.id);});guardar();if(prev!==items.length)aviso='Se quitaron productos que ya no están publicados en el catálogo. Consulte por WhatsApp si los necesita.';render();}
  doc.addEventListener('click',function(e){
   var step=e.target.closest('[data-cart-step]');if(step){e.preventDefault();var campo=step.closest('.cart-stepper').querySelector('input'),prev=cantidad(campo.value)||1,n=Math.max(1,Math.min(MAX,prev+Number(step.getAttribute('data-cart-step'))));campo.value=n;campo.setCustomValidity('');if(campo.hasAttribute('data-cart-edit')){var item=items.find(function(i){return i.id===campo.getAttribute('data-cart-edit');});if(item){item.cantidad=n;guardar();render();}}return;}
   var add=e.target.closest('[data-cart-add]');if(add){e.preventDefault();var id=add.getAttribute('data-cart-add'),control=add.closest('[data-cart-control]'),input=control.querySelector('[data-cart-qty]'),n=cantidad(input.value),p=productos().find(function(p){return p[0]===id;});if(!listo||!p){anunciar('Espere a que termine de cargar el catálogo.');return;}if(!n){input.setCustomValidity('Escriba una cantidad entera entre 1 y '+MAX+'.');input.reportValidity();return;}try{items=sumar(items,id,n);guardar();render();control.querySelector('[data-cart-added]').textContent='Agregado. En carrito: '+items.find(function(i){return i.id===id;}).cantidad+'.';anunciar('Producto agregado al carrito.');if(ctx.alAgregar)ctx.alAgregar(p,n);}catch(err){input.setCustomValidity(err.message);input.reportValidity();}return;}
   var remove=e.target.closest('[data-cart-remove]');if(remove){items=items.filter(function(i){return i.id!==remove.getAttribute('data-cart-remove');});guardar();aviso='Producto quitado del carrito.';render();return;}
   var vaciar=e.target.closest('[data-cart-clear]');if(vaciar){if(!items.length||!window.confirm('¿Vaciar el carrito?'))return;items=[];guardar();aviso='Carrito vacío.';render();return;}
   var enviar=e.target.closest('[data-cart-send]');if(enviar){if(enviar.getAttribute('aria-disabled')==='true'){e.preventDefault();anunciar('Revise su carrito antes de abrir WhatsApp.');return;}anunciar('WhatsApp se abrirá con el detalle. Pulse Enviar allí para compartirlo con MHAS.');if(ctx.alEnviar)ctx.alEnviar(detalle(items,productos()));return;}
   if(e.target.closest('[data-cart-copy]')){var navi=ctx.navigator||navigator;if(navi.clipboard)navi.clipboard.writeText(texto()).then(function(){anunciar('Detalle copiado. Péguelo en el chat de WhatsApp de MHAS.');},function(){anunciar('No se pudo copiar. Seleccione y copie el detalle del carrito.');});}
  });
  doc.addEventListener('input',function(e){if(e.target.matches('[data-cart-qty],[data-cart-edit]'))e.target.setCustomValidity('');if(e.target.id==='carrito-nota'){nota=e.target.value;enlace();}});
  doc.addEventListener('change',function(e){var input=e.target;if(!input.matches('[data-cart-edit]'))return;var i=items.find(function(i){return i.id===input.getAttribute('data-cart-edit');}),n=cantidad(input.value);if(!i)return;if(!n){input.value=i.cantidad;anunciar('Use cantidades enteras entre 1 y '+MAX+'.');return;}i.cantidad=n;guardar();render();});
  render();return {controles:controles,actualizar:actualizar,render:render};
 }
 return {cantidad:cantidad,limpiar:limpiar,sumar:sumar,detalle:detalle,mensaje:mensaje,crear:crear};
});

