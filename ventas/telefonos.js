// Formato legible hondureño; conservar otros prefijos y texto libre.
export function telefonoHonduras(valor){
 const s=String(valor??'').trim();
 if(!s||!/^\+?[0-9().\s-]+$/.test(s))return s;
 const n=s.replace(/\D/g,'');
 const local=!s.startsWith('+')&&n.length===8?n:n.length===11&&n.startsWith('504')?n.slice(3):!s.startsWith('+')&&n.length===13&&n.startsWith('00504')?n.slice(5):'';
 if(local)return '+504 '+local.slice(0,4)+'-'+local.slice(4);
 return s;
}

// Copia de presentación: conserva IDs, importes y referencias originales.
export function telefonosFicha(ficha){
 if(!ficha||typeof ficha!=='object')return ficha;
 const r={...ficha};
 for(const k of ['tel','telefono','phone','pbx'])if(typeof r[k]==='string')r[k]=telefonoHonduras(r[k]);
 if(typeof r.whatsapp==='string')r.whatsapp=telefonoHonduras(r.whatsapp);
 else if(r.whatsapp&&typeof r.whatsapp.valor==='string')r.whatsapp={...r.whatsapp,valor:telefonoHonduras(r.whatsapp.valor)};
 for(const k of ['cliente','vendedorInfo','proveedor','emp'])if(r[k]&&typeof r[k]==='object')r[k]=telefonosFicha(r[k]);
 if(Array.isArray(r.contactos))r.contactos=r.contactos.map(telefonosFicha);
 return r;
}
