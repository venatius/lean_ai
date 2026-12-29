import { useEffect, useId, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { X, ArrowRight } from 'lucide-react';
export function Card({children,className=''}:{children:ReactNode;className?:string}){return <section className={`card ${className}`}>{children}</section>}
export function SectionTitle({title,aside}:{title:string;aside?:ReactNode}){return <div className="section-title"><h2>{title}</h2>{aside}</div>}
export function Empty({title,children}:{title:string;children:ReactNode}){return <div className="empty"><span className="empty-mark">↗</span><h3>{title}</h3><p>{children}</p></div>}
export function Field({label,children,hint}:{label:string;children:ReactNode;hint?:string}){return <label className="field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>}
/** Tap-to-choose radio group. Use it when there are only a few sensible answers. */
export function Choices({name,legend,options,hint,value,defaultValue,onChange,required=true,stacked=false}:{name:string;legend:string;options:readonly (readonly [string,string]|string[])[];hint?:string;value?:string;defaultValue?:string;onChange?:(value:string)=>void;required?:boolean;stacked?:boolean}){
 return <fieldset className="readiness-choices"><legend>{legend}</legend><div className={`readiness-chips ${stacked?'is-stacked':''}`}>{options.map(([id,text])=><label key={id}><input type="radio" name={name} value={id} required={required} {...(onChange?{checked:value===id,onChange:()=>onChange(id)}:{defaultChecked:defaultValue===id})}/><span>{text}</span></label>)}</div>{hint&&<small className="muted">{hint}</small>}</fieldset>;
}
export function Notice({children,error=false,tier}:{children:ReactNode;error?:boolean;tier?:'blocking'|'heads_up'|'detail'}){const kind=error?'blocking':tier??'heads_up';return <div className={`notice notice-${kind} ${error?'error':''}`} role={kind==='blocking'?'alert':kind==='heads_up'?'status':undefined}>{children}</div>}
/** Validation libraries report raw JSON; show the first problem as a sentence instead. */
function plainError(e:unknown){
 const issue=(e as {issues?:{message?:string;path?:PropertyKey[]}[]}|null)?.issues?.[0];
 if(issue)return `Check ${issue.path?.length?String(issue.path[0]).replace(/([A-Z])/g,' $1').toLowerCase():'the details'}: ${issue.message??'something is not valid'}.`;
 return e instanceof Error?e.message:'Could not save. Your changes have not been confirmed.';
}
export function AsyncForm({onSubmit,children,label='Save',className='',after}:{onSubmit:(data:FormData)=>Promise<void>;children:ReactNode;label?:string;className?:string;after?:ReactNode}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const lock=useRef(false);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await onSubmit(new FormData(e.currentTarget))}catch(e){setError(plainError(e))}finally{lock.current=false;setBusy(false)}}
 return <form onSubmit={submit} className={className}>{children}{error&&<Notice error>{error}</Notice>}<div className="form-actions"><button className="primary" disabled={busy}>{busy?'Saving…':label}<ArrowRight size={17}/></button>{after}</div></form>
}
export function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){const titleId=useId();const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close()},[]);return <dialog ref={ref} aria-labelledby={titleId} onCancel={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose()}}><div className="modal-head"><h2 id={titleId}>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X/></button></div>{children}</dialog>}
export function Ring({value,total,label,unit='g',large=false}:{value:number;total:number;label:string;unit?:string;large?:boolean}){const percent=total>0?Math.min(1,Math.max(0,value/total)):0;return <div className={`ring ${large?'large':''}`}><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle className="ring-fill" cx="60" cy="60" r="52" strokeDasharray={`${percent*326.73} 326.73`}/></svg><div><strong>{Math.round(value)}</strong><span>{unit}</span></div><p>{label}<small>{Math.round(total)} {unit} target</small></p></div>}
export const num=(f:FormData,key:string)=>{const raw=f.get(key);if(raw===null||String(raw).trim()==='')throw Error(`Enter ${key}.`);const n=Number(raw);if(!Number.isFinite(n))throw Error(`Enter a valid ${key}.`);return n;};
export const str=(f:FormData,key:string)=>String(f.get(key)??'').trim();
