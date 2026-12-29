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
 {label:'loaded squats, hinges and bent-over rows (back)',words:/\b((lower|bad|sore|upper) back|back (pain|injury|problems?|issues?)|spine|spinal|dis[ck]s?|sciatica)\b/,drops:e=>e.loadType!=='bodyweight'&&pattern('squat','hinge')(e)||/bent-over|shrug|farmer/i.test(e.name)},
 {label:'overhead presses, shrugs and farmer carries (neck)',words:/\bneck\b/,drops:e=>e.pattern==='vertical_push'||/shrug|farmer/i.test(e.name)},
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
 {label:'bench and chest presses',words:/\b(bench|chest) press(es|ing)?\b|\b(no|avoid|skip) bench(ing)?\b/,drops:e=>e.pattern==='horizontal_push'&&/press/i.test(e.name)},
 {label:'rows',words:/\brow(s|ing)?\b/,drops:named(/\brow\b/)},
 {label:'planks',words:/\bplanks?\b/,drops:named(/plank/)},
 {label:'lateral raises',words:/\b(lateral|side) raises?\b/,drops:named(/lateral raise/)},
 {label:'calf raises',words:/\b(calf|heel) raises?\b/,drops:pattern('calf_raise')},
 {label:'biceps curls',words:/\b(biceps?|dumbbell|arm) curls?\b/,drops:pattern('elbow_flexion')},
];
/** "No hamstrings", "sore quads" and "hamstring strain" all mean leave that muscle alone. */
const about=(name:string)=>new RegExp(`\\b(no|avoid|skip|exclude|not|bad|sore|strained|pulled|torn|tight|injured|weak)( (my|the|training|left|right))* ${name}\\b(?! press| raise| curl)|\\b${name} (strain|pain|tear|injury|pull|soreness)\\b`);
const muscleRule=(label:string,name:string,drops:Rule['drops']):Rule=>({label,words:about(name),drops});
const muscles:Rule[]=[
 muscleRule('chest exercises','(chest|pecs?)',muscle('chest')),muscleRule('leg exercises','legs?',muscle('quads','hamstrings','glutes','calves','adductors')),
 muscleRule('ab exercises','(abs|core|abdominals?)',pattern('core')),muscleRule('biceps exercises','biceps?',e=>muscle('biceps')(e)||named(/chin-up|underhand/)(e)),muscleRule('triceps exercises','triceps?',muscle('triceps')),
 muscleRule('quad exercises','quads?',muscle('quads')),muscleRule('hamstring exercises','hamstrings?',muscle('hamstrings')),muscleRule('glute exercises','glutes?',muscle('glutes')),muscleRule('calf raises','(calf|calves)',muscle('calves')),muscleRule('lat exercises','lats?',muscle('lats')),
];
/** "No knee pain" is good news, not a limit. "No squats, knee pain" is handled clause by clause. */
const allClear=/\b(no|without|zero) ((current|known|bad|real|major) )?((shoulder|knee|back|lower back|wrist|elbow|hip|ankle|foot) )?(pain|injur(y|ies)|issues?|problems?|limits?|limitations?)\b/g;
const explicit=(token:string)=>/^exclude:(exercise|pattern|muscle):/.test(token);
const clauses=(text:string)=>text.toLowerCase().replaceAll('’',"'").split(/[\n,;.]+/).map(x=>x.trim()).filter(Boolean);

const harmless=/^(none|no|nope|nil|n\/a|na|nothing)$/;
const worry=/\b(no|not|never|avoid|skip|exclude|bad|hurts?|hurting|pain\w*|ach\w+|sore\w*|injur\w*|strain\w*|sprain\w*|torn|tear|tore|pulled|weak\w*|broke\w*|fractur\w*|dislocat\w*|slipped|herniat\w*|swollen|stiff\w*|unstable|clicks?|clicking|pops?|popping|tight\w*|numb\w*|tendon\w*|tendinitis|arthritis|surgery|operation|recovering|careful|can'?t|cannot|don'?t|won'?t|problems?|issues?|trouble)\b/;
/** Only plain statements count as good news. Anything else that names a body part is treated as a limit. */
const goodNews=/\b(is|are|am|feels?|feeling|it'?s|all|now|been)( (now|all|totally|completely|perfectly|really|very|fully|pretty|feeling))* (fine|ok|okay|good|great|healthy|healed|recovered|strong|better now)\b|\b(love|like|enjoy)\b|\b(have|own|got) (an? |some )?[\w -]*\b(bar|bench|machine|rack|gym|bands?|dumbbells?|mat|station)\b|^(fine|ok|okay|good|great|healthy|all good|fully healthy)$/;
type Reading={text:string;rules:Rule[];explicit:boolean};
/** One reading per phrase, so a phrase Lean did not understand is never hidden behind one it did. */
const calm=(text:string)=>text.replace(notHurting,' ').replace(allClear,' ');
const allGood=(text:string)=>(goodNews.test(text)||calm(text)!==text)&&!worry.test(calm(text));
/** "no problem with squats", "no pain in my knee" and "my knee doesn't hurt" are good news too. */
const notHurting=/\b(no|never had( any)?|without|zero) (pain|problems?|issues?|trouble) (in|with|doing|from|at|on) .*|.*\b(does not|doesn't|do not|don't|never|no longer|not) (hurts?|bother(s|ing)?|hurting)\b.*/g;
/** "My knee is fine but my shoulder hurts" is two statements. "And" only splits when good news sits beside something else. */
const phrases=(limitations:string)=>clauses(limitations).flatMap(text=>explicit(text)?[text]:text.split(/\b(?:but|however|although|though|while|whereas|yet|except(?: for)?(?= my\b)|apart from|other than|aside from)\b/).flatMap(part=>{
 const halves=part.split(/\band\b/);
 // "My shoulder and knee are fine" stays whole. Anything after good news, or with its own verb or complaint, stands alone.
 const good=halves.findIndex(allGood);
 return good>=0&&halves.some((x,i)=>!allGood(x)&&(i>good||worry.test(calm(x))||/\b(have|has|had|got|is|are|was)\b/.test(x)))?halves:[part];
})).map(x=>x.trim()).filter(Boolean);
function read(limitations:string):Reading[]{
 return phrases(limitations).flatMap((text):Reading[]=>{
  if(explicit(text))return [{text,rules:[],explicit:true}];
  const left=(/\b(unless|except|only|when|if)\b/.test(text)?text:text.replace(notHurting,' ')).replace(allClear,' ').trim();
  if(!left||harmless.test(left)||goodNews.test(left)&&!worry.test(left))return [];
  // A press named with a body part ("shoulder press") is a movement, not a sore area.
  const area=left.replace(/\bshoulder press(es|ing)?\b/g,' ');
  return [{text,explicit:false,rules:[...[...movements,...muscles].filter(r=>r.words.test(left)),...areas.filter(r=>r.words.test(area))]}];
 });
}
// A plan checks every exercise against the same note, so keep the last reading.
let latest:{text:string;rules:Rule[]}={text:'',rules:[]};
export function limitRules(limitations:string):Rule[]{
 if(latest.text!==limitations)latest={text:limitations,rules:[...new Set(read(limitations).flatMap(x=>x.rules))]};
 return latest.rules;
}
export function isExcluded(exercise:Exercise,limitations:string):boolean {
 if(!limitations.trim())return false;
 return clauses(limitations).some(t=>t===`exclude:exercise:${exercise.id}`||t===`exclude:pattern:${exercise.pattern}`||exercise.primaryMuscles.some(m=>t===`exclude:muscle:${m}`))||limitRules(limitations).some(r=>r.drops(exercise));
}
/** What the plan did with the text, in words the person can check. Null when there is nothing to say. */
export function limitNote(limitations:string):string|null {
 const parts=read(limitations);if(!parts.length)return null;
 const all=limitRules(limitations),sore=all.some(r=>r.label.includes('(shoulder)')),labels=[...new Set(all.filter(r=>!sore||r.label!=='overhead presses').map(r=>r.label))];
 const missed=parts.filter(x=>!x.explicit&&!x.rules.length).map(x=>`“${x.text.slice(0,60)}”`);
 const did=labels.length?` Lean leaves out ${labels.join('; ')}.`:parts.some(x=>x.explicit)?' Your saved exclusions are applied.':'';
 const not=missed.length?` Lean could not match ${missed.join(' or ')} to an exercise, so check each plan for that yourself.`:'';
 return `Injuries and limits:${did}${not} Skip anything that hurts, and see a professional about pain.`;
}
