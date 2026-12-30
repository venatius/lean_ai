import { FoodEntrySchema, FoodProductSchema, NutrientsSchema, VisionResultSchema, type FoodAPI, type FoodEntry, type FoodProduct, type Nutrients, type VisionResult } from '@lean/shared';
import { starterFoods, fruitVegetableIds } from './starter';
import { normalizeOFF, normalizeUSDA, validateBarcode } from './normalize';
import { preparePhoto } from './photo';
import { servingsFor, typicalFruitVeg } from './typical';
export { isTypical, servingsFor, typicalFoods, type Serving } from './typical';
export { normalizeOFF, normalizeUSDA, validateBarcode, preparePhoto };
export { starterProvenance } from './starter';
const keys: (keyof Nutrients)[]=['kcal','protein','carbs','fat','fiber','sugar','sodiumMg'];
const clean=(s:string)=>s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const copy=(p:FoodProduct)=>({...p,per100g:{...p.per100g}});
export function portion(product:FoodProduct,grams:number,meal:FoodEntry['meal'],occurredAt=new Date().toISOString()):FoodEntry {
 const p=FoodProductSchema.parse(product);const nutrients={...p.per100g};
 for(const key of keys)nutrients[key]=p.per100g[key]*grams/100;
 return FoodEntrySchema.parse({id:crypto.randomUUID(),productId:p.id,name:p.name,grams,nutrients,meal,source:p.source,confidence:'manual',fruitVegServings:fruitVegetableIds.has(p.id)||typicalFruitVeg.has(p.id)?grams/80:0,occurredAt});
}
export function totals(entries:FoodEntry[]):Nutrients {
 const total:Nutrients={kcal:0,protein:0,carbs:0,fat:0,fiber:0,sugar:0,sodiumMg:0};
 for(const entry of entries){const e=FoodEntrySchema.parse(entry);for(const key of keys)total[key]+=e.nutrients[key];}return NutrientsSchema.parse(total);
}
const otherNames:Record<string,string[]>={coke:['cola'],pepsi:['cola'],soda:['cola'],chapati:['roti'],curd:['yogurt'],dahi:['yogurt'],yoghurt:['yogurt'],porridge:['oats'],oatmeal:['oats'],shrimp:['prawns'],mutton:['lamb'],mince:['mince'],chips:['crisps','fries'],crisps:['crisps'],daal:['dal'],dhal:['dal'],toast:['bread'],omelet:['omelette'],cookie:['biscuits'],cookies:['biscuits'],espresso:['coffee'],americano:['coffee'],capsicum:['peppers'],maggi:['noodles'],aubergine:['aubergine'],veg:['vegetables'],veggies:['vegetables']};
/** The word as typed, its singular, and other everyday names for it. */
function wordForms(word:string):string[]{
 const single=word.length>3&&/[^s]s$/.test(word)?word.replace(/ies$/,'y').replace(/(tomato|potato|mango)es$/,'$1').replace(/s$/,''):word;
 return [...new Set([word,single,...(otherNames[word]??otherNames[single]??[])])];
}
/** True when a food word starts with the typed word after fixing one wrong, missing, extra or swapped letter. */
function oneSlip(typed:string,word:string):boolean{
 for(const size of [typed.length-1,typed.length,typed.length+1]){
  const target=word.slice(0,size);if(target.length!==size||target[0]!==typed[0])continue;
  let i=0;while(i<typed.length&&i<target.length&&typed[i]===target[i])i++;
  const a=typed.slice(i),b=target.slice(i);
  if(a.slice(1)===b.slice(1)||a.slice(1)===b||a===b.slice(1)||a.length>1&&a[0]===b[1]&&a[1]===b[0]&&a.slice(2)===b.slice(2))return true;
 }
 return false;
}
const numbers:Record<string,number>={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,half:.5};
/** Splits "2 eggs" or "150 g chicken" into the food and how much of it was typed. */
export type Quantity={name:string;count?:number;grams?:number;unit?:string};
export function splitQuantity(query:string):Quantity{
 const text=query.trim().toLowerCase(),scale=(unit:string)=>/^(kg|l|lit)/.test(unit)?1000:1,weight='(\\d+(?:\\.\\d+)?)\\s*(kg|g|gm|grams?|ml|l|lit(?:er|re)s?)';
 const before=text.match(new RegExp(`^${weight}\\s+(?:of\\s+)?(.+)$`)),after=text.match(new RegExp(`^(.+?)\\s+${weight}$`));
 if(before)return {name:before[3],grams:+before[1]*scale(before[2])};
 if(after)return {name:after[1],grams:+after[2]*scale(after[3])};
 const count=text.match(/^(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|half)\s+(?:(tbsp|tsp|tablespoon|teaspoon|cup|slice|piece|bowl|glass|can|scoop|plate|serving|handful)(?:e?s)?\s+(?:of\s+)?)?(?:an?\s+)?(.+)$/);
 return count?{name:count[3],count:numbers[count[1]]??+count[1],...(count[2]?{unit:count[2].replace('tablespoon','tbsp').replace('teaspoon','tsp')}:{})}:{name:query};
}
const spoons:Record<string,number>={tbsp:15,tsp:5,glass:250};
/** One piece, for foods whose everyday serving is a handful, a cup or a bag. */
const pieces:Record<string,number>={black_coffee:240,latte:240,cappuccino:240,almonds:1.2,cashews:1.6,walnuts:4,mixed_nuts:1.5,peanuts:.8,raisins:.5,strawberries:12,grapes:5,berries:1.5,cherries:8,fries:5,crisps:2,mushrooms:18,tomato:120,peppers:120,prawns:12,lettuce:10,popcorn:.1,pineapple:80,watermelon:285};
/** A level cup, where the serving list uses bowls instead. */
const cups:Record<string,number>={oats:80,granola:110,cornflakes:30,muesli:85,almonds:140,cashews:135,walnuts:100,peanuts:145,mixed_nuts:140,raisins:145,popcorn:8,greens:30,lettuce:36,salad:50,yogurt:245,plain_yogurt:245,latte:240,cappuccino:240,lassi:240,black_coffee:240,cola:240,protein_shake:240,sugar:200};
/** Grams for a typed amount, from the food's own servings where they exist. Undefined when nothing was typed. */
export function typedGrams(product:Pick<FoodProduct,'id'>,{count,grams,unit}:Quantity):number|undefined{
 if(grams!==undefined)return grams>0&&grams<=5000?grams:undefined;if(count===undefined)return undefined;
 const servings=servingsFor(product),key=product.id.replace(/^typical:/,''),named=(test:RegExp)=>servings.find(x=>test.test(x.label.toLowerCase()));
 // Only a serving that is one whole thing can be counted. Otherwise leave the amount for the person to pick.
 const single=named(/^(whole|medium)\b/)??named(/^1( (piece|slice|naan|sandwich|can|skewer|scoop.*|large|small|medium))?$/);
 const one=unit&&unit!=='piece'?named(new RegExp(`^(1 )?${unit}\\b`))?.grams??(unit==='cup'?cups[key]:unit==='tbsp'||unit==='tsp'?spoons[unit]:unit==='glass'&&servings.some(x=>x.label==='1 cup'||x.label==='Glass')?spoons.glass:undefined):pieces[key]??single?.grams??(count<=2&&!unit?servings[0].grams:undefined);
 if(one===undefined)return undefined;
 const total=count*one;
 return total>0&&total<=(unit?5000:2000)?Math.round(total*10)/10:undefined;
}
/** What people almost always mean by one plain word. */
const usual:Record<string,string>={milk:'typical:milk',chicken:'typical:chicken',cheese:'typical:cheddar_cheese',beef:'typical:beef',nuts:'typical:mixed_nuts',salad:'typical:salad',peas:'typical:peas',soup:'typical:lentil_soup',beans:'typical:beans',cream:'typical:cream',onion:'typical:onion',corn:'typical:corn',peanuts:'typical:peanuts'};
/** Ranked matches, and whether they are only a guess at what was typed. */
export function lookup(query:string,cached:FoodProduct[]=[]):{products:FoodProduct[];guess:boolean} {
 const typed=find(query,cached),{name}=splitQuantity(query);
 return typed.products.length&&!typed.guess||name===query?typed:find(name,cached);
}
export const search=(query:string,cached:FoodProduct[]=[]):FoodProduct[]=>lookup(query,cached).products;
function find(query:string,cached:FoodProduct[]):{products:FoodProduct[];guess:boolean} {
 const q=clean(query);if(!q || q.length>200)return {products:[],guess:false};
 const foods=new Map(starterFoods.map(p=>[p.id,copy(p)]));
 for(const p of cached){const valid=FoodProductSchema.safeParse(p);if(valid.success)foods.set(p.id,copy(valid.data));}
 const tokens=q.split(' ');
 // "egg" should offer eggs before egg noodles, and foods named first before foods that only mention it.
 const forms=q.includes(' ')?[q]:wordForms(q);
 const rank=(p:FoodProduct)=>forms.some(f=>usual[f]===p.id)?-1:Math.min(...forms.map(f=>clean(p.name)===f||clean(p.name.split(',')[0])===f?0:clean(p.name).startsWith(f)||f.length>=4&&oneSlip(f,clean(p.name))?1:2));
 const groups=tokens.map(wordForms),all=[...foods.values()],words=new Map(all.map(p=>[p.id,clean(p.name.replace(/\b(no|without) \w+/gi,' ')).split(' ')]));
 const matching=(test:(word:string,form:string)=>boolean)=>all.filter(p=>groups.every(forms=>forms.some(form=>words.get(p.id)!.some(w=>test(w,form))))||p.barcode===query);
 let guess=false,found=matching((w,form)=>w.startsWith(form));
 // Only guess at a typo when nothing matches as typed.
 if(!found.length){found=matching((w,form)=>form.length>=4&&oneSlip(form,w));guess=found.length>0}
 return {products:found.sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name)),guess};
}
const aliases:Record<string,string>={apple:'usda:171688',apples:'usda:171688',banana:'usda:173944',bananas:'usda:173944',avocado:'usda:171705','raw spinach':'usda:168462',spinach:'usda:168462','hard boiled egg':'usda:173424','hard boiled eggs':'usda:173424',mango:'usda:169910','olive oil':'usda:171413','raw chicken breast':'usda:171077'};
export function matchVision(result:VisionResult,products:FoodProduct[],corrections:Record<string,number>={}):ReturnType<FoodAPI['matchVision']> {
 const vision=VisionResultSchema.parse(result);const valid=products.map(p=>FoodProductSchema.safeParse(p)).flatMap(p=>p.success?[p.data]:[]);
 return vision.items.map(item=>{
  const name=clean(item.name);const cooking=clean(item.cookingMethod);
  const exact=valid.filter(p=>clean(p.name)===name || p.id===aliases[name]);
  // Never map cooked chicken to raw chicken, or cooked produce to a raw record.
  const compatible=exact.filter(p=>!(/\braw\b/.test(clean(p.name)) && cooking && cooking!=='raw' && cooking!=='unknown' && cooking!=='none'));
  const product=compatible.length===1?compatible[0]:null;
  const factor=product?corrections[product.id]??1:1;
  if(!Number.isFinite(factor) || factor<=0 || factor>10)throw new Error('Invalid food correction factor');
  const grams=item.estimatedGrams*factor;
  if(grams>5000)throw new Error('Corrected portion exceeds 5000 g; review the quantity');
  return {item,product,grams};
 });
}
export function correctionFactor(estimatedGrams:number,actualGrams:number,previous=1):number {
 if(![estimatedGrams,actualGrams,previous].every(n=>Number.isFinite(n)&&n>0) || estimatedGrams>5000 || actualGrams>5000 || previous>10)throw new Error('Invalid correction measurements');
 // The estimate must be the displayed (already corrected) amount.
 return Math.min(10,Math.max(.1,previous*actualGrams/estimatedGrams));
}
export type FoodOptions={fetcher?:typeof fetch;usdaSearch?:(query:string)=>Promise<unknown[]>};
export function createFood(options:FoodOptions={}):FoodAPI {
 const defaultFetcher=options.fetcher ?? globalThis.fetch;
 return {
  starterFoods:starterFoods.map(copy),search,portion,totals,preparePhoto,matchVision,correctionFactor,
  async lookupBarcode(barcode,cached,fetcher=defaultFetcher) {
   if(!validateBarcode(barcode))return null;
   const hit=cached.find(p=>p.barcode===barcode && FoodProductSchema.safeParse(p).success);if(hit)return copy(hit);
   if(typeof navigator!=='undefined' && navigator.onLine===false)return null;
   try {const response=await fetcher(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=code,product_name,nutriments,last_modified_t,nutrition_data_per,no_nutrition_data`,{signal:AbortSignal.timeout(8000)});if(!response.ok)return null;
    const body=await response.json();if(body?.status!==1)return null;const product=normalizeOFF(body.product);return product?.barcode===barcode?product:null;
   } catch{return null;}
  },
  async searchRemote(query,fetcher=defaultFetcher) {
   const q=query.trim();if(!q || q.length>200 || (typeof navigator!=='undefined'&&navigator.onLine===false))return [];
   const results:FoodProduct[]=[];
   if(options.usdaSearch){try{const records=await options.usdaSearch(q);if(Array.isArray(records))for(const r of records){const p=normalizeUSDA(r);if(p)results.push(p);}}catch{/* Public packaged search remains available. */}}
   try {const url=`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,nutriments,last_modified_t,nutrition_data_per,no_nutrition_data`;
    const response=await fetcher(url,{signal:AbortSignal.timeout(8000)});if(response.ok){const body=await response.json();if(Array.isArray(body?.products))for(const r of body.products.slice(0,20)){const p=normalizeOFF(r);if(p)results.push(p);}}
   }catch{/* Unknown remote products are never fabricated. */}
   return [...new Map(results.map(p=>[p.id,p])).values()];
  },
 };
}
export const food:FoodAPI=createFood();
export type GramHint={name:string;grams:number;cookingMethod?:string};
/** Explicit reviewed gram hints replace matching model items; unmatched hints add an item. */
export function resolveVisionHints(result:VisionResult,hints:GramHint[]):VisionResult {
 const output=VisionResultSchema.parse(result);const items=output.items.map(i=>({...i}));
 const seen=new Set<string>();
 for(const hint of hints){const parsed=VisionResultSchema.parse({items:[{name:hint.name,estimatedGrams:hint.grams,cookingMethod:hint.cookingMethod??'unknown',confidence:1}],questions:[]}).items[0];
  const name=clean(hint.name);const key=aliases[name]??name;
  if(seen.has(key))throw new Error('Duplicate hint: combine quantities first');seen.add(key);
  const matches=items.map((i,index)=>({index,key:aliases[clean(i.name)]??clean(i.name)})).filter(i=>i.key===key);
  if(matches.length>1)throw new Error('Ambiguous hint: select an individual item');
  if(matches.length===1)items[matches[0].index]={...parsed,cookingMethod:hint.cookingMethod??items[matches[0].index].cookingMethod};else items.push(parsed);
 }return VisionResultSchema.parse({items,questions:output.questions});
}
/** Reviewed grams win even when a learned correction exists. */
export function reviewVision(result:VisionResult,products:FoodProduct[],corrections:Record<string,number>={},hints:GramHint[]=[]):ReturnType<FoodAPI['matchVision']> {
 const resolved=resolveVisionHints(result,hints);
 const adjusted=matchVision(resolved,products);
 return adjusted.map(row=>{
  const key=aliases[clean(row.item.name)]??clean(row.item.name);
  const hint=hints.find(h=>(aliases[clean(h.name)]??clean(h.name))===key);
  return hint?{...row,grams:hint.grams}:matchVision({items:[row.item],questions:[]},products,corrections)[0];
 });
}
/** Free-text/voice hints: only explicit grams are accepted; other units require review. */
export function parseGramHints(text:string):{hints:GramHint[];needsReview:string[]} {
 if(text.length>1000)throw new Error('Hint is too long');
 const hints:GramHint[]=[],needsReview:string[]=[];
 for(const part of text.split(/[;\n]+|,\s*(?=\d)/).map(s=>s.trim()).filter(Boolean)) {
  const match=part.match(/^(\d+(?:\.\d+)?)\s*(?:g|grams?)\s+(?:of\s+)?(.+)$/i) ?? part.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:g|grams?)$/i)?.map((v,i,a)=>i===1?a[2]:i===2?a[1]:v);
  if(!match){needsReview.push(part);continue;}
  const grams=Number(match[1]),name=match[2].trim();
  if(grams<=0 || grams>5000 || !name){needsReview.push(part);continue;}
  hints.push({name,grams});
 }return {hints,needsReview};
}
/** Explicitly reviewed ingredient fraction enables mixed/remote product serving estimates. */
export function portionWithFruitVegetableFraction(product:FoodProduct,grams:number,meal:FoodEntry['meal'],fraction:number,occurredAt?:string):FoodEntry {
 if(!Number.isFinite(fraction)||fraction<0||fraction>1)throw new Error('Fruit/vegetable fraction must be 0–1');
 return {...portion(product,grams,meal,occurredAt),fruitVegServings:grams*fraction/80};
}
/** Human questions only, never automatically invent oil or dressing quantities. */
export function hiddenCalorieQuestions(result:VisionResult):string[] {
 const vision=VisionResultSchema.parse(result);const questions=[...vision.questions];
 if(vision.items.some(i=>/fried|saute|sauté|roast|grill|bake/i.test(i.cookingMethod))&&!vision.items.some(i=>/oil|butter|ghee/i.test(i.name)))questions.push('Was oil, butter or ghee used? Add the amount in grams, or choose a reviewed serving estimate.');
 if(vision.items.some(i=>/salad/i.test(i.name))&&!vision.items.some(i=>/dressing|sauce/i.test(i.name)))questions.push('Was dressing or sauce added? Add its name and amount.');
 return [...new Set(questions)].slice(0,7);
}

export * from './meals';
