const normal=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
function numero(v){const s=String(v);return /^\d{1,3}(?:[.,]\d{3})+$/.test(s)?Number(s.replace(/[.,]/g,'')):Number(s.replace(',','.'));}
export function contenidoPresentacion(valor){
 const s=normal(valor);
 let m=s.match(/^(ROLLOS?|CAJAS?|FARDOS?|PAQUETES?|PAQS?|BOLSAS?|RESMAS?)\s+(?:DE\s+)?(\d+(?:[.,]\d+)*)(?:\s+(MILLAR(?:ES)?))?(?=\s|$|\()/);
 if(m)return {envase:m[1].replace(/S$/,''),cantidad:numero(m[2])*(m[3]?1000:1)};
 m=s.match(/^(\d+(?:[.,]\d+)*)\s+MILLAR(?:ES)?\b/);
 if(m)return {envase:'MILLAR',cantidad:numero(m[1])*1000};
 if(/^MILLAR\b/.test(s))return {envase:'MILLAR',cantidad:1000};
 m=s.match(/^(\d+(?:[.,]\d+)*)\s+(ETIQUETAS?|HOJAS?|UNIDADES|UNDS?)\b/);
 return m?{envase:'PRESENTACION',cantidad:numero(m[1])}:null;
}
export function validarPresentacion(p){
 const n=Number(p.unidades),unidad=normal(p.unidad),base=unidad.replace(/S$/,''),pack=contenidoPresentacion(p.presentacion);
 if(!Number.isSafeInteger(n)||n<1)return 'Escribe una cantidad entera de unidades por presentación.';
 if(!pack)return '';
 // Una caja de 100 pañuelos vendida por CAJA cuenta como una caja, no como 100 cajas.
 if(n===1&&base===pack.envase)return '';
 if(/^ETIQUETA\b/.test(normal(p.nombre))&&/^ROLLO\b/.test(pack.envase)&&n>1&&base==='ROLLO')
  return 'La unidad base de esta etiqueta debe ser etiqueta; el rollo corresponde a la presentación.';
 const cuentaContenido=/^(ETIQUETA|HOJA|ROLLO|UNIDAD|UND)$/.test(base)&&base!==pack.envase;
 if(cuentaContenido&&Number.isSafeInteger(pack.cantidad)&&n!==pack.cantidad)
  return `La presentación dice ${pack.cantidad} unidades, pero la cantidad por presentación es ${n}. Corrige ambos datos antes de guardar.`;
 return '';
}
