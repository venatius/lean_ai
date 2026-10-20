import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ProfileSchema,type Profile} from '@lean/shared';
import {Field,Notice,num,str} from './ui';
import {now} from './model';
const steps=['You','Goal','Training'];
export function ProfileWizard({onSave}:{onSave:(p:Profile)=>Promise<void>}){
 const [step,setStep]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const form=useRef<HTMLFormElement>(null),heading=useRef<HTMLHeadingElement>(null),lock=useRef(false);
 useEffect(()=>{if(step>0)heading.current?.focus()},[step]);
 function valid(index:number){
  const fields=form.current?.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>(`[data-profile-step="${index}"] input,[data-profile-step="${index}"] select,[data-profile-step="${index}"] textarea`);
  const invalid=Array.from(fields??[]).find(input=>!input.checkValidity());
  if(invalid){setStep(index);requestAnimationFrame(()=>{invalid.focus();invalid.reportValidity()});return false}return true;
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;setError('');
  if(step<2){if(valid(step))setStep(step+1);return}
  for(let i=0;i<3;i++)if(!valid(i))return;
  lock.current=true;setBusy(true);
  try{
   const f=new FormData(e.currentTarget),parsed=ProfileSchema.safeParse({id:'profile',name:str(f,'name'),age:num(f,'age'),sex:str(f,'sex'),heightCm:num(f,'height'),weightKg:num(f,'weight'),bodyFatPercent:str(f,'bodyFat')?num(f,'bodyFat'):undefined,activityFactor:num(f,'activity'),goal:str(f,'goal'),targetRateKgPerWeek:num(f,'rate'),daysPerWeek:num(f,'days'),sessionMinutes:num(f,'minutes'),limitations:str(f,'limitations'),createdAt:now()});
   if(!parsed.success)throw Error(`Please check your profile: ${parsed.error.issues[0]?.message??'some details are invalid.'}`);
   await onSave(parsed.data);
  }catch(e){setError(e instanceof Error?e.message:'Your profile could not save. Please try again.')}finally{lock.current=false;setBusy(false)}
 }
 return <form ref={form} className="profile-form profile-wizard" noValidate onSubmit={submit}>
  <ol className="profile-steps" aria-label="Profile setup progress">{steps.map((title,index)=><li key={title} aria-current={step===index?'step':undefined}><span>{index+1}</span>{title}</li>)}</ol><h3 ref={heading} tabIndex={-1}>{steps[step]}</h3><p className="fine-print">Step {step+1} of 3</p>
  <div data-profile-step="0" hidden={step!==0}><div className="form-grid">
   <Field label="What should Lean call you?"><input name="name" autoComplete="given-name" placeholder="Your name" required maxLength={60}/></Field>
   <Field label="Age"><input name="age" type="number" min="18" max="100" required/></Field>
   <Field label="Sex used for calorie estimates" hint="Used by the calorie equation; it does not define your identity."><select name="sex" required defaultValue=""><option value="" disabled>Select</option><option value="male">Male</option><option value="female">Female</option></select></Field>
   <Field label="Height · cm"><input name="height" type="number" min="100" max="230" step="0.1" required/></Field>
   <Field label="Weight · kg"><input name="weight" type="number" min="35" max="250" step="0.1" required/></Field>
   <Field label="Body fat · % (optional)"><input name="bodyFat" type="number" min="3" max="65" step="0.1"/></Field>
  </div></div>
  <div data-profile-step="1" hidden={step!==1}><div className="form-grid">
   <Field label="Activity level"><select name="activity" defaultValue="" required><option value="" disabled>Select your usual week</option><option value="1.2">Mostly sitting</option><option value="1.375">Lightly active</option><option value="1.55">Moderately active</option><option value="1.725">Very active</option><option value="1.9">Extremely active</option></select></Field>
   <Field label="Your goal"><select name="goal" required defaultValue=""><option value="" disabled>Choose a goal</option><option value="cut">Lose fat</option><option value="maintain">Maintain</option><option value="bulk">Build muscle</option><option value="recomp">Recomposition</option></select></Field>
   <Field label="Target change · kg / week" hint="Use 0 for maintenance or recomposition."><input name="rate" type="number" min="0" max="0.75" step="0.05" required/></Field>
  </div></div>
  <div data-profile-step="2" hidden={step!==2}><div className="form-grid">
   <Field label="Training days / week"><input name="days" type="number" min="1" max="6" required/></Field>
   <Field label="Session length · minutes"><input name="minutes" type="number" min="15" max="120" required/></Field>
  </div><Field label="Injuries, limits, or movements to avoid" hint="Name movements or muscle groups to exclude. Review every generated plan; this is not injury treatment."><textarea name="limitations" maxLength={2000} rows={3}/></Field></div>
  <p className="fine-print">Calorie targets and recovery are estimates. Your measurements stay in your local account until you choose to connect sync.</p>
  {error&&<Notice error>{error}</Notice>}<div className="form-actions">{step>0&&<button type="button" className="secondary" disabled={busy} onClick={()=>setStep(step-1)}>Back</button>}<button type="submit" className="primary" disabled={busy}>{busy?'Saving…':step<2?'Continue':'Create my plan'}</button></div>
 </form>;
}
