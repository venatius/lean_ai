import { useState } from 'react';
import { Check, CloudOff, LoaderCircle, AlertCircle, UserRound } from 'lucide-react';
import type { SyncStatus } from '@lean/shared';
import { Modal } from './ui';
export function SyncIndicator({status,openAccount}:{status:SyncStatus;openAccount:()=>void}){
 const [open,setOpen]=useState(false);
 const label=status.state==='synced'?'Synced':status.state==='syncing'?'Syncing':status.state==='offline'?'Offline':status.state==='error'?'Sync needs attention':status.state==='local'?'Saved locally':'Guest';
 const Icon=status.state==='synced'?Check:status.state==='syncing'?LoaderCircle:status.state==='offline'?CloudOff:status.state==='error'?AlertCircle:UserRound;
 return <><button className={`sync-badge sync-${status.state}`} onClick={()=>setOpen(true)} aria-label={`${label}. Open sync details`}><Icon size={16}/><span>{label}</span>{status.pending>0&&<span className="pending-dot" aria-label={`${status.pending} changes waiting`}/>}</button>{open&&<Modal title="Your data & sync" onClose={()=>setOpen(false)}><p>{status.state==='synced'?'Your saved revisions are backed up to this account.':status.state==='offline'?'You’re offline. Local records remain available on this device.':status.state==='syncing'?'Your saved changes are being synchronized.':status.state==='error'?'Sync needs attention. Your local records are still available.':'Your records are saved on this device. Sign in to back them up.'}</p><p>{status.pending>0?`${status.pending} ${status.pending===1?'change is':'changes are'} waiting to sync.`:'No changes are waiting to sync.'}</p><button className="primary" onClick={()=>{setOpen(false);openAccount()}}>Open account & sync</button></Modal>}</>;
}
