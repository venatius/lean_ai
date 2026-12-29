import { useState } from 'react';
import { ProfileSchema, type Profile } from '@lean/shared';
import { AsyncForm, Choices, Field, num, str } from './ui';
import { activityOptions, goalOptions, paces, ProfileWizard, withCurrent } from './ProfileWizard';
import { LimitsField } from './LimitsField';
export type ProfileSection='you'|'goal'|'limits';
/** Setup for a new person, or one short sheet at a time for an existing profile. */
export function ProfileForm({profile,section='you',onSave}:{profile?:Profile;section?:ProfileSection;onSave:(p:Profile,place?:'HOME'|'GYM')=>Promise<void>}){
 const [goal,setGoal]=useState<Profile['goal']>(profile?.goal??'maintain');
 if(!profile)return <ProfileWizard onSave={onSave}/>;
 const save=(changes:Partial<Profile>)=>onSave(ProfileSchema.parse({...profile,...changes}));
 if(section==='limits')return <AsyncForm label="Save limits" onSubmit={async f=>save({limitations:str(f,'limitations')})}><LimitsField initial={profile.limitations}/></AsyncForm>;
 if(section==='goal'){
  const rate=String(profile.targetRateKgPerWeek),offered=paces[goal],start=goal===profile.goal?rate:offered?.[1][0];
  return <AsyncForm label="Save goal and schedule" onSubmit={async f=>save({goal,targetRateKgPerWeek:num(f,'rate'),daysPerWeek:num(f,'days'),sessionMinutes:num(f,'minutes')})}>
   <Choices name="goal" legend="What are you working toward?" value={goal} onChange={v=>setGoal(v as Profile['goal'])} options={goalOptions}/>
   {offered?<Choices key={goal} name="rate" legend={goal==='cut'?'How fast do you want to lose?':'How fast do you want to gain?'} defaultValue={start} options={goal===profile.goal?withCurrent(offered,rate,`Now · ${rate} kg a week`):offered}/>:<input type="hidden" name="rate" value="0"/>}
   <Choices name="days" legend="Strength days each week" defaultValue={String(profile.daysPerWeek)} options={['1','2','3','4','5','6'].map(x=>[x,x])}/>
   <Choices name="minutes" legend="Time for one session" defaultValue={String(profile.sessionMinutes)} options={withCurrent(['30','45','60','75','90'].map(x=>[x,`${x} min`]),String(profile.sessionMinutes),`${profile.sessionMinutes} min`)}/>
  </AsyncForm>;
 }
 const activity=String(profile.activityFactor);
 return <AsyncForm label="Save profile" onSubmit={async f=>save({name:str(f,'name'),age:num(f,'age'),sex:str(f,'sex') as Profile['sex'],heightCm:num(f,'height'),weightKg:num(f,'weight'),bodyFatPercent:str(f,'bodyFat')?num(f,'bodyFat'):undefined,activityFactor:num(f,'activity')})}>
  <div className="form-grid"><Field label="Name"><input name="name" autoComplete="given-name" defaultValue={profile.name??''} required maxLength={60}/></Field><Field label="Age"><input name="age" type="number" inputMode="numeric" min="18" max="100" required defaultValue={profile.age}/></Field><Field label="Height · cm"><input name="height" type="number" inputMode="decimal" min="100" max="230" step="0.1" required defaultValue={profile.heightCm}/></Field><Field label="Weight · kg"><input name="weight" type="number" inputMode="decimal" min="35" max="250" step="0.1" required defaultValue={profile.weightKg}/></Field><Field label="Body fat · % (optional)"><input name="bodyFat" type="number" inputMode="decimal" min="3" max="65" step="0.1" defaultValue={profile.bodyFatPercent}/></Field></div>
  <Choices name="sex" legend="Sex used for calorie estimates" defaultValue={profile.sex} options={[['male','Male'],['female','Female']]}/>
  <Choices name="activity" legend="Your usual day, outside workouts" stacked defaultValue={activity} options={withCurrent(activityOptions,activity,`Now · ${activity}`)}/>
  <p className="fine-print">Your calorie and protein targets are worked out from these.</p>
 </AsyncForm>;
}
