import { FoodProductSchema, type FoodProduct } from '@lean/shared';

function object(value:unknown):Record<string,unknown>|null {
 return typeof value==='object' && value!==null && !Array.isArray(value) ? value as Record<string,unknown>:null;
}
function number(value:unknown,max:number):number|null {
 return typeof value==='number' && Number.isFinite(value) && value>=0 && value<=max?value:null;
}
function validProduct(value:unknown):FoodProduct|null {
 const parsed=FoodProductSchema.safeParse(value);return parsed.success?parsed.data:null;
}
export function validateBarcode(code:string):boolean {
 if(!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code))return false;
 const digits=[...code].map(Number);const check=digits.pop()!;
 return (10-digits.reverse().reduce((sum,n,i)=>sum+n*(i%2===0?3:1),0)%10)%10===check;
}
/** OFF fields suffixed _100g already use grams, regardless of label display unit. */
export function normalizeOFF(value:unknown):FoodProduct|null {
 const p=object(value);if(!p)return null;
 const n=object(p.nutriments);if(!n || typeof p.code!=='string' || !validateBarcode(p.code) || typeof p.product_name!=='string' || !p.product_name.trim())return null;
 // Per-100ml records require density, which the frozen contract cannot represent.
 if(p.nutrition_data_per==='100ml' || p.no_nutrition_data==='on')return null;
 if('energy-kcal_100g' in n && number(n['energy-kcal_100g'],1000)===null)return null;
 if('sodium_100g' in n && number(n.sodium_100g,100)===null)return null;
 const kcal=number(n['energy-kcal_100g'],1000) ?? (number(n['energy-kj_100g'],4184)!==null ? number(n['energy-kj_100g'],4184)!/4.184:null);
 const protein=number(n.proteins_100g,100),carbs=number(n.carbohydrates_100g,100),fat=number(n.fat_100g,100),fiber=number(n.fiber_100g,100),sugar=number(n.sugars_100g,100);
 const sodium=number(n.sodium_100g,100) ?? (number(n.salt_100g,250)!==null ? number(n.salt_100g,250)!/2.5:null);
 if([kcal,protein,carbs,fat,fiber,sugar,sodium].some(v=>v===null))return null;
 const modified=number(p.last_modified_t,Date.now()/1000+86400);if(modified===null)return null;
 return validProduct({id:`off:${p.code}`,name:p.product_name.trim().slice(0,200),barcode:p.code,source:'OpenFoodFacts',sourceId:p.code,updatedAt:new Date(modified*1000).toISOString(),per100g:{kcal,protein,carbs,fat,fiber,sugar,sodiumMg:sodium!*1000}});
}
const nutrientIds={kcal:1008,protein:1003,carbs:1005,fat:1004,fiber:1079,sugar:2000,sodiumMg:1093} as const;
const units={kcal:'KCAL',protein:'G',carbs:'G',fat:'G',fiber:'G',sugar:'G',sodiumMg:'MG'} as const;
/** Accept USDA search or detail records; amounts must be explicitly per 100g. */
export function normalizeUSDA(value:unknown):FoodProduct|null {
 const p=object(value);if(!p || typeof p.fdcId!=='number' || !Number.isSafeInteger(p.fdcId) || p.fdcId<=0 || typeof p.description!=='string' || !p.description.trim() || !Array.isArray(p.foodNutrients))return null;
 if(!['SR Legacy','Foundation','Survey (FNDDS)'].includes(String(p.dataType)))return null;
 const nutrients:Record<string,number>={};
 for(const [key,id] of Object.entries(nutrientIds)) {
  const row=p.foodNutrients.map(object).find(r=>r && (r.nutrientId===id || object(r.nutrient)?.id===id));
  if(!row)return null;
  const unit=row.unitName ?? object(row.nutrient)?.unitName;
  if(typeof unit!=='string' || unit.toUpperCase()!==units[key as keyof typeof units])return null;
  const amount=number(row.value ?? row.amount,key==='kcal'?1000:key==='sodiumMg'?100000:100);if(amount===null)return null;
  nutrients[key]=amount;
 }
 const published=p.publicationDate ?? p.publishedDate;
 const date=typeof published==='string'?new Date(published):null;
 if(!date || !Number.isFinite(date.getTime()))return null;
 return validProduct({id:`usda:${p.fdcId}`,name:p.description.trim().slice(0,200),source:'USDA',sourceId:String(p.fdcId),updatedAt:date.toISOString(),per100g:nutrients});
}
