import {type ReactNode} from 'react';
export const settingsGroups=[['account','Account and sync'],['training','Training'],['food','Food and privacy'],['coach','Coach and voice'],['data','Your data'],['advanced','Advanced']] as const;
export function SettingsGroup({id,title,open,onToggle,children}:{id:string;title:string;open:boolean;onToggle:(open:boolean)=>void;children:ReactNode}){
 return <details id={`settings-${id}`} className="settings-group" open={open} onToggle={e=>onToggle(e.currentTarget.open)}><summary>{title}</summary><div className="settings-group-content">{children}</div></details>;
}
