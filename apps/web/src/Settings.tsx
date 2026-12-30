import { useEffect, useState } from 'react';
import { SettingsGroup, SettingsRow, Switch } from './SettingsGroup';
import { EQUIPMENT, EquipmentProfileSchema, SettingsSchema, type Conflict, type EquipmentProfile, type ProviderId, type Settings as SettingsValues } from '@lean/shared';
import { useApp } from './store';
import { AsyncForm, Choices, Field, Modal, Notice, num, str } from './ui';
import { ProfileForm } from './ProfileForm';
import { goalOptions, withCurrent } from './ProfileWizard';
import { dayKey, label, shortDate } from './model';
import { shiftDay } from './planTools';
import { BetaAccount } from './BetaAccount';
import { ModelChains } from './ModelChains';
import { saveExport } from './export';
const sheets={you:'Your profile',goal:'Goal and schedule',limits:'Injuries and limits',HOME:'Home equipment',GYM:'Gym equipment',rest:'Rest between sets',switch:'Moving to a gym',account:'Account and sync',export:'Download your data',conflicts:'Edits from two devices',ai:'AI services'} as const;
type Sheet=keyof typeof sheets;
const gear=(p:EquipmentProfile)=>`${p.equipment.length} ${p.equipment.length===1?'item':'items'}${p.equipment.includes('dumbbell')?` · dumbbells ${p.dumbbellMinKg} to ${p.dumbbellMaxKg} kg`:''}`;
export function Settings({initialView=''}:{initialView?:string}){
 const a=useApp(),s=a.snapshot,p=a.profile;
 const [sheet,setSheet]=useState<Sheet|null>(initialView in sheets?initialView as Sheet:null),[saving,setSaving]=useState(false);
 const [conflicts,setConflicts]=useState<Conflict[]>([]),[user,setUser]=useState<{id:string;email?:string}|null>(null),[merge,setMerge]=useState<{eligible:boolean;records:number;photos:number;products:number}|null>(null),[message,setMessage]=useState('');
 useEffect(()=>{let live=true;Promise.all([a.data.getConflicts(),a.data.getUser(),a.data.getGuestMergeStatus()]).then(([c,u,m])=>{if(live){setConflicts(c);setUser(u);setMerge(m)}}).catch(()=>setMessage('Account details could not load.'));return()=>{live=false}},[a.data,s]);
 async function run(fn:()=>Promise<void>){try{await fn();await a.refresh()}catch(e){setMessage(e instanceof Error?e.message:'Action could not complete.')}}
 const open=(next:Sheet)=>{setMessage('');setSheet(next)},close=()=>setSheet(null);
 async function change(next:Partial<SettingsValues>,done:string){await a.save('settings',SettingsSchema.parse({...s.settings,...next}));a.notify(done)}
 async function toggle(next:Partial<SettingsValues>,done:string){if(saving)return;setSaving(true);try{await change(next,done)}catch(e){setMessage(e instanceof Error?e.message:'That could not be saved. Try again.')}finally{setSaving(false)}}
 const equipment=(id:'HOME'|'GYM')=>s.equipment.find(x=>x.id===id)??a.workout.defaultEquipment.find(x=>x.id===id)!;
 return <>
 <div className="page-intro compact-intro"><div><h1>Settings</h1></div></div>{message&&!sheet&&<Notice>{message}</Notice>}
 <div className="settings-sections">
  <SettingsGroup id="training" title="Training">
   <SettingsRow title={sheets.you} value={`${p.heightCm} cm · ${p.weightKg} kg · age ${p.age}`} onOpen={()=>open('you')}/>
   <SettingsRow title={sheets.goal} value={`${goalOptions.find(([id])=>id===p.goal)?.[1]} · ${p.daysPerWeek} ${p.daysPerWeek===1?'day':'days'} · ${p.sessionMinutes} min`} onOpen={()=>open('goal')}/>
   <SettingsRow title={sheets.limits} value={p.limitations?.trim()||'None added'} onOpen={()=>open('limits')}/>
   <SettingsRow title={sheets.HOME} value={gear(equipment('HOME'))} onOpen={()=>open('HOME')}/>
   <SettingsRow title={sheets.GYM} value={gear(equipment('GYM'))} onOpen={()=>open('GYM')}/>
   <SettingsRow title={sheets.rest} value={`${s.settings.restSeconds} seconds`} onOpen={()=>open('rest')}/>
   <SettingsRow title={sheets.switch} value={s.settings.autoSwitchEnabled?`Planned for ${shortDate(s.settings.autoSwitchDate)}`:'No date set'} onOpen={()=>open('switch')}/>
  </SettingsGroup>
  <SettingsGroup id="coach" title="Coach and privacy">
   <Switch title="Voice controls" detail="Depends on your phone and browser. You can always type." checked={s.settings.voiceEnabled} disabled={saving} onChange={on=>void toggle({voiceEnabled:on},on?'Voice is on.':'Voice is off.')}/>
   <Switch title="Keep meal photos private" detail={s.settings.neverSendPhotos?'Photos are never sent to AI. You enter the food yourself.':'You crop and confirm each photo before free AI services read it.'} checked={s.settings.neverSendPhotos} disabled={saving} onChange={on=>void toggle({neverSendPhotos:on},on?'Meal photos stay private.':'You can scan meals again.')}/>
   <SettingsRow title={sheets.ai} value="Free services only, best order chosen" onOpen={()=>open('ai')}/>
  </SettingsGroup>
  <SettingsGroup id="data" title="Account and data">
   <SettingsRow title={sheets.account} value={user?user.email??'Signed in':'Not signed in · saved on this device'} onOpen={()=>open('account')}/>
   <SettingsRow title={sheets.export} value="Everything you logged, as a file" onOpen={()=>open('export')}/>
   <SettingsRow title={sheets.conflicts} value={conflicts.length?`${conflicts.length} to look at`:'None'} onOpen={()=>open('conflicts')}/>
  </SettingsGroup>
 </div>
 {sheet&&<Modal title={sheets[sheet]} onClose={close}>{message&&<Notice>{message}</Notice>}
  {(sheet==='you'||sheet==='goal'||sheet==='limits')&&<ProfileForm profile={p} section={sheet} onSave={async next=>{await a.save('profile',next);if(sheet!=='limits')await a.save('settings',{...s.settings,calorieAdjustmentKcal:0,calorieAdjustmentWeek:undefined});a.notify('Saved. In Workout, tap Rebuild this session to use it.');close()}}/>}
  {(sheet==='HOME'||sheet==='GYM')&&<EquipmentEditor profile={equipment(sheet)} onDone={close}/>}
  {sheet==='rest'&&<AsyncForm label="Save rest time" onSubmit={async f=>{const rest=num(f,'rest'),shift=rest-s.settings.restSeconds;if(a.plan&&shift)await a.save('plan',{...a.plan,exercises:a.plan.exercises.map(x=>({...x,restSeconds:Math.min(3600,Math.max(10,x.restSeconds+shift))}))});await change({restSeconds:rest},'Rest time saved and used in your current session.');close()}}><Choices name="rest" legend="Usual rest between sets" hint="Big lifts may ask for more. You can always skip or add time." defaultValue={String(s.settings.restSeconds)} options={withCurrent(['45','60','90','120','180'].map(x=>[x,`${x} s`]),String(s.settings.restSeconds),`${s.settings.restSeconds} s`)}/></AsyncForm>}
  {sheet==='switch'&&<GymSwitch settings={s.settings} onSave={async(next,done)=>{await change(next,done);close()}}/>}
  {sheet==='account'&&<><p>{user?`Signed in${user.email?` as ${user.email}`:''}.`:'You are using Lean without an account. Everything is saved on this device only.'}</p><p className="muted">{user?a.status.pending?`${a.status.message} · ${a.status.pending} ${a.status.pending===1?'change':'changes'} waiting to sync`:a.status.message:'Sign in to back up and use Lean on more than one device.'}</p><BetaAccount data={a.data} notify={setMessage}/><AsyncForm label="Email me a sign-in link" onSubmit={async f=>{await a.data.signIn(str(f,'email'));setMessage('Check your email and open the link on this device.')}}><Field label="Account email"><input type="email" name="email" autoComplete="email" required/></Field></AsyncForm><div className="button-row">{user&&<button onClick={()=>run(async()=>{await a.data.sync();setMessage('Sync finished. Check the status above.')})}>Sync now</button>}<button onClick={()=>run(async()=>{await a.data.useOfflineAccount();setMessage('Last verified local account selected for offline use.')})}>Use my account offline</button>{user&&<button onClick={()=>run(async()=>{await a.data.signOut();setMessage('Signed out. Account data is retained privately on this device.')})}>Sign out</button>}</div>{merge?.eligible&&<div className="notice"><h3>Move what you logged on this device into your account?</h3><p>{merge.records} records, {merge.photos} photos, {merge.products} products. This can be done once, and nothing is deleted.</p><button onClick={()=>run(async()=>{await a.data.mergeGuestData();setMessage('Your data is now in your account.')})}>Move it into my account</button></div>}</>}
  {sheet==='export'&&<><p className="muted">Download everything Lean holds about you, including history and photos. Keep the file somewhere private.</p><div className="button-row">{(['json','csv'] as const).map(format=><button key={format} onClick={()=>run(async()=>{const content=await a.data.exportData(format);if(await a.data.getAccountScope()!==a.scope)throw Error('Account changed. Reopen export in the selected account.');const result=await saveExport(content,format);setMessage(result==='cancelled'?'Export cancelled. Your data remains in Lean.':`${format.toUpperCase()} export ${result}.`)})}>Export {format.toUpperCase()}</button>)}</div></>}
  {sheet==='conflicts'&&<>{conflicts.length?conflicts.map((c,i)=><details key={`${c.entityId}-${i}`}><summary>{label(c.kind)} · concurrent changes</summary><p>All {c.recordIds.length} versions are kept. The app shows the latest one. Export JSON to see every version.</p><code>{c.entityId}</code><p className="fine-print">Version shown: {c.winnerId}</p></details>):<p className="muted">None. If two devices change the same thing, both versions show up here.</p>}</>}
  {sheet==='ai'&&<><AsyncForm label="Save AI settings" onSubmit={async f=>{const providerOrder={...s.settings.providerOrder};for(const task of ['food_vision','coach_text','voice_session'] as const){const list=str(f,task).split(',').map(x=>x.trim()).filter(Boolean) as ProviderId[];if(new Set(list).size!==list.length)throw Error('Each provider may appear only once in a chain.');providerOrder[task]=list}await a.save('settings',SettingsSchema.parse({...s.settings,neverSendPhotos:s.settings.neverSendPhotos,providerOrder,modelOrder:{food_vision:JSON.parse(str(f,'models-food_vision')||'[]'),coach_text:JSON.parse(str(f,'models-coach_text')||'[]'),voice_session:JSON.parse(str(f,'models-voice_session')||'[]'),stt:s.settings.modelOrder?.stt??[],tts:s.settings.modelOrder?.tts??[]}}));a.notify('AI settings saved.')}}><p className="muted">Lean already tries its free AI services in the best order. You do not need to change anything here.</p><details><summary>Change the order</summary>{(['food_vision','coach_text','voice_session'] as const).map(task=><Field key={task} label={`${{food_vision:'Meal photos',coach_text:'Coach',voice_session:'Voice'}[task]} · order`} hint="Comma-separated: gemini, gemini_lite, groq, openrouter, cloudflare. Only providers supporting the task can run."><input name={task} defaultValue={(s.settings.providerOrder[task]??[]).join(', ')}/></Field>)}<ModelChains settings={s.settings}/></details><Notice>Lean never uses paid AI. Free services have daily limits, so the coach can run out for a while.</Notice></AsyncForm><p className="fine-print">Cloud coaching shares a compact summary of your saved data with these services. Changes still wait for your approval.</p></>}
 </Modal>}
 </>;
}
function GymSwitch({settings,onSave}:{settings:SettingsValues;onSave:(next:Partial<SettingsValues>,done:string)=>Promise<void>}){
 // A date that has already passed would trigger the switch at once, so start a month ahead instead.
 const today=dayKey(),[on,setOn]=useState(settings.autoSwitchEnabled),start=settings.autoSwitchDate>today?settings.autoSwitchDate:shiftDay(today,30);
 return <AsyncForm label="Save" onSubmit={async f=>onSave(on?{autoSwitchEnabled:true,autoSwitchDate:str(f,'date')}:{autoSwitchEnabled:false},on?'Gym date saved.':'Gym date removed.')}>
  <Switch title="Offer a gym plan on a date" detail="You review the new plan first. Your history stays." checked={on} onChange={setOn}/>
  {on&&<Field label="Gym start date"><input type="date" name="date" min={today} defaultValue={start} required/></Field>}
 </AsyncForm>;
}
function EquipmentEditor({profile,onDone}:{profile:EquipmentProfile;onDone:()=>void}){
 const a=useApp(),[incline,setIncline]=useState(profile.benchInclines);
 return <AsyncForm label="Save equipment" onSubmit={async f=>{const p=EquipmentProfileSchema.parse({...profile,name:str(f,'name'),equipment:f.getAll('equipment'),dumbbellMinKg:num(f,'min'),dumbbellMaxKg:num(f,'max'),dumbbellStepKg:num(f,'step'),benchInclines:incline});if(p.dumbbellMinKg>p.dumbbellMaxKg)throw Error('The lightest dumbbell cannot be heavier than the heaviest.');if(p.id==='HOME'&&p.dumbbellMaxKg>12)throw Error('Home equipment supports at most 12 kg per dumbbell.');await a.save('equipment',p);a.notify('Equipment saved. In Workout, tap Rebuild this session to use it.');onDone()}}>
  <fieldset className="readiness-choices"><legend>What you can use</legend><div className="readiness-chips">{EQUIPMENT.map(e=><label key={e}><input type="checkbox" name="equipment" value={e} defaultChecked={profile.equipment.includes(e)}/><span>{label(e)}</span></label>)}</div></fieldset>
  <Switch title="Bench can incline" checked={incline} onChange={setIncline}/>
  <fieldset className="readiness-choices"><legend>Dumbbells, per hand</legend><div className="form-grid three"><Field label="Lightest · kg"><input type="number" inputMode="decimal" name="min" min="0" max="100" step="0.1" defaultValue={profile.dumbbellMinKg} required/></Field><Field label="Heaviest · kg"><input type="number" inputMode="decimal" name="max" min="0" max={profile.id==='HOME'?12:100} step="0.1" defaultValue={profile.dumbbellMaxKg} required/></Field><Field label="Steps of · kg"><input type="number" inputMode="decimal" name="step" min="0.1" max="10" step="0.1" defaultValue={profile.dumbbellStepKg} required/></Field></div></fieldset>
  <Field label="Name for this set-up"><input name="name" defaultValue={profile.name} required/></Field>
 </AsyncForm>;
}
