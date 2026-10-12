import { isNative, nativeSpeech } from './native';
/** Native destinations are chosen by the user; cancelling never reports a save. */
export async function saveExport(content:string,format:'json'|'csv'):Promise<'saved'|'cancelled'|'prepared'>{
 const filename=`lean-export-${new Date().toISOString().slice(0,10)}.${format}`;
 if(isNative())return (await nativeSpeech.saveText({content,filename,format})).saved?'saved':'cancelled';
 const url=URL.createObjectURL(new Blob([content],{type:format==='json'?'application/json':'text/csv'}));
 try{const link=document.createElement('a');link.href=url;link.download=filename;link.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),10000);}
 return 'prepared';
}
