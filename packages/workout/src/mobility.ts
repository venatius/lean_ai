import type { TrainingPreferences } from '@lean/shared';
export type MobilityStep={id:string;name:string;cue:string;seconds:number;sides:1|2};
export type MobilityRoutine={id:TrainingPreferences['mobilityFocus'];name:string;summary:string;steps:MobilityStep[]};
const step=(id:string,name:string,cue:string,sides:1|2=1,seconds=30):MobilityStep=>({id,name,cue,sides,seconds});
const s={
 cat:step('cat_cow','Cat-cow','On hands and knees, slowly round and arch your back with your breath.'),
 thoracic:step('open_book','Open book','Lie on your side with knees bent. Open the top arm behind you and follow it with your eyes.',2),
 doorway:step('doorway','Doorway chest stretch','Forearm on the frame, elbow at shoulder height. Step through until you feel your chest.',2),
 hang:step('hang','Bar hang','Hang from a sturdy bar with active shoulders. Keep your toes on the floor if you need to.',1,20),
 wall:step('wall_slide','Wall slides','Back and arms on the wall. Slide your arms up without letting your ribs flare.'),
 chin:step('chin_tuck','Chin tucks','Draw your chin straight back, hold for three seconds, relax and repeat.'),
 child:step('child','Child’s pose reach','Sit back on your heels and walk your hands forward. Breathe into your back.'),
 bridge:step('bridge_hold','Glute bridge hold','Ribs down, squeeze your glutes and hold your hips level.'),
 hip:step('half_kneel','Half-kneeling hip flexor stretch','Tuck your pelvis under first, then shift gently forward.',2),
 ninety:step('ninety','90/90 hip switch','Sit with both knees bent to 90 degrees. Rotate slowly from side to side.'),
 pigeon:step('figure_four','Figure-four stretch','On your back, ankle over the opposite knee. Draw the leg toward you.',2),
 ham:step('ham_strap','Lying hamstring stretch','Raise one leg with a strap or towel. Keep a soft bend in the knee.',2),
 adductor:step('adductor','Adductor rock-back','One leg out to the side on hands and knees. Rock your hips back slowly.',2),
 calf:step('calf_wall','Wall calf stretch','Back heel down, toes forward. Lean until you feel your calf.',2),
 ankle:step('ankle','Knee-to-wall ankle rock','Drive your knee over your toes and keep your heel down.',2),
 lat:step('lat','Kneeling lat stretch','Elbows on a bench or chair. Sink your chest between your arms.'),
 cross:step('cross_body','Cross-body shoulder stretch','Draw your arm across your chest without shrugging.',2),
 wrist:step('wrist','Wrist and forearm stretch','Arm straight, gently draw your fingers back, then down.',2),
 squat:step('deep_squat','Deep squat hold','Heels down. Hold a door frame for support if you need it.'),
 quad:step('quad','Standing quad stretch','Hold your ankle, knees together, pelvis tucked.',2),
};
export const mobilityRoutines:MobilityRoutine[]=[
 {id:'full_body',name:'Full-body reset',summary:'Every major area, one stretch at a time.',steps:[s.cat,s.hip,s.ham,s.thoracic,s.squat,s.doorway,s.calf,s.lat,s.pigeon,s.quad,s.cross,s.adductor]},
 {id:'posture',name:'Stand tall',summary:'Open your chest and hips and strengthen the position that lets you stand at your full height.',steps:[s.cat,s.wall,s.chin,s.doorway,s.hang,s.thoracic,s.hip,s.bridge,s.lat,s.child,s.squat,s.ham]},
 {id:'hips',name:'Hips and legs',summary:'For squats, running and long days of sitting.',steps:[s.hip,s.ninety,s.pigeon,s.ham,s.adductor,s.ankle,s.quad,s.calf,s.squat,s.bridge]},
 {id:'upper_body',name:'Shoulders and back',summary:'For pressing, swimming and padel.',steps:[s.cat,s.thoracic,s.doorway,s.wall,s.lat,s.cross,s.hang,s.wrist,s.chin,s.child]},
];
/** Holds lengthen with completed sessions, then the routine fits the chosen minutes. */
export function mobilitySession(id:MobilityRoutine['id'],minutes:number,completed=0):MobilityRoutine&{holdSeconds:number;totalSeconds:number} {
 const routine=mobilityRoutines.find(x=>x.id===id)??mobilityRoutines[0];
 const extra=Math.min(30,Math.floor(Math.max(0,completed)/4)*10);
 const steps:MobilityStep[]=[];let total=0;
 for(const item of routine.steps){
  const seconds=item.seconds+extra,cost=seconds*item.sides+5*item.sides;
  if(steps.length>=3&&total+cost>minutes*60)continue;
  steps.push({...item,seconds});total+=cost;
 }
 return {...routine,steps,holdSeconds:30+extra,totalSeconds:total};
}
