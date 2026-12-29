import type { ReactNode } from 'react';
type Nutrients={kcal:number;protein:number;carbs:number;fat:number};
export function NutritionSummary({totals,targets,action,title='Today’s energy'}:{totals:Nutrients;targets:Nutrients;action?:ReactNode;title?:string}){
 const remaining=Math.round(targets.kcal-totals.kcal);
 return <div className="nutrition-summary"><div className="nutrition-summary-head"><div><span className="metric-caption">{title}</span><p><strong>{Math.abs(remaining).toLocaleString()}</strong><span>kcal {remaining<0?'over target':'left'}</span></p></div>{action}</div><div className="macro-bars">{(['protein','carbs','fat'] as const).map(key=>{const value=Math.round(totals[key]),target=Math.round(targets[key]);return <div className="macro-bar" key={key}><div><span>{key[0].toUpperCase()+key.slice(1)}</span><span>{value} / {target} g</span></div>{value>target&&<span className="macro-overage">+{value-target} g above target</span>}<div className="macro-bar-track" role="img" aria-label={`${key}: ${value} of ${target} grams${value>target?', over target':''}`}><span style={{width:`${target>0?Math.min(100,Math.max(0,value/target*100)):0}%`}}/></div></div>})}</div></div>;
}
