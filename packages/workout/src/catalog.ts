import { verifiedImages } from './provenance';
import { ExerciseSchema, type Exercise, type EquipmentProfile } from '@lean/shared';

// Movement references from free-exercise-db; all written cues are Lean originals. Tags, patterns,
// muscle mapping, load types and concise cues are Lean annotations, not upstream fields.
const source = 'Lean original cues/tags; movement reference: free-exercise-db (Unlicense)';
const schematic=(name:string)=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240"><rect width="480" height="240" fill="#20232b"/><circle cx="240" cy="50" r="16" fill="none" stroke="#91dfb0" stroke-width="4"/><path d="M240 66v70m0-40l-65 30m65-30l65 30m-65 10l-40 65m40-65l40 65" stroke="#91dfb0" stroke-width="4" fill="none"/><text x="12" y="220" fill="white" font-size="13">Lean schematic: '+name+' — follow written cues</text></svg>');
const image = (id: string) => `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${verifiedImages[id]}`;
type Row = [string,string,Exercise['pattern'],Exercise['primaryMuscles'],Exercise['secondaryMuscles'],Exercise['equipment'],Exercise['loadType'],number,number,boolean,string,string?];
const adaptedMedia=new Set(['bulgarian','db_bulgarian','single_leg_rdl','db_single_leg_rdl','reverse_lunge','machine_calf','calf_raise','glute_bridge','single_leg_bridge']);
const timedIds=new Set(['wall_sit','side_plank','plank','farmers_carry']);
const rows: Row[] = [
 ['smith_squat','Smith machine squat','squat',['quads','glutes'],['adductors'],['smith_machine'],'total',8,15,false,'Set machine safeties; choose a comfortable foot position and control the squat path. Confirm the actual unloaded carriage load manually.'],
 ['smith_press','Smith machine standing press','vertical_push',['front_delts'],['triceps','side_delts'],['smith_machine'],'total',8,15,false,'Set safeties and stand in a comfortable overhead path. Use only if your machine permits safe standing presses; confirm carriage load.'],
 ['smith_bench','Smith machine bench press','horizontal_push',['chest'],['triceps','front_delts'],['smith_machine','bench'],'total',8,15,false,'Place a secure bench under the bar; set safeties above the chest and confirm a comfortable path and carriage load.'],
 ['pec_deck','Pec deck fly','horizontal_push',['chest'],[],['pec_deck'],'total',10,20,false,'Adjust seat and handles for a comfortable chest-level arc; bring arms together without forcing the shoulder stretch.'],
 ['hack_squat','Hack squat machine','squat',['quads','glutes'],['adductors'],['hack_squat'],'total',8,20,false,'Keep back against pad; set safeties and squat through a controlled comfortable range. Confirm carriage load.'],
 ['incline_db_press','Incline dumbbell press','horizontal_push',['chest'],['front_delts','triceps'],['dumbbell','incline_bench'],'per_dumbbell',8,15,false,'Lock the incline securely; keep shoulders stable and lower weights with control.'],
 ['cable_row','Cable stack row','horizontal_pull',['mid_back','lats'],['biceps','rear_delts'],['cable'],'total',8,15,false,'Use a compatible handle and chest-height or low pulley; brace torso and row without rocking. Check pulley and attachment setup before training.'],
 ['cable_pulldown','Cable stack pulldown','vertical_pull',['lats'],['biceps','mid_back'],['cable'],'total',8,15,false,'Use a compatible handle on a high pulley; kneel steadily and pull elbows down. Confirm high-pulley travel and attachment before training.'],
 ['wall_sit','Wall sit','knee_extension',['quads'],[],[],'bodyweight',1,1,false,'Hold against a wall at a comfortable knee angle; duration is seconds, never reps.'],
 ['side_plank','Side plank','core',['obliques'],['abs'],[],'bodyweight',1,1,true,'Keep a straight shoulder-to-ankle line and breathe; duration is seconds.'],
 ['plank','Plank','core',['abs'],['obliques'],[],'bodyweight',1,1,false,'Brace the trunk and breathe steadily; duration is seconds.'],
 ['farmers_carry','Dumbbell farmer carry','carry',['forearms','traps'],['abs'],['dumbbell'],'per_dumbbell',1,1,false,'Walk tall with weights held securely; duration is seconds.'],
 ['reverse_nordic','Kneeling quad lean','knee_extension',['quads'],[],[],'bodyweight',6,20,false,'Kneel on a comfortable surface; keep hips extended and lean back a small controlled distance. Return using quads; stop if knees hurt.'],
 ['self_curl','Self-resisted prone hamstring curl','knee_flexion',['hamstrings'],[],[],'bodyweight',10,25,true,'Lie face down; use the other foot to provide gentle resistance while bending one knee. Match resistance on each side.'],
 ['reverse_fly','Dumbbell reverse fly','horizontal_pull',['rear_delts'],['mid_back'],['dumbbell'],'per_dumbbell',10,25,false,'Hold a stable hinge; open arms with soft elbows and lower slowly.'],
 ['shrug','Dumbbell shrug','carry',['traps'],['forearms'],['dumbbell'],'per_dumbbell',10,25,false,'Stand tall and elevate shoulders smoothly without rolling them.'],
 ['wrist_curl','Dumbbell wrist curl','carry',['forearms'],[],['dumbbell'],'per_dumbbell',10,25,false,'Support forearm; curl the wrist gently through a comfortable range.'],
 ['side_crunch','Side crunch','core',['obliques'],['abs'],[],'bodyweight',10,25,false,'Lie on your side with knees bent; raise shoulders gently and lower slowly.'],
 ['adduction','Side-lying hip adduction','lunge',['adductors'],[],[],'bodyweight',10,25,true,'Lie on your side; cross the top leg over and raise the straight lower leg slowly.'],
 ['pushup','Push-up','horizontal_push',['chest'],['triceps','front_delts'],[],'bodyweight',8,25,false,'Keep a firm trunk and lower under control.','Pushups'],
 ['decline_pushup','Feet-elevated push-up','horizontal_push',['chest'],['triceps','front_delts'],['bench'],'bodyweight',6,20,false,'Place feet securely on bench; keep hips aligned.','Decline_Push-Up'],
 ['db_bench','Dumbbell bench press','horizontal_push',['chest'],['triceps','front_delts'],['dumbbell','bench'],'per_dumbbell',8,15,false,'Keep shoulders set and control the lowering phase.','Dumbbell_Bench_Press'],
 ['chest_press','Machine chest press','horizontal_push',['chest'],['triceps','front_delts'],['chest_press'],'total',8,15,false,'Set seat to a comfortable pressing path.','Machine_Bench_Press'],
 ['floor_press','Dumbbell floor press','horizontal_push',['chest'],['triceps'],['dumbbell'],'per_dumbbell',8,20,false,'Pause elbows gently on floor before pressing.','Dumbbell_Floor_Press'],
 ['inverted_row','Inverted row','horizontal_pull',['mid_back','lats'],['biceps','rear_delts'],['rack'],'bodyweight',6,20,false,'Brace body and pull chest toward bar.','Inverted_Row'],
 ['one_arm_row','One-arm dumbbell row','horizontal_pull',['mid_back','lats'],['biceps','rear_delts'],['dumbbell','bench'],'per_dumbbell',8,25,true,'Support one hand on bench; pull elbow toward hip.','One-Arm_Dumbbell_Row'],
 ['seated_row','Seated cable row','horizontal_pull',['mid_back','lats'],['biceps','rear_delts'],['seated_row'],'total',8,15,false,'Keep torso steady; draw elbows back.','Seated_Cable_Rows'],
 ['barbell_row','Bent-over barbell row','horizontal_pull',['mid_back','lats'],['biceps','rear_delts'],['barbell'],'total',6,12,false,'Hold a stable hinge and pull toward lower ribs.','Bent_Over_Barbell_Row'],
 ['pullup','Pull-up','vertical_pull',['lats'],['biceps','mid_back'],['pull_up_bar'],'bodyweight',4,12,false,'Start from a controlled hang; avoid swinging.','Pullups'],
 ['chinup','Chin-up','vertical_pull',['lats'],['biceps','mid_back'],['pull_up_bar'],'bodyweight',4,12,false,'Pull smoothly with an underhand grip.','Chin-Up'],
 ['lat_pulldown','Lat pulldown','vertical_pull',['lats'],['biceps','mid_back'],['lat_pulldown'],'total',8,15,false,'Pull elbows down without throwing the torso back.','Wide-Grip_Lat_Pulldown'],
 ['pike_pushup','Pike push-up','vertical_push',['front_delts'],['triceps','side_delts'],[],'bodyweight',6,20,false,'Raise hips and lower head between hands.','Pike_Push-Up'],
 ['db_shoulder_press','Dumbbell shoulder press','vertical_push',['front_delts'],['triceps','side_delts'],['dumbbell'],'per_dumbbell',8,20,false,'Press through a comfortable overhead path.','Dumbbell_Shoulder_Press'],
 ['barbell_press','Standing barbell press','vertical_push',['front_delts'],['triceps','side_delts'],['barbell'],'total',6,12,false,'Brace trunk and press without leaning far back.','Standing_Military_Press'],
 ['air_squat','Bodyweight squat','squat',['quads','glutes'],['adductors'],[],'bodyweight',10,25,false,'Sit between hips and stand through the full foot.','Bodyweight_Squat'],
 ['goblet_squat','Goblet squat','squat',['quads','glutes'],['adductors'],['dumbbell'],'per_dumbbell',10,25,false,'Hold one dumbbell at chest and keep heels grounded.','Goblet_Squat'],
 ['bulgarian','Bulgarian split squat','squat',['quads','glutes'],['adductors'],['bench'],'bodyweight',8,25,true,'Rest rear foot securely and lower with control.','Single_Leg_Squat'],
 ['db_bulgarian','Dumbbell Bulgarian split squat','squat',['quads','glutes'],['adductors'],['dumbbell','bench'],'per_dumbbell',8,25,true,'Hold dumbbells at sides and control each leg.','Single_Leg_Squat'],
 ['barbell_squat','Barbell back squat','squat',['quads','glutes'],['adductors'],['barbell','rack'],'total',6,12,false,'Set safeties; squat through a controlled range.','Barbell_Squat'],
 ['leg_press','Leg press','squat',['quads','glutes'],['adductors'],['leg_press'],'total',8,20,false,'Keep pelvis on pad and avoid locking knees forcefully.','Leg_Press'],
 ['glute_bridge','Glute bridge','hinge',['glutes','hamstrings'],['lower_back'],[],'bodyweight',10,25,false,'Lift hips while keeping ribs down.','Glute_Bridge'],
 ['single_leg_bridge','Single-leg glute bridge','hinge',['glutes','hamstrings'],['lower_back'],[],'bodyweight',8,25,true,'Keep pelvis level while lifting one leg.','Single_Leg_Glute_Bridge'],
 ['single_leg_rdl','Single-leg Romanian deadlift','hinge',['hamstrings','glutes'],['lower_back'],[],'bodyweight',8,25,true,'Hinge at hip while balancing on one leg.','Single-Leg_Deadlift'],
 ['db_single_leg_rdl','Dumbbell single-leg Romanian deadlift','hinge',['hamstrings','glutes'],['lower_back'],['dumbbell'],'per_dumbbell',8,25,true,'Hinge at hip with a level pelvis.','Single-Leg_Deadlift'],
 ['db_rdl','Dumbbell Romanian deadlift','hinge',['hamstrings','glutes'],['lower_back'],['dumbbell'],'per_dumbbell',8,20,false,'Keep weights near legs and hinge until hamstrings stretch.','Romanian_Deadlift_With_Dumbbells'],
 ['barbell_rdl','Barbell Romanian deadlift','hinge',['hamstrings','glutes'],['lower_back'],['barbell'],'total',6,12,false,'Hinge with the bar near legs and control descent.','Romanian_Deadlift'],
 ['reverse_lunge','Reverse lunge','lunge',['quads','glutes'],['adductors'],[],'bodyweight',8,25,true,'Step back and lower under control.','Rear_Lunge'],
 ['db_lunge','Dumbbell reverse lunge','lunge',['quads','glutes'],['adductors'],['dumbbell'],'per_dumbbell',8,25,true,'Hold weights at sides and step back steadily.','Dumbbell_Rear_Lunge'],
 ['leg_curl','Machine leg curl','knee_flexion',['hamstrings'],[],['leg_curl'],'total',8,20,false,'Align knee joint with machine pivot; curl steadily.','Lying_Leg_Curls'],
 ['leg_extension','Machine leg extension','knee_extension',['quads'],[],['leg_extension'],'total',8,20,false,'Align machine pivot with knee and extend smoothly.','Leg_Extensions'],
 ['calf_raise','Single-leg calf raise','calf_raise',['calves'],[],[],'bodyweight',10,25,true,'Pause briefly at top and lower fully.','Standing_Calf_Raises'],
 ['machine_calf','Machine calf raise','calf_raise',['calves'],[],['calf_machine'],'total',10,20,false,'Move ankle through a controlled range.','Standing_Calf_Raises'],
 ['db_curl','Dumbbell curl','elbow_flexion',['biceps'],['forearms'],['dumbbell'],'per_dumbbell',8,20,false,'Keep elbows close and avoid swinging.','Dumbbell_Bicep_Curl'],
 ['chinup_curl','Underhand pull-up','elbow_flexion',['biceps'],['lats','forearms'],['pull_up_bar'],'bodyweight',4,12,false,'Use an underhand grip; lower slowly.','Chin-Up'],
 ['diamond_pushup','Close-grip push-up','elbow_extension',['triceps'],['chest','front_delts'],[],'bodyweight',6,20,false,'Keep elbows near torso and brace trunk.','Close-Grip_Push-Up'],
 ['cable_pushdown','Cable triceps pushdown','elbow_extension',['triceps'],[],['cable'],'total',8,20,false,'Keep upper arms still while extending elbows.','Triceps_Pushdown'],
 ['lateral_raise','Dumbbell lateral raise','shoulder_abduction',['side_delts'],['traps'],['dumbbell'],'per_dumbbell',10,25,false,'Raise arms without shrugging excessively.','Side_Lateral_Raise'],
 ['bird_dog','Bird dog','core',['lower_back','abs'],['glutes'],[],'bodyweight',8,20,true,'Extend opposite arm and leg without twisting.','Bird_Dog'],
];
export const exercises: Exercise[] = rows.map(([id,name,pattern,primaryMuscles,secondaryMuscles,equipment,loadType,repMin,repMax,unilateral,cue,upstreamId]) => ExerciseSchema.parse({id,name,pattern,primaryMuscles,secondaryMuscles,equipment,loadType,repMin,repMax,unilateral,tracking:timedIds.has(id)?'seconds':'reps',instructions:[cue],source:upstreamId ? source : 'Lean original cue and movement annotation',...(upstreamId && verifiedImages[upstreamId] && !adaptedMedia.has(id) ? {imageUrl:image(upstreamId)} : {imageUrl:schematic(name)})}));

export const defaultEquipment: EquipmentProfile[] = [
 {id:'HOME',name:'Home',equipment:['dumbbell','pull_up_bar','bench'],dumbbellMinKg:2.5,dumbbellMaxKg:12,dumbbellStepKg:0.5,benchInclines:false},
 {id:'GYM',name:'Gym',equipment:['dumbbell','pull_up_bar','bench','incline_bench','barbell','rack','smith_machine','cable','lat_pulldown','seated_row','chest_press','pec_deck','leg_press','hack_squat','leg_extension','leg_curl','calf_machine'],dumbbellMinKg:2.5,dumbbellMaxKg:50,dumbbellStepKg:2.5,benchInclines:true},
];