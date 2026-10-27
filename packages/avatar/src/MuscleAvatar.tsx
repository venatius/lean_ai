import type { Muscle, MuscleState } from '@lean/shared';
import { front, back, silhouette } from './anatomy';
import './avatar.css';
export type MuscleAvatarProps={states:MuscleState[];selected?:Muscle;onSelect?:(m:Muscle)=>void;view?:'front'|'back';mode?:'recovery'|'volume'|'targeted'|'live';targeted?:Muscle[];observedMuscles?:Muscle[]};
const label=(muscle:Muscle)=>muscle.replaceAll('_',' ');
export function MuscleAvatar({states,selected,onSelect,view='front',mode='recovery',targeted=[],observedMuscles}:MuscleAvatarProps) {
 const regions=view==='front'?front:back;
 const lookup=new Map(states.map(state=>[state.muscle,state]));
 return <figure className="lean-avatar">
  <svg viewBox="0 0 240 520" role="group" aria-label={`${view} muscle map, ${mode} mode`}>
   <title>{view==='front'?'Front':'Back'} muscle map</title>
   <path d={silhouette} className="lean-avatar-body"/>
   {regions.map(region=>{
    const state=lookup.get(region.muscle);
    const unknown=mode==='recovery'&&observedMuscles!==undefined&&!observedMuscles.includes(region.muscle);
    const amount=mode==='targeted'?(targeted.includes(region.muscle)?1:0):mode==='volume'||mode==='live'?Math.min(1,Math.max(0,(state?.weeklySets??0)/(mode==='live'?4:20))):Math.max(0,Math.min(1,(state?.recoveryPercent??100)/100));
    const description=unknown?'no logged effort; recovery unknown':mode==='targeted'?(targeted.includes(region.muscle)?'targeted':'not targeted'):mode==='live'?`${state?.weeklySets??0} logged set equivalents`:mode==='volume'?`${state?.weeklySets??0} weekly hard set equivalents`:`${Math.round(state?.recoveryPercent??100)}% estimated recovery, ${state?.state??'fresh'}, ${Math.ceil(state?.hoursRemaining??0)} hours until fresh`;
    return <g key={region.muscle} data-muscle={region.muscle} data-state={unknown?'unknown':state?.state??'fresh'} data-level={unknown?'none':amount>=0.66?'high':amount>0?'low':'none'} data-mode={mode} className="lean-avatar-muscle" role={onSelect?'button':'group'} tabIndex={onSelect?0:undefined} aria-label={`${label(region.muscle)}: ${description}`} aria-pressed={onSelect?selected===region.muscle:undefined} onClick={()=>onSelect?.(region.muscle)} onKeyDown={event=>{if(onSelect&&(event.key==='Enter'||event.key===' ')){event.preventDefault();onSelect(region.muscle);}}}>
     <title>{label(region.muscle)}: {description}</title>
     <path d={region.path}/>{region.mirror&&<path d={region.path} transform="translate(240 0) scale(-1 1)"/>}
    </g>;
   })}
  </svg>
  <figcaption>{mode==='recovery'?'Recovery is estimated from logged effort; it is not measured physiology.':mode==='volume'?'Weekly hard sets: primary 1, secondary ½.':mode==='live'?'Muscles light up as workout sets are logged.':'Highlighted muscles are targeted by the planned workout.'} {onSelect&&'Select a muscle for details.'}</figcaption>
 </figure>;
}
