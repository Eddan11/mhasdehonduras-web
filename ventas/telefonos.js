// Formato legible hondureño; conservar otros prefijos y texto libre.
export function telefonoHonduras(valor){
 const s=String(valor??'').trim();
 if(!s||!/^\+?[0-9().\s-]+$/.test(s))return s;
 const n=s.replace(/\D/g,'');
 const local=!s.startsWith('+')&&n.length===8?n:n.length===11&&n.startsWith('504')?n.slice(3):!s.startsWith('+')&&n.length===13&&n.startsWith('00504')?n.slice(5):'';
 if(local)return '+504 '+local.slice(0,4)+'-'+local.slice(4);
 return s;
}
