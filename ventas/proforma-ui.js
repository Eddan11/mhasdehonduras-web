// La firma se guarda en la cotización privada; no se publica como recurso del sitio.
export async function leerFirmaProforma(file){
 if(!file||!['image/png','image/jpeg'].includes(file.type))throw Error('Seleccione una firma en PNG o JPG.');
 if(file.size>5*1024*1024)throw Error('La imagen no debe superar 5 MB.');
 const data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(Error('No se pudo leer la firma.'));r.readAsDataURL(file);});
 const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('La imagen de la firma no es válida.'));i.src=data;});
 if(!img.width||!img.height||img.width*img.height>24000000)throw Error('Use una imagen más pequeña de la firma.');
 const escala=Math.min(1,720/img.width,480/img.height),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(img.width*escala));c.height=Math.max(1,Math.round(img.height*escala));
 const ctx=c.getContext('2d');if(!ctx)throw Error('No se pudo preparar la firma.');
 ctx.drawImage(img,0,0,c.width,c.height);const png=c.toDataURL('image/png');
 if(png.length>600000)throw Error('La firma tiene demasiado detalle. Use un PNG más pequeño.');
 return png;
}
export function firmaProformaValida(value){return typeof value==='string'&&value.length<=600000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value);}
