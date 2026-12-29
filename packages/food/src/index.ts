import { FoodEntrySchema, FoodProductSchema, NutrientsSchema, VisionResultSchema, type FoodAPI, type FoodEntry, type FoodProduct, type Nutrients, type VisionResult } from '@lean/shared';
import { starterFoods, fruitVegetableIds } from './starter';
import { normalizeOFF, normalizeUSDA, validateBarcode } from './normalize';
import { preparePhoto } from './photo';
import { typicalFruitVeg } from './typical';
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
export function search(query:string,cached:FoodProduct[]=[]):FoodProduct[] {
 const q=clean(query);if(!q || q.length>200)return [];
 const foods=new Map(starterFoods.map(p=>[p.id,copy(p)]));
 for(const p of cached){const valid=FoodProductSchema.safeParse(p);if(valid.success)foods.set(p.id,copy(valid.data));}
 const tokens=q.split(' ');
 // "egg" should offer eggs before egg noodles, and foods named first before foods that only mention it.
 const rank=(p:FoodProduct)=>clean(p.name)===q||clean(p.name.split(',')[0])===q?0:clean(p.name).startsWith(q)?1:2;
 return [...foods.values()].filter(p=>tokens.every(t=>clean(p.name).split(' ').some(w=>w.startsWith(t))) || p.barcode===query).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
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
