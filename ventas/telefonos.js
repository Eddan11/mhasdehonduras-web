// Solo completar números hondureños inequívocos; no convertir otros prefijos ni texto libre.
export function telefonoHonduras(valor){
 const s=String(valor??'').trim();
 if(!s||s.startsWith('+')||!/^[0-9().\s-]+$/.test(s))return s;
 const n=s.replace(/\D/g,'');
 if(n.length===8)return '+504'+n;
 if(n.length===11&&n.startsWith('504'))return '+'+n;
 if(n.length===13&&n.startsWith('00504'))return '+'+n.slice(2);
 return s;
}
