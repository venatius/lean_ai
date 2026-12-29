import { useState } from 'react';
import { limitNote } from '@lean/workout';
import { Field } from './ui';
const quick=['Bad shoulder','Bad knee','Bad lower back','Bad wrist','Bad elbow','No overhead press','No squats','No deadlifts','No pull-ups'];
/** Tap or type a limit, and see straight away what the plan will leave out. */
export function LimitsField({initial=''}:{initial?:string}){
 const [text,setText]=useState(initial),parts=text.split(',').map(x=>x.trim()).filter(Boolean),has=(x:string)=>parts.some(p=>p.toLowerCase()===x.toLowerCase()),note=limitNote(text);
 const toggle=(x:string)=>setText((has(x)?parts.filter(p=>p.toLowerCase()!==x.toLowerCase()):[...parts,x]).join(', '));
 return <div className="limits-field"><div className="readiness-choices" role="group" aria-label="Injuries or movements to avoid"><span className="limits-title">Anything to work around? (optional)</span><div className="serving-chips">{quick.map(x=><button type="button" key={x} aria-pressed={has(x)} onClick={()=>toggle(x)}>{x}</button>)}</div></div>
  <Field label="Or describe it"><textarea name="limitations" maxLength={2000} rows={2} value={text} onChange={e=>setText(e.target.value)} placeholder="For example: sore left knee, no lunges"/></Field>{note&&<p className="fine-print" role="status">{note}</p>}</div>;
}
