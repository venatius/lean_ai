import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ACTIVITY_TYPES,ProfileSchema,type ActivityType,type Profile} from '@lean/shared';
import {activityInfo} from '@lean/workout';
import {Choices,Field,Notice,num,str} from './ui';
import {LimitsField} from './LimitsField';
import {now} from './model';
const steps=['You','Goal','Training'];
type Goal=Profile['goal']|'';
/** kg per week offered for each goal; other goals hold weight steady. */
export const paces:Partial<Record<Goal,[string,string][]>>={cut:[['0.25','Gentle · 0.25 kg a week'],['0.5','Steady · 0.5 kg'],['0.75','Fast · 0.75 kg']],bulk:[['0.1','Lean · 0.1 kg a week'],['0.25','Steady · 0.25 kg'],['0.4','Faster · 0.4 kg']]};
export const goalOptions:[Profile['goal'],string][]=[['bulk','Build muscle'],['cut','Lose fat'],['recomp','Leaner at the same weight'],['maintain','Stay where I am']];
export const activityOptions:[string,string][]=[['1.2','Mostly sitting'],['1.375','Lightly active, some walking'],['1.55','Moderately active, on my feet'],['1.725','Very active, physical work or daily sport'],['1.9','Extremely active']];
/** Keeps a saved value that is not one of the usual choices, so opening a form never changes it. */
export const withCurrent=(options:string[][],value:string,text:string)=>options.some(([id])=>id===value)?options:[[value,text],...options];
export type SaveProfile=(p:Profile,place?:'HOME'|'GYM',sports?:ActivityType[])=>Promise<void>;
export function ProfileWizard({onSave}:{onSave:SaveProfile}){
 const [step,setStep]=useState(0),[busy,setBusy]=useState(false),[goal,setGoal]=useState<Goal>(''),[error,setError]=useState('');
 const form=useRef<HTMLFormElement>(null),heading=useRef<HTMLHeadingElement>(null),lock=useRef(false);
 useEffect(()=>{if(step>0)heading.current?.focus()},[step]);
 function valid(index:number){
  const fields=form.current?.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>(`[data-profile-step="${index}"] input,[data-profile-step="${index}"] select,[data-profile-step="${index}"] textarea`);
  const invalid=Array.from(fields??[]).find(input=>!input.checkValidity());
  if(invalid){setStep(index);requestAnimationFrame(()=>{invalid.focus();invalid.reportValidity()});if(invalid instanceof HTMLInputElement&&invalid.type==='radio')setError('Choose one option in each group to continue.');return false}return true;
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;setError('');
  if(step<2){if(valid(step)){setStep(step+1);window.scrollTo({top:0,behavior:'instant'})}return}
  for(let i=0;i<3;i++)if(!valid(i))return;
  lock.current=true;setBusy(true);
  try{
   const f=new FormData(e.currentTarget),parsed=ProfileSchema.safeParse({id:'profile',name:str(f,'name'),age:num(f,'age'),sex:str(f,'sex'),heightCm:num(f,'height'),weightKg:num(f,'weight'),bodyFatPercent:str(f,'bodyFat')?num(f,'bodyFat'):undefined,activityFactor:num(f,'activity'),goal:str(f,'goal'),targetRateKgPerWeek:num(f,'rate'),daysPerWeek:num(f,'days'),sessionMinutes:num(f,'minutes'),limitations:str(f,'limitations'),createdAt:now()});
   if(!parsed.success)throw Error(`Please check your profile: ${parsed.error.issues[0]?.message??'some details are invalid.'}`);
   await onSave(parsed.data,str(f,'place')==='GYM'?'GYM':'HOME',f.getAll('sport') as ActivityType[]);
  }catch(e){setError(e instanceof Error?e.message:'Your profile could not save. Please try again.')}finally{lock.current=false;setBusy(false)}
 }
 return <form ref={form} className="profile-form profile-wizard" noValidate onSubmit={submit}>
  <ol className="profile-steps" aria-label="Profile setup progress">{steps.map((title,index)=><li key={title} aria-current={step===index?'step':undefined}><span>{index+1}</span>{title}</li>)}</ol><h3 ref={heading} tabIndex={-1}>{steps[step]}</h3><p className="fine-print">Step {step+1} of 3</p>
  <div data-profile-step="0" hidden={step!==0}><div className="form-grid">
   <Field label="What should Lean call you?"><input name="name" autoComplete="given-name" placeholder="Your name" required maxLength={60}/></Field>
   <Field label="Age"><input name="age" type="number" min="18" max="100" required/></Field>
   <Field label="Height · cm"><input name="height" type="number" min="100" max="230" step="0.1" required/></Field>
   <Field label="Weight · kg"><input name="weight" type="number" min="35" max="250" step="0.1" required/></Field>
   <Field label="Body fat · % (optional)"><input name="bodyFat" type="number" min="3" max="65" step="0.1"/></Field>
  </div><Choices name="sex" legend="Sex used for calorie estimates" hint="Used by the calorie equation; it does not define your identity." options={[['male','Male'],['female','Female']]}/></div>
  <div data-profile-step="1" hidden={step!==1}>
   <Choices name="goal" legend="What are you working toward?" value={goal} onChange={v=>setGoal(v as Goal)} options={goalOptions}/>
   {paces[goal]?<Choices key={goal} name="rate" legend={goal==='cut'?'How fast do you want to lose?':'How fast do you want to gain?'} defaultValue={paces[goal]![1][0]} hint={goal==='cut'?'Steady keeps more muscle and energy.':'Slower gains keep more of the new weight as muscle.'} options={paces[goal]!}/>:<input type="hidden" name="rate" value="0"/>}
   <Choices name="activity" legend="Your usual day, outside workouts" stacked options={activityOptions}/>
  </div>
  <div data-profile-step="2" hidden={step!==2}>
   <Choices name="place" legend="Where will you train first?" hint="Home starts with dumbbells to 12 kg, a bench and a pull-up bar. Change what you own in Settings." defaultValue="HOME" options={[['HOME','At home'],['GYM','At the gym']]}/>
   <Choices name="days" legend="Strength days each week" defaultValue="4" options={['1','2','3','4','5','6'].map(x=>[x,x])}/>
   <Choices name="minutes" legend="Time for one session" defaultValue="60" options={['30','45','60','75','90'].map(x=>[x,`${x} min`])}/>
   <fieldset className="readiness-choices"><legend>Sports you also do (optional)</legend><div className="readiness-chips">{ACTIVITY_TYPES.filter(x=>x!=='other').map(x=><label key={x}><input type="checkbox" name="sport" value={x}/><span>{activityInfo[x].label}</span></label>)}</div><small className="muted">Each starts at once a week, spaced around your strength days. Change it any time in Workout, then Week.</small></fieldset>
   <LimitsField/>
  </div>
  <p className="fine-print">Calorie targets and recovery are estimates. Your measurements stay in your local account until you choose to connect sync.</p>
  {error&&<Notice error>{error}</Notice>}<div className="form-actions">{step>0&&<button type="button" className="secondary" disabled={busy} onClick={()=>setStep(step-1)}>Back</button>}<button type="submit" className="primary" disabled={busy}>{busy?'Saving…':step<2?'Continue':'Create my plan'}</button></div>
 </form>;
}
