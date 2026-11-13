// Server-only entry; never import into a browser bundle. The host owns authentication,
// owner allowlisting, rate limits, CORS and environment-secret injection.
export function createUSDASearch(apiKey:string,fetcher:typeof fetch=fetch,diagnostic:(code:string,status?:number,count?:number)=>void=()=>{}):(query:string)=>Promise<unknown[]> {
 if(!apiKey.trim())throw new Error('USDA server key is not configured');
 return async query=>{
  if(!query.trim() || query.length>200)throw new Error('Invalid USDA search');
  const url=new URL('https://api.nal.usda.gov/fdc/v1/foods/search');url.searchParams.set('api_key',apiKey);
  const response=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:query.trim(),pageSize:20,dataType:['SR Legacy','Foundation','Survey (FNDDS)']}),signal:AbortSignal.timeout(8000)});
  diagnostic('upstream_status',response.status);
  if(!response.ok)throw new Error('USDA search unavailable');
  const body=await response.json();if(!Array.isArray(body?.foods))throw new Error('Invalid USDA response');
  diagnostic('records_received',response.status,body.foods.length);
  return body.foods.slice(0,20);
 };
}
