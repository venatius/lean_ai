import { afterEach, describe, expect, it, vi } from 'vitest';
import { food, createFood, normalizeOFF, normalizeUSDA, validateBarcode, resolveVisionHints, hiddenCalorieQuestions, reviewVision, parseGramHints, portionWithFruitVegetableFraction } from './index';
import { createUSDASearch } from '../edge/usda';
import type { VisionResult } from '@lean/shared';
const off=()=>({code:'3017620422003',product_name:'Synthetic test product',last_modified_t:1700000000,nutriments:{'energy-kcal_100g':100,proteins_100g:2,carbohydrates_100g:15,fat_100g:4,fiber_100g:3,sugars_100g:5,sodium_100g:.1}});
const usda=()=>({fdcId:123,description:'Synthetic raw food',dataType:'SR Legacy',publicationDate:'2019-04-01',foodNutrients:[{nutrientId:1008,value:100,unitName:'KCAL'},{nutrientId:1003,value:2,unitName:'G'},{nutrientId:1005,value:15,unitName:'G'},{nutrientId:1004,value:4,unitName:'G'},{nutrientId:1079,value:3,unitName:'G'},{nutrientId:2000,value:5,unitName:'G'},{nutrientId:1093,value:100,unitName:'MG'}]});
const vision=(name='apple',cookingMethod='raw'):VisionResult=>({items:[{name,estimatedGrams:200,cookingMethod,confidence:.6}],questions:[]});
const fetchJSON=(body:unknown)=>vi.fn(async()=>new Response(JSON.stringify(body),{status:200})) as unknown as typeof fetch;
afterEach(()=>vi.unstubAllGlobals());
describe('database math and conservative grounding',()=>{
 it('scales every nutrient and sums without rounding drift',()=>{
  const p=normalizeOFF(off())!;const e=food.portion(p,250,'Lunch','2026-10-12T00:00:00Z');
  expect(e.nutrients).toEqual({kcal:250,protein:5,carbs:37.5,fat:10,fiber:7.5,sugar:12.5,sodiumMg:250});
  expect(food.totals([e,e]).sodiumMg).toBe(500);expect(e.confidence).toBe('manual');
 });
 it('computes explicitly tagged whole fruit/veg servings as 80g; mixed foods excluded',()=>{
  expect(food.portion(food.starterFoods[0],160,'Snack').fruitVegServings).toBe(2);
  expect(food.portion(food.starterFoods.at(-1)!,160,'Snack').fruitVegServings).toBe(0);
 });
 it('rejects invalid portions, dates, meals and nutrient values',()=>{
  for(const g of [0,-1,NaN,Infinity,5001])expect(()=>food.portion(food.starterFoods[0],g,'Lunch')).toThrow();
  expect(()=>food.portion(food.starterFoods[0],10,'Lunch','bad')).toThrow();
 });
 it('supports local starter/cache search and returns copies',()=>{
  const p=normalizeOFF(off())!;expect(food.search('synthetic',[p])).toHaveLength(1);
  expect(food.search('spin')).toHaveLength(1);expect(food.search('chicken salad')).toHaveLength(0);
  food.search('apple')[0].per100g.kcal=999;expect(food.search('apple')[0].per100g.kcal).toBe(52);
 });
 it('matches identities exactly, never wrong substring or incompatible cooking',()=>{
  expect(food.matchVision(vision(),food.starterFoods)[0].product?.id).toBe('usda:171688');
  for(const name of ['pineapple','apple pie','chicken salad','rice'])expect(food.matchVision(vision(name),food.starterFoods)[0].product).toBeNull();
  expect(food.matchVision(vision('apple','baked'),food.starterFoods)[0].product).toBeNull();
  expect(food.matchVision(vision(),[food.starterFoods[0],food.starterFoods[0]])[0].product).toBeNull();
 });
 it('learns per-food correction using displayed grams and validates factors',()=>{
  const factor=food.correctionFactor(200,250);expect(factor).toBe(1.25);
  expect(food.matchVision(vision(),food.starterFoods,{'usda:171688':factor})[0].grams).toBe(250);
  expect(food.correctionFactor(250,300,factor)).toBe(1.5);
  expect(()=>food.correctionFactor(0,100)).toThrow();expect(()=>food.matchVision(vision(),food.starterFoods,{'usda:171688':NaN})).toThrow();
 });
 it('explicit gram hints override model and questions never add hidden calories',()=>{
  const result=resolveVisionHints(vision(),[{name:'apple',grams:123}]);expect(result.items[0].estimatedGrams).toBe(123);
  const extra=resolveVisionHints(result,[{name:'olive oil',grams:12,cookingMethod:'none'}]);expect(extra.items).toHaveLength(2);
  expect(hiddenCalorieQuestions(vision('salad','fried'))).toHaveLength(2);expect(vision().items).toHaveLength(1);
  expect(reviewVision(vision(),food.starterFoods,{'usda:171688':2},[{name:'apple',grams:123}])[0].grams).toBe(123);
  expect(parseGramHints('123g apple, 2 eggs; olive oil 12 grams')).toEqual({hints:[{name:'apple',grams:123},{name:'olive oil',grams:12}],needsReview:['2 eggs']});
  expect(portionWithFruitVegetableFraction(food.starterFoods.at(-1)!,200,'Lunch',.4).fruitVegServings).toBe(1);
 });
});
describe('remote normalization and failures',()=>{
 it('normalizes OFF sodium grams and fallback salt/kJ units',()=>{
  expect(normalizeOFF(off())?.per100g.sodiumMg).toBe(100);
  const p=off();delete (p.nutriments as Record<string,unknown>).sodium_100g;delete (p.nutriments as Record<string,unknown>)['energy-kcal_100g'];
  Object.assign(p.nutriments,{'energy-kj_100g':418.4,salt_100g:.25});expect(normalizeOFF(p)?.per100g.kcal).toBeCloseTo(100);expect(normalizeOFF(p)?.per100g.sodiumMg).toBe(100);
 });
 it('rejects missing, negative, NaN and string nutrients rather than guessing',()=>{
  for(const key of Object.keys(off().nutriments))for(const bad of [undefined,-1,'10',NaN,Infinity]){const p=off();Object.assign(p.nutriments,{[key]:bad});expect(normalizeOFF(p)).toBeNull();}
  expect(normalizeOFF({...off(),nutrition_data_per:'100ml'})).toBeNull();expect(normalizeOFF({...off(),last_modified_t:'bad'})).toBeNull();
  const invalid=off();Object.assign(invalid.nutriments,{'energy-kcal_100g':-1,'energy-kj_100g':418.4,sodium_100g:'bad',salt_100g:.25});expect(normalizeOFF(invalid)).toBeNull();
 });
 it('normalizes USDA search/detail; rejects absent units, branded/partial records',()=>{
  expect(normalizeUSDA(usda())?.per100g).toEqual(normalizeOFF(off())?.per100g);
  const p=usda();expect(normalizeUSDA({...p,foodNutrients:p.foodNutrients.map(n=>({amount:n.value,nutrient:{id:n.nutrientId,unitName:n.unitName}}))})).not.toBeNull();
  expect(normalizeUSDA({...p,dataType:'Branded'})).toBeNull();expect(normalizeUSDA({...p,foodNutrients:p.foodNutrients.slice(1)})).toBeNull();
  expect(normalizeUSDA({...p,foodNutrients:p.foodNutrients.map(n=>({...n,unitName:'bad'}))})).toBeNull();
 });
 it('accepts USDA search publishedDate while retaining date and nutrient validation',async()=>{
  const search={...usda(),publicationDate:undefined,publishedDate:'2019-04-01'};
  expect(normalizeUSDA(search)?.updatedAt).toBe('2019-04-01T00:00:00.000Z');
  expect(normalizeUSDA({...search,publishedDate:'invalid'})).toBeNull();
  expect(normalizeUSDA({...search,foodNutrients:search.foodNutrients.slice(1)})).toBeNull();
  const service=createFood({usdaSearch:async()=>[search],fetcher:fetchJSON({products:[]})});
  expect(await service.searchRemote('banana')).toHaveLength(1);
 });
 it('validates GTIN check digits without network requests for bad codes',async()=>{
  for(const code of ['3017620422003','96385074','012345678905','10012345000017'])expect(validateBarcode(code)).toBe(true);
  const fetcher=fetchJSON({status:1,product:off()});expect(await food.lookupBarcode('3017620422004',[],fetcher)).toBeNull();expect(fetcher).not.toHaveBeenCalled();
 });
 it('uses barcode cache offline; unknown barcode returns null without request',async()=>{
  vi.stubGlobal('navigator',{onLine:false});const fetcher=fetchJSON({status:1,product:off()});const p=normalizeOFF(off())!;
  expect(await food.lookupBarcode(p.barcode!,[p],fetcher)).toEqual(p);expect(await food.lookupBarcode(p.barcode!,[],fetcher)).toBeNull();expect(fetcher).not.toHaveBeenCalled();
 });
 it('checks response barcode identity and failure states',async()=>{
  expect(await food.lookupBarcode('3017620422003',[],fetchJSON({status:1,product:off()}))).not.toBeNull();
  expect(await food.lookupBarcode('96385074',[],fetchJSON({status:1,product:off()}))).toBeNull();
  expect(await food.lookupBarcode('96385074',[],fetchJSON({status:0}))).toBeNull();
  expect(await food.lookupBarcode('96385074',[],vi.fn(async()=>{throw new Error('offline');}) as typeof fetch)).toBeNull();
 });
 it('combines validated USDA and OFF results; ignores malformed responses',async()=>{
  const service=createFood({usdaSearch:async()=>[usda(),{}],fetcher:fetchJSON({products:[off(),{}]})});expect(await service.searchRemote('food')).toHaveLength(2);
  expect(await createFood({fetcher:fetchJSON({products:{bad:true}})}).searchRemote('food')).toEqual([]);
 });
 it('server adapter uses fixed USDA endpoint with bounded search and no key in output',async()=>{
  const fetcher=fetchJSON({foods:[usda()]});const search=createUSDASearch('synthetic-test-only',fetcher);expect(await search('food')).toEqual([usda()]);
  expect(String(vi.mocked(fetcher).mock.calls[0][0])).toContain('api.nal.usda.gov/fdc/v1/foods/search');expect(()=>createUSDASearch('')).toThrow();
 });
});
describe('photo pipeline harness (synthetic canvas, not real browser codec)',()=>{
 function harness(encode=true){
  const close=vi.fn(),drawImage=vi.fn(),fillRect=vi.fn();
  const canvas={width:0,height:0,getContext:()=>({drawImage,fillRect,fillStyle:''}),toBlob:(callback:(blob:Blob|null)=>void,type:string)=>callback(encode?new Blob(['new-pixel-data'],{type}):null)};
  vi.stubGlobal('HTMLImageElement',class {});vi.stubGlobal('createImageBitmap',vi.fn(async()=>({width:1600,height:1200,close})));vi.stubGlobal('document',{createElement:()=>canvas});return {canvas,close,drawImage};
 }
 it('redraws at 768 longest side, hashes new encoded pixels and releases decoder',async()=>{
  const {canvas,close,drawImage}=harness();const input=new Blob(['original EXIF GPS'],{type:'image/jpeg'});const result=await food.preparePhoto(input);
  expect([canvas.width,canvas.height]).toEqual([768,576]);expect(drawImage).toHaveBeenCalled();expect(await result.blob.text()).toBe('new-pixel-data');expect(result.hash).toMatch(/^[a-f0-9]{64}$/);expect(close).toHaveBeenCalled();
  expect((await food.preparePhoto(input)).hash).toBe(result.hash);
 });
 it('rejects unsupported formats and encoder failure; still releases decoder',async()=>{
  await expect(food.preparePhoto(new Blob(['bad'],{type:'text/plain'}))).rejects.toThrow();const {close}=harness(false);
  await expect(food.preparePhoto(new Blob(['photo'],{type:'image/jpeg'}))).rejects.toThrow('encoding');expect(close).toHaveBeenCalled();
 });
});
