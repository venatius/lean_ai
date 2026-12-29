import type { ActivityType, Muscle, Profile, TrainingPreferences } from '@lean/shared';

export type Effort='easy'|'moderate'|'hard';
type Info={label:string;met:Record<Effort,number>;legs:0|1|2;distance:boolean;starter:number};
// Approximate energy costs rounded from the Compendium of Physical Activities.
export const activityInfo:Record<ActivityType,Info>={
 run:{label:'Running',met:{easy:7,moderate:9.5,hard:11.5},legs:2,distance:true,starter:20},
 walk:{label:'Walking',met:{easy:3,moderate:3.8,hard:5},legs:0,distance:true,starter:30},
 cycle:{label:'Cycling',met:{easy:5,moderate:7.5,hard:10},legs:1,distance:true,starter:30},
 swim:{label:'Swimming',met:{easy:5.5,moderate:7,hard:9.5},legs:0,distance:true,starter:20},
 padel:{label:'Padel',met:{easy:5,moderate:6,hard:8},legs:1,distance:false,starter:60},
 paddleboard:{label:'Paddleboarding',met:{easy:3,moderate:4.5,hard:6.5},legs:0,distance:true,starter:30},
 tennis:{label:'Tennis',met:{easy:5,moderate:7,hard:8},legs:1,distance:false,starter:45},
 football:{label:'Football',met:{easy:5,moderate:7,hard:9.5},legs:2,distance:false,starter:45},
 basketball:{label:'Basketball',met:{easy:4.5,moderate:6.5,hard:8},legs:2,distance:false,starter:45},
 hike:{label:'Hiking',met:{easy:5,moderate:6,hard:7.5},legs:1,distance:true,starter:45},
 row:{label:'Rowing',met:{easy:4.8,moderate:7,hard:8.5},legs:1,distance:true,starter:15},
 other:{label:'Other activity',met:{easy:3.5,moderate:5,hard:7},legs:1,distance:false,starter:30},
};
export type ActivityLog={type?:ActivityType|'mobility';minutes:number;distanceKm?:number;effort?:number;occurredAt:string};
export const effortBand=(effort?:number):Effort=>effort===undefined?'moderate':effort<=4?'easy':effort<=7?'moderate':'hard';
/** Energy above resting. An estimate for context, never added to the food target automatically. */
export function activityCalories(type:ActivityType,minutes:number,weightKg:number,effort?:number):number {
 return Math.max(0,Math.round((activityInfo[type].met[effortBand(effort)]-1)*weightKg*minutes/60));
}

/** Faster than anyone moves for a whole session, so it must be a typing slip. */
const topSpeed:Partial<Record<ActivityType,number>>={run:23,walk:9,cycle:55,swim:7,paddleboard:12,hike:9,row:20};
export function activityProblem(type:ActivityType,minutes:number,distanceKm?:number):string|null {
 const top=topSpeed[type];if(!distanceKm||!top||distanceKm/(minutes/60)<=top)return null;
 return `${distanceKm} km in ${minutes} ${minutes===1?'minute':'minutes'} is too fast to be right. Check the distance and time.`;
}

const DAY=86400000;
export type ActivityTarget={minutes?:number;distanceKm?:number;note:string};
/**
 * Next session from the user's own log. Growth is capped against the longest
 * session of the last 30 days because single-session jumps, not weekly totals,
 * tracked with running injuries in a 5,200-runner cohort (BJSM 2025).
 */
export function nextActivity(type:ActivityType,logs:ActivityLog[],at=new Date()):ActivityTarget {
 const own=logs.filter(x=>x.type===type&&!activityProblem(type,x.minutes,x.distanceKm)&&Date.parse(x.occurredAt)<=at.getTime()).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
 const info=activityInfo[type];
 if(!own.length) return {minutes:info.starter,note:type==='run'?'Start easy: alternate running and walking. You should be able to talk.':'Start easy and stop while it still feels good.'};
 const last=own[0],useDistance=info.distance&&last.distanceKm!==undefined;
 const amount=(x:ActivityLog)=>useDistance?x.distanceKm??0:x.minutes;
 const out=(value:number,note:string):ActivityTarget=>useDistance?{distanceKm:Math.max(.1,Math.floor(value*10+1e-6)/10),note}:{minutes:Math.max(5,Math.floor(value+1e-6)),note};
 const gap=(at.getTime()-Date.parse(last.occurredAt))/DAY;
 if(gap>14) return out(amount(last)*.7,`It has been ${Math.floor(gap)} days. Restart shorter and rebuild.`);
 if((last.effort??0)>=8) return out(amount(last)*.9,'Last time was very hard. Go slightly shorter and easier.');
 const month=own.filter(x=>at.getTime()-Date.parse(x.occurredAt)<=30*DAY),longest=Math.max(...month.map(amount));
 // Three full sessions in a row, then one shorter one.
 const lighter=month.findIndex(x=>amount(x)<longest*.9),building=lighter<0?month.length:lighter;
 if(building>=3) return out(amount(last)*.8,'Recovery session: shorter on purpose, so the next block can build.');
 if(own.length<2) return out(amount(last),'Repeat this once more before adding distance or time.');
 return out(Math.min(longest*1.05,Math.max(amount(last),longest*.95)*1.05),'A small step up, at most 5% over your longest session this month.');
}

export type WeekItem={kind:'strength';session:number;legs:boolean}|{kind:'activity';type:ActivityType}|{kind:'mobility'};
export type WeekDay={weekday:number;items:WeekItem[]};
export const DEFAULT_PREFERENCES:TrainingPreferences={focus:'balanced',activities:[],mobilityDays:3,mobilityMinutes:10,mobilityFocus:'full_body',restingExercises:[]};
const legDay=(days:number,index:number)=>days<=3?true:days<=4?index%2===1:index%3===2;
/** Monday-first week. Hard leg activities stay away from leg strength where the week allows it. */
export function buildWeek(profile:Pick<Profile,'daysPerWeek'>,preferences:TrainingPreferences=DEFAULT_PREFERENCES):WeekDay[] {
 const week:WeekDay[]=Array.from({length:7},(_,weekday)=>({weekday,items:[]}));
 const n=profile.daysPerWeek;
 for(let i=0;i<n;i++) week[Math.floor(i*7/n)].items.push({kind:'strength',session:i,legs:legDay(n,i)});
 const legs=(day:number)=>week[(day+7)%7].items.reduce((sum,x)=>sum+(x.kind==='strength'&&x.legs?2:x.kind==='activity'?activityInfo[x.type].legs:0),0);
 const sessions=preferences.activities.flatMap(x=>Array.from({length:x.perWeek},()=>x.type)).sort((a,b)=>activityInfo[b].legs-activityInfo[a].legs);
 for(const type of sessions){
  const load=activityInfo[type].legs;
  const cost=(day:number)=>{
   const items=week[day].items,free=week.filter(d=>!d.items.some(x=>x.kind!=='mobility')).length;
   return items.filter(x=>x.kind==='activity').length*8+items.filter(x=>x.kind==='strength').length*2
    +(items.some(x=>x.kind==='activity'&&x.type===type)?30:0)
    +load*(legs(day)*1.5+legs(day+1)*.8+legs(day-1)*.6)
    +([day-1,day+1].some(d=>week[(d+7)%7].items.some(x=>x.kind==='activity'&&x.type===type))?2:0)
    +(!items.length&&free<=1?12:0);
  };
  const best=week.map(d=>d.weekday).sort((a,b)=>cost(a)-cost(b)||a-b)[0];
  week[best].items.push({kind:'activity',type});
 }
 // Even spacing; mobility is light enough to share any day.
 for(let i=0;i<preferences.mobilityDays;i++) week[Math.floor((i+.5)*7/preferences.mobilityDays)].items.push({kind:'mobility'});
 return week;
}

/** Extra weekly work, still bounded by session length and the 20-set ceiling. */
export const focusMuscles:Record<TrainingPreferences['focus'],Muscle[]>={
 balanced:[],lean_athletic:['chest','lats','side_delts','glutes','abs'],v_taper:['lats','side_delts','mid_back','chest'],lower_body:['glutes','quads','hamstrings','calves'],
};
