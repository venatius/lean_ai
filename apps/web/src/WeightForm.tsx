import { WeightEntrySchema, type WeightEntry } from '@lean/shared';
import { useApp } from './store';
import { AsyncForm, Field, num, str } from './ui';
import { dateFromInput, localDateTime, uid } from './model';

const newest=(rows:WeightEntry[])=>[...rows].sort((x,y)=>y.occurredAt.localeCompare(x.occurredAt));
/** A slip such as 168 for 68 would bend the trend and the calorie advice for weeks, so big jumps are checked first. */
export const isBigJump=(weightKg:number,reference?:number)=>!!reference&&Math.abs(weightKg-reference)/reference>.08;

export function WeightForm({entry,onDone}:{entry?:WeightEntry;onDone?:()=>void}){
 const a=useApp(),reference=newest(a.snapshot.weights).find(x=>x.id!==entry?.id)?.weightKg??a.profile.weightKg;
 return <><AsyncForm key={entry?.id??`${newest(a.snapshot.weights)[0]?.id}:${reference}`} label={entry?'Save changes':'Save weight'} onSubmit={async f=>{const weightKg=num(f,'weight');if(isBigJump(weightKg,reference)&&!window.confirm(`${weightKg} kg is a big change from ${reference} kg. Save it anyway?`))throw Error('Nothing was saved. Check the number and try again.');await a.save('weight',WeightEntrySchema.parse({id:entry?.id??uid(),weightKg,waistCm:str(f,'waist')?num(f,'waist'):undefined,occurredAt:dateFromInput(str(f,'date'))}));a.notify(entry?'Weigh-in updated.':'Weight saved.');onDone?.()}}>
  <div className="form-grid"><Field label="Weight · kg"><input name="weight" type="number" inputMode="decimal" min="35" max="250" step="0.1" required defaultValue={entry?.weightKg??reference}/></Field><Field label="Waist · cm (optional)" hint="Relaxed, at your navel."><input name="waist" type="number" inputMode="decimal" min="40" max="200" step="0.1" defaultValue={entry?.waistCm}/></Field><Field label="Date & time"><input name="date" type="datetime-local" required defaultValue={localDateTime(entry?.occurredAt)}/></Field></div>{!entry&&<p className="fine-print">Same time of day, a few mornings a week, gives the clearest trend.</p>}</AsyncForm>
  {entry&&<button className="danger-button full" onClick={async()=>{try{await a.data.remove('weight',entry.id,a.scope);await a.refresh();a.notify('Weigh-in removed.');onDone?.()}catch{a.notify('That weigh-in could not be removed. Try again.')}}}>Remove this weigh-in</button>}</>;
}
