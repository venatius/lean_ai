import {type ReactNode} from 'react';
import {ChevronRight} from 'lucide-react';
/** A titled list of settings. Each row shows what is set now, so nothing has to be opened just to check it. */
export function SettingsGroup({id,title,children}:{id:string;title:string;children:ReactNode}){
 return <section id={`settings-${id}`} className="settings-group" aria-labelledby={`settings-${id}-title`}><h2 id={`settings-${id}-title`}>{title}</h2><div className="settings-list">{children}</div></section>;
}
export function SettingsRow({title,value,onOpen}:{title:string;value:string;onOpen:()=>void}){
 return <button type="button" className="settings-row" onClick={onOpen}><span>{title}<small>{value}</small></span><ChevronRight size={20} aria-hidden="true"/></button>;
}
/** On or off. Pass `onChange` to save straight away, or `name` to send it with a form. */
export function Switch({title,detail,name,checked,disabled,onChange}:{title:string;detail?:string;name?:string;checked:boolean;disabled?:boolean;onChange:(on:boolean)=>void}){
 return <label className="settings-row"><span>{title}{detail&&<small>{detail}</small>}</span><input type="checkbox" role="switch" name={name} checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)}/></label>;
}
