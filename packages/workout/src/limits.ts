import type { Exercise, Pattern } from '@lean/shared';

/**
 * Plain-word training limits. A named movement or sore area leaves out the exercises that load it most.
 * This is a cautious filter, not injury advice: what was left out is always shown so people can correct it.
 */
type Rule={label:string;words:RegExp;drops:(e:Exercise)=>boolean};
const pattern=(...list:Pattern[])=>(e:Exercise)=>list.includes(e.pattern);
const named=(test:RegExp)=>(e:Exercise)=>test.test(e.name.toLowerCase());
const muscle=(...list:string[])=>(e:Exercise)=>e.primaryMuscles.some(m=>list.includes(m));
const areas:Rule[]=[
 {label:'overhead presses and lateral raises (shoulder)',words:/\b(shoulders?|rotator cuff)\b/,drops:pattern('vertical_push','shoulder_abduction')},
 {label:'squats, lunges and leg extensions (knee)',words:/\b(knees?|acl|meniscus)\b/,drops:e=>pattern('squat','knee_extension')(e)||(e.pattern==='lunge'&&e.primaryMuscles.includes('quads'))},
 {label:'loaded squats, hinges and bent-over rows (back)',words:/\b((lower|bad|sore|upper) back|back (pain|injury|problems?|issues?)|spine|disc|sciatica)\b/,drops:e=>e.loadType!=='bodyweight'&&pattern('squat','hinge')(e)||/bent-over|shrug|farmer/i.test(e.name)},
 {label:'push-ups and wrist curls (wrist)',words:/\b(wrists?|carpal)\b/,drops:named(/push-up|wrist/)},
 {label:'direct arm work, pull-ups and chin-ups (elbow)',words:/\b(elbows?|tennis elbow|golfer'?s elbow)\b/,drops:e=>pattern('elbow_extension','elbow_flexion')(e)||named(/pull-up|chin-up/)(e)},
 {label:'lunges, hinges and side-lying leg raises (hip)',words:/\b(hips?|groin)\b/,drops:pattern('lunge','hinge')},
 {label:'calf raises and lunges (ankle or foot)',words:/\b(ankles?|achilles|foot|feet)\b/,drops:pattern('calf_raise','lunge')},
];
const movements:Rule[]=[
 {label:'overhead presses',words:/\b(overhead|(shoulder|military|vertical) press(es|ing)?|pressing overhead)\b/,drops:pattern('vertical_push')},
 {label:'squats',words:/\bsquat(s|ting)?\b/,drops:pattern('squat')},
 {label:'lunges and split squats',words:/\b(lung(e|es|ing)|split squats?)\b/,drops:e=>named(/lunge|split squat/)(e)},
 {label:'deadlifts and hinges',words:/\b(dead ?lift(s|ing)?|rdls?|hing(e|es|ing))\b/,drops:named(/deadlift/)},
 {label:'pull-ups and chin-ups',words:/\b(pull|chin)[- ]?ups?\b/,drops:named(/pull-up|chin-up/)},
 {label:'push-ups',words:/\b(push|press)[- ]?ups?\b/,drops:named(/push-up/)},
 {label:'bench and chest presses',words:/\b(bench|chest) press(es|ing)?\b|\bbenching\b/,drops:e=>e.pattern==='horizontal_push'&&/press/i.test(e.name)},
 {label:'rows',words:/\brow(s|ing)?\b/,drops:named(/\brow\b/)},
 {label:'planks',words:/\bplanks?\b/,drops:named(/plank/)},
 {label:'lateral raises',words:/\b(lateral|side) raises?\b/,drops:named(/lateral raise/)},
 {label:'calf raises',words:/\b(calf|heel) raises?\b/,drops:pattern('calf_raise')},
 {label:'biceps curls',words:/\b(biceps?|dumbbell|arm) curls?\b/,drops:pattern('elbow_flexion')},
];
const muscles:Rule[]=[
 {label:'chest exercises',words:/\b(no|avoid|skip|exclude|not) (training )?chest\b(?! press)/,drops:muscle('chest')},
 {label:'leg exercises',words:/\b(no|avoid|skip|exclude|not) (training )?legs?\b/,drops:muscle('quads','hamstrings','glutes','calves','adductors')},
 {label:'ab exercises',words:/\b(no|avoid|skip|exclude|not) (training )?(abs|core)\b/,drops:pattern('core')},
 {label:'biceps exercises',words:/\b(no|avoid|skip|exclude|not) (training )?biceps\b/,drops:muscle('biceps')},
 {label:'triceps exercises',words:/\b(no|avoid|skip|exclude|not) (training )?triceps\b/,drops:muscle('triceps')},
];
/** "No knee pain" is good news, not a limit. "No squats, knee pain" is handled clause by clause. */
const allClear=/\b(no|without|zero) ((current|known|bad|real|major) )?((shoulder|knee|back|lower back|wrist|elbow|hip|ankle|foot) )?(pain|injur(y|ies)|issues?|problems?|limits?|limitations?)\b/g;
const explicit=(token:string)=>/^exclude:(exercise|pattern|muscle):/.test(token);
const clauses=(text:string)=>text.toLowerCase().replaceAll('’',"'").split(/[\n,;.]+/).map(x=>x.trim()).filter(Boolean);

export function limitRules(limitations:string):Rule[] {
 const plain=clauses(limitations).filter(x=>!explicit(x)).map(x=>x.replace(allClear,' '));
 // A press named with a body part ("shoulder press") is a movement, not a sore area.
 return [...movements,...muscles].filter(r=>plain.some(x=>r.words.test(x))).concat(areas.filter(r=>plain.some(x=>r.words.test(x.replace(/\bshoulder press(es|ing)?\b/g,' ')))));
}
export function isExcluded(exercise:Exercise,limitations:string):boolean {
 if(!limitations.trim())return false;
 return clauses(limitations).some(t=>t===`exclude:exercise:${exercise.id}`||t===`exclude:pattern:${exercise.pattern}`||exercise.primaryMuscles.some(m=>t===`exclude:muscle:${m}`))||limitRules(limitations).some(r=>r.drops(exercise));
}
/** What the plan did with the text, in words the person can check. Null when there is nothing to say. */
export function limitNote(limitations:string):string|null {
 const tokens=clauses(limitations);if(!tokens.length||/^(none|no|nope|nil|n\/a|na|nothing)$/.test(tokens.join(' ')))return null;
 const all=limitRules(limitations),sore=all.some(r=>r.label.includes('(shoulder)')),rules=all.filter(r=>!sore||r.label!=='overhead presses');
 if(rules.length)return `Injuries and limits: Lean leaves out ${[...new Set(rules.map(r=>r.label))].join('; ')}. Skip anything else that hurts, and see a professional about pain.`;
 if(tokens.some(explicit))return 'Injuries and limits: your saved exclusions are applied. Skip anything else that hurts, and see a professional about pain.';
 return tokens.join(' ').replace(allClear,'').trim()?'Injuries and limits: Lean could not match what you wrote to an exercise, so nothing was left out. In Settings, name the movement or area, such as “no squats” or “bad shoulder”.':null;
}
