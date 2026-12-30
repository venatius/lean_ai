import { useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Plus, RotateCcw, ScanBarcode, Search } from 'lucide-react';
import { isTypical, servingsFor, lookup, splitQuantity, typedGrams, typicalFoods } from '@lean/food';
import { FoodEntrySchema, FoodProductSchema, type FoodEntry, type FoodProduct } from '@lean/shared';
import { nutritionTargets } from './metrics';
import { useApp } from './store';
import { AsyncForm, Card, Field, Modal, Notice, SectionTitle, num, str } from './ui';
import { dateFromInput, dayKey, localDateTime, mealForHour, now, rounded, today, uid, shortDate } from './model';
import { PhotoReview } from './PhotoReview';
import { BarcodeCapture } from './BarcodeCapture';
import { NutritionSummary } from './NutritionSummary';
import { MealPlanner } from './MealPlanner';
import { isMealPlan, shiftDay } from './planTools';

type MealName=FoodEntry['meal'];
const meals:MealName[]=['Breakfast','Lunch','Dinner','Snack'];
const nutrients=['kcal','protein','carbs','fat','fiber','sugar','sodiumMg'] as const;
const nutrientLabel:Record<(typeof nutrients)[number],string>={kcal:'Energy · kcal',protein:'Protein · g',carbs:'Carbs · g',fat:'Fat · g',fiber:'Fiber · g',sugar:'Sugar · g',sodiumMg:'Sodium · mg'};
const sourceLabel=(p:FoodProduct)=>isTypical(p)?'Typical value':p.source==='manual'?'Your label':p.source;
const newestFirst=(rows:FoodEntry[])=>[...rows].sort((x,y)=>y.occurredAt.localeCompare(x.occurredAt));

export function Food({initialView}:{initialView?:string}={}){
 const a=useApp(),s=a.snapshot,[view,setView]=useState(initialView||'diary');
 const [query,setQuery]=useState(''),[remote,setRemote]=useState<FoodProduct[]>([]),[product,setProduct]=useState<FoodProduct|null>(null),[manual,setManual]=useState(false),[photo,setPhoto]=useState<string|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[edit,setEdit]=useState<FoodEntry|null>(null);
 const [daysBack,setDaysBack]=useState(0),[moreRecent,setMoreRecent]=useState(false),[meal,setMeal]=useState<MealName|null>(null),searchBox=useRef<HTMLInputElement>(null);
 // Counting back from now keeps "today" correct when the app stays open past midnight.
 const day=shiftDay(dayKey(),-daysBack),isToday=daysBack===0,onDay=(key:string)=>s.foods.filter(x=>dayKey(x.occurredAt)===key),entries=onDay(day),before=onDay(shiftDay(day,-1));
 const drinks=s.water.filter(x=>dayKey(x.occurredAt)===day).sort((x,y)=>y.occurredAt.localeCompare(x.occurredAt));
 const targets=nutritionTargets(a.workout,a.profile,s.settings),savedMeals=s.savedMeals.filter(x=>!isMealPlan(x)),{products:results,guess}=lookup(query,[...typicalFoods,...s.products,...remote]);
 const recent=newestFirst(s.foods).filter((x,i,all)=>all.findIndex(y=>y.name===x.name)===i).slice(0,6);
 /** Logs land on the day being viewed: the real time today, midday on an earlier day. */
 const stamp=()=>isToday?now():new Date(`${day}T12:00`).toISOString(),target=meal??(isToday?mealForHour():'Lunch');
 async function run(fn:()=>Promise<void>,failure:string){if(busy)return;setBusy(true);setMessage('');try{await fn()}catch{setMessage(failure)}finally{setBusy(false)}}
 async function copy(rows:FoodEntry[],into?:MealName){for(const e of rows)await a.save('food',{...e,id:uid(),meal:into??e.meal,occurredAt:stamp()});a.notify(rows.length===1?`${rows[0].name} logged.`:`${rows.length} foods logged.`)}
 async function addWater(ml:number){await a.save('water',{id:uid(),ml,occurredAt:stamp()} as {id:string});a.notify(`${ml} ml of water added.`)}
 const addTo=(name:MealName)=>{setMeal(name);searchBox.current?.scrollIntoView({block:'center'});searchBox.current?.focus({preventScroll:true})};
 const finished=()=>{setProduct(null);setManual(false);setQuery('');setMeal(null)};
 const searchOnline=()=>run(async()=>{const rows=await a.food.searchRemote(query);setRemote(rows);setMessage(rows.length?`${rows.length} online results. Check the label before logging.`:'Nothing found online. Try another word, or enter the label yourself.')},'Online search is unavailable. Foods on this device still work.');
 const findBarcode=async(code:string)=>{const p=await a.food.lookupBarcode(code,[...s.products,...a.food.starterFoods]);if(p){setProduct(p);setMessage('')}else setMessage('That barcode is not available. Enter the nutrition label yourself.')};

 return <>
  <div className="page-intro compact-intro food-intro"><h1>Food</h1><button className="primary" onClick={()=>setPhoto('')}><Camera size={19}/>Scan a meal</button></div>
  <div className="segmented page-tabs" role="group" aria-label="Food view">{([['diary','Diary'],['plan','Meal plan']] as const).map(([id,title])=><button key={id} aria-pressed={view===id} onClick={()=>setView(id)}>{title}</button>)}</div>
  {view==='diary'&&<div className="day-nav"><button className="icon-button" aria-label="Previous day" onClick={()=>setDaysBack(daysBack+1)}><ChevronLeft size={20}/></button><strong>{isToday?'Today':new Date(`${day}T12:00`).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</strong><button className="icon-button" aria-label="Next day" disabled={isToday} onClick={()=>setDaysBack(daysBack-1)}><ChevronRight size={20}/></button></div>}
  <NutritionSummary totals={a.food.totals(view==='diary'?entries:s.foods.filter(x=>today(x.occurredAt)))} targets={targets} title={view==='plan'||isToday?undefined:'Energy that day'}/>
  {view==='plan'?<MealPlanner/>:<div className="two-col food-entry-layout">
   <div className="stack"><Card className="food-search-card"><SectionTitle title={`Add to ${target.toLowerCase()}`}/>
    <div className="search"><Search size={18}/><input ref={searchBox} type="search" enterKeyHint="search" aria-label="Search food" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rice, eggs, roti, latte…"/></div>
    {message&&<Notice>{message}</Notice>}
    {query.trim()?<div className="food-results">{!results.length&&<p className="muted">Nothing on this device matches “{query.trim()}”.</p>}{guess&&<p className="muted">No exact match for “{query.trim()}”. Did you mean one of these?</p>}{results.slice(0,remote.length?40:12).map(p=><button className="list-button" key={p.id} onClick={()=>setProduct(p)}><span><strong>{p.name}</strong><small>{Math.round(p.per100g.kcal)} kcal · {rounded(p.per100g.protein)} g protein per 100 g · {sourceLabel(p)}</small></span><Plus size={18}/></button>)}<div className="button-row"><button disabled={busy||query.trim().length<2} onClick={()=>void searchOnline()}>{busy?'Searching…':'Search online'}</button><button onClick={()=>setManual(true)}><Plus size={16}/>Enter a label</button></div></div>
    :<>{recent.length>0&&<><h3>Log again</h3><ul className="recent-foods">{recent.slice(0,moreRecent?undefined:3).map(e=><li key={e.id}><button className="list-button" onClick={()=>setEdit({...e,id:uid(),meal:target,occurredAt:stamp(),confidence:e.confidence==='weighed'?'manual':e.confidence})}><span>{e.name}<small>{rounded(e.grams)} g · {Math.round(e.nutrients.kcal)} kcal</small></span></button><button className="icon-button" disabled={busy} aria-label={`Log ${e.name} again`} onClick={()=>void run(()=>copy([{...e,confidence:e.confidence==='weighed'?'manual':e.confidence}],target).then(()=>setMeal(null)),'That food could not be saved. Try again.')}><Plus size={18}/></button></li>)}</ul>{recent.length>3&&<button className="text-button" aria-expanded={moreRecent} onClick={()=>setMoreRecent(!moreRecent)}>{moreRecent?'Show fewer':`${recent.length-3} more`}</button>}</>}
     {savedMeals.length>0&&<details><summary>Saved meals ({savedMeals.length})</summary>{savedMeals.map(m=><div className="detail-row" key={m.id}><span>{m.name}</span><button disabled={busy} onClick={()=>void run(()=>copy(m.entries),'Some foods could not be saved. Check the diary before trying again.')}>Log meal</button></div>)}</details>}
     <details><summary><ScanBarcode size={18}/>Barcode or nutrition label</summary><BarcodeCapture onCode={findBarcode}/><AsyncForm label="Find barcode" onSubmit={f=>findBarcode(str(f,'barcode'))}><Field label="Barcode digits"><input name="barcode" inputMode="numeric" pattern="[0-9]{8,14}" required/></Field></AsyncForm><button className="secondary full label-entry" onClick={()=>setManual(true)}><Plus size={16}/>Enter a nutrition label</button><p className="fine-print">Products you have used before work offline. Camera scanning depends on your phone; digits always work.</p></details></>}
   </Card></div>
   <div className="stack"><Card><SectionTitle title="Diary"/>{meals.map(name=>{const rows=entries.filter(e=>e.meal===name),old=before.filter(e=>e.meal===name);return <div className="meal-section" key={name}><div className="detail-row"><h3>{name}{rows.length>0&&<small> {Math.round(a.food.totals(rows).kcal)} kcal</small>}</h3><button className="text-button" aria-label={`Add to ${name}`} onClick={()=>addTo(name)}><Plus size={16}/>Add</button></div>
     {rows.map(e=><button key={e.id} className="list-button" onClick={()=>setEdit(e)}><span>{e.name}<small>{rounded(e.grams)} g · {Math.round(e.nutrients.protein)} g protein{e.confidence==='manual'?'':` · ${e.confidence}`}</small></span><strong>{Math.round(e.nutrients.kcal)}</strong></button>)}
     {!rows.length&&old.length>0&&<button className="repeat-meal" disabled={busy} onClick={()=>void run(()=>copy(old),'Some foods could not be saved. Check the diary before trying again.')}><RotateCcw size={16}/>Same as {isToday?'yesterday':'the day before'}<small>{Math.round(a.food.totals(old).kcal)} kcal</small></button>}</div>})}
     {entries.length>0&&<details><summary>Save this day as a meal</summary><AsyncForm label="Save meal" onSubmit={async f=>{await a.save('saved_meal',{id:uid(),name:str(f,'name'),entries} as {id:string});a.notify('Saved. Find it under Add food.')}}><Field label="Meal name"><input name="name" required maxLength={100}/></Field></AsyncForm></details>}</Card>
    {entries.length>0&&<Card><SectionTitle title="Beyond the macros"/>{(['fiber','sugar','sodiumMg'] as const).map(n=><div className="detail-row" key={n}><span>{n==='sodiumMg'?'Sodium':n==='fiber'?'Fiber':'Sugar'}</span><strong>{rounded(a.food.totals(entries)[n])} {n==='sodiumMg'?'mg':'g'}</strong></div>)}<div className="detail-row"><span>Fruit and vegetable servings</span><strong>{rounded(entries.reduce((n,e)=>n+e.fruitVegServings,0))}</strong></div><p className="fine-print">One serving is 80 g of fruit or vegetables. Mixed foods may not be counted.</p></Card>}
    <Card><SectionTitle title="Water" aside={drinks.length>0&&<button className="text-button" disabled={busy} onClick={()=>void run(async()=>{await a.data.remove('water',drinks[0].id,a.scope);await a.refresh();a.notify(`${drinks[0].ml} ml of water removed.`)},'Water could not be changed. Try again.')}>Undo last</button>}/><p className="muted"><strong>{(drinks.reduce((n,x)=>n+x.ml,0)/1000).toFixed(2)} L</strong> {isToday?'today':'that day'}</p><div className="serving-chips water-chips" role="group" aria-label="Add water">{[250,330,500,750].map(ml=><button key={ml} disabled={busy} onClick={()=>void run(()=>addWater(ml),'Water could not be saved. Try again.')}>+{ml}<small>ml</small></button>)}</div><details><summary>Another amount</summary><AsyncForm label="Add water" onSubmit={f=>addWater(num(f,'ml'))}><Field label="Water · ml"><input name="ml" type="number" inputMode="numeric" required min="1" max="5000"/></Field></AsyncForm></details></Card>
    {s.photos.length>0&&<Card><SectionTitle title="Photo queue"/>{s.photos.map(p=><button className="list-button" key={p.id} onClick={()=>setPhoto(p.id)}><span>{shortDate(p.createdAt)}<small>{p.hint||'Meal photo'}</small></span><span className="badge">{p.status.replaceAll('_',' ')}</span></button>)}</Card>}</div></div>}
  {product&&<Modal title={product.name} onClose={()=>setProduct(null)}><PortionForm product={product} grams={query.trim()?typedGrams(product,splitQuantity(query)):undefined} meal={target} at={stamp()} onDone={finished}/></Modal>}
  {manual&&<Modal title="From your nutrition label" onClose={()=>setManual(false)}><ManualFood meal={target} at={stamp()} onDone={finished}/></Modal>}
  {edit&&<EditEntry entry={edit} onDone={()=>{setEdit(null);setMeal(null)}} onError={setMessage}/>}
  {photo!==null&&<Modal title="A closer look at your meal" onClose={()=>setPhoto(null)}><PhotoReview key={photo||'new'} initialJobId={photo||undefined} onDone={()=>setPhoto(null)}/></Modal>}
 </>;
}

export function MealFields({entry,meal,at}:{entry?:FoodEntry;meal?:MealName;at?:string}){return <div className="form-grid"><Field label="Meal"><select name="meal" defaultValue={entry?.meal??meal??mealForHour()}>{meals.map(m=><option key={m}>{m}</option>)}</select></Field><Field label="Date & time"><input name="date" type="datetime-local" defaultValue={localDateTime(entry?.occurredAt??at)} required/></Field></div>}

/** Serving buttons fill the grams, and the totals follow so there is nothing to work out. */
function GramPicker({product,initial,scale}:{product:Pick<FoodProduct,'id'>;initial:number;scale:(grams:number)=>FoodEntry['nutrients']}){
 const [grams,setGrams]=useState(String(rounded(initial))),value=Number(grams)||0,n=scale(value);
 const step=(by:number)=>setGrams(String(Math.max(1,Math.min(5000,rounded(value+by)))));
 return <><div className="portion-total" aria-live="polite"><strong>{Math.round(n.kcal)}<small>kcal</small></strong><span>{Math.round(n.protein)} g protein</span><span>{Math.round(n.carbs)} g carbs</span><span>{Math.round(n.fat)} g fat</span></div>
  <div className="serving-chips" role="group" aria-label="Servings">{servingsFor(product).map(x=><button type="button" key={x.label} aria-pressed={value===x.grams} onClick={()=>setGrams(String(x.grams))}>{x.label}{!x.label.endsWith(' g')&&<small>{x.grams} g</small>}</button>)}</div>
  <div className="field"><span>Portion · grams</span><div className="workout-stepper"><button type="button" className="stepper-button" aria-label="10 grams less" disabled={value<=1} onClick={()=>step(-10)}>−</button><input aria-label="Portion in grams" name="grams" type="number" inputMode="decimal" min="0.1" max="5000" step="0.1" required value={grams} onChange={e=>setGrams(e.target.value)}/><button type="button" className="stepper-button" aria-label="10 grams more" onClick={()=>step(10)}>+</button></div></div></>;
}
function PortionForm({product,grams,meal,at,onDone}:{product:FoodProduct;grams?:number;meal:MealName;at:string;onDone:()=>void}){
 const a=useApp(),last=newestFirst(a.snapshot.foods).find(x=>x.productId===product.id),scale=(grams:number)=>Object.fromEntries(nutrients.map(n=>[n,product.per100g[n]*grams/100])) as FoodEntry['nutrients'];
 return <AsyncForm label="Log food" onSubmit={async f=>{await a.save('product',product);const entry=a.food.portion(product,num(f,'grams'),str(f,'meal') as MealName,dateFromInput(str(f,'date')));entry.confidence=isTypical(product)?'estimated':f.has('weighed')?'weighed':'manual';await a.save('food',entry);a.notify(`${product.name} logged.`);onDone()}}>
  <GramPicker product={product} initial={grams??last?.grams??servingsFor(product)[1]?.grams??servingsFor(product)[0].grams} scale={scale}/><MealFields meal={meal} at={at}/>
  <details><summary>Nutrition details</summary><div className="nutrient-grid">{nutrients.map(n=><div key={n}><strong>{rounded(product.per100g[n])}</strong><small>{nutrientLabel[n]} per 100 g</small></div>)}</div>{isTypical(product)?<p className="fine-print">Rounded typical values. Your brand or recipe will differ, so this is saved as an estimate.</p>:<><label className="check"><input type="checkbox" name="weighed"/>I weighed this portion</label><p className="fine-print">{product.source} · {product.sourceId}. Check that the product and cooking state match.</p></>}</details></AsyncForm>;
}
function EditEntry({entry,onDone,onError}:{entry:FoodEntry;onDone:()=>void;onError:(message:string)=>void}){
 const a=useApp(),exists=a.snapshot.foods.some(e=>e.id===entry.id),scale=(grams:number)=>Object.fromEntries(nutrients.map(n=>[n,entry.nutrients[n]*grams/entry.grams])) as FoodEntry['nutrients'];
 return <Modal title={exists?'Edit food':'Log again'} onClose={onDone}><AsyncForm label={exists?'Save changes':'Log food'} onSubmit={async f=>{const grams=num(f,'grams');await a.save('food',FoodEntrySchema.parse({...entry,name:str(f,'name'),grams,meal:str(f,'meal'),occurredAt:dateFromInput(str(f,'date')),nutrients:scale(grams),fruitVegServings:entry.fruitVegServings*grams/entry.grams}));a.notify(exists?'Changes saved.':`${str(f,'name')} logged.`);onDone()}}>
  <Field label="Food name"><input name="name" defaultValue={entry.name} required/></Field><GramPicker product={{id:entry.productId??entry.id}} initial={entry.grams} scale={scale}/><MealFields entry={entry}/></AsyncForm>
  {exists&&<button className="danger-button full" onClick={async()=>{try{await a.discard('food',entry,'Food removed.')}catch{onError('That food could not be removed.')}onDone()}}>Remove from diary</button>}</Modal>;
}
function ManualFood({meal,at,onDone}:{meal:MealName;at:string;onDone:()=>void}){const a=useApp();return <AsyncForm label="Save food & log portion" onSubmit={async f=>{const p=FoodProductSchema.parse({id:uid(),name:str(f,'name'),per100g:Object.fromEntries(nutrients.map(n=>[n,num(f,n)])),source:'manual',sourceId:'nutrition-label',updatedAt:now()});await a.save('product',p);await a.save('food',a.food.portion(p,num(f,'grams'),str(f,'meal') as MealName,dateFromInput(str(f,'date'))));a.notify(`${p.name} logged.`);onDone()}}><Field label="Food name"><input name="name" required maxLength={120}/></Field><p className="muted">Copy each value per 100 g from the label. Use 0 only when the label says so.</p><div className="form-grid">{nutrients.map(n=><Field key={n} label={nutrientLabel[n]}><input type="number" inputMode="decimal" name={n} min="0" step="0.1" required/></Field>)}</div><Field label="Your portion · grams"><input name="grams" type="number" inputMode="decimal" min="0.1" max="5000" step="0.1" required/></Field><MealFields meal={meal} at={at}/></AsyncForm>}
