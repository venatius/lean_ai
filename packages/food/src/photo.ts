/** Local only: redraw pixels, resize longest side to 768, encode fresh JPEG, hash encoded bytes. */
export async function preparePhoto(file:Blob):Promise<{blob:Blob;hash:string}> {
 if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size===0 || file.size>25*1024*1024)throw new Error('Choose a JPEG, PNG or WebP image under 25 MB');
 let image:ImageBitmap|HTMLImageElement;
 let release:()=>void;
 if(typeof createImageBitmap==='function') {
  const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});image=bitmap;release=()=>bitmap.close();
 } else {
  if(typeof document==='undefined')throw new Error('Photo preparation requires a browser image decoder');
  const url=URL.createObjectURL(file);const img=new Image();
  try { await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('Image decoding failed'));img.src=url;}); }
  catch(error){URL.revokeObjectURL(url);throw error;}
  image=img;release=()=>URL.revokeObjectURL(url);
 }
 try {
  const width='naturalWidth' in image ? image.naturalWidth:image.width;
  const height='naturalHeight' in image ? image.naturalHeight:image.height;
  if(width<=0 || height<=0 || width*height>80000000)throw new Error('Image dimensions are invalid or too large');
  const scale=Math.min(1,768/Math.max(width,height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  const context=canvas.getContext('2d');if(!context)throw new Error('Canvas unavailable');
  context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Image encoding failed')),'image/jpeg',.85));
  if(blob.type!=='image/jpeg')throw new Error('JPEG encoding unavailable');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');
  return {blob,hash};
 } finally {release();}
}
