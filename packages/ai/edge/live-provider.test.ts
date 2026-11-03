import {expect,it} from 'vitest';
import {configuredProvider,ProviderConfigSchema} from './providers';
import {createRouter,type StateStore} from './router';
import {createSupabaseState} from './state';
const admission={requestsPerMinute:1,requestsPerDay:10,maxDurationSeconds:600,freeTierVerified:true} as const;
const liveConfig={id:'gemini',model:'models/gemini-live-test',dailyCap:10,task:'voice_session',liveAdmission:admission} as const;
const request={id:'live-test',task:'voice_session',input:{summary:'bounded synthetic context'},neverSendPhotos:false} as const;
function state():StateStore{return {reserve:async()=>{throw Error('Live must not reserve text tokens')},outcome:async()=>{},cached:async()=>null,cache:async()=>{}};}
it('validates explicit Live admission config while preserving legacy text without enabling Live',()=>{
 expect(ProviderConfigSchema.parse(liveConfig).model).toBe('gemini-live-test');
 expect(ProviderConfigSchema.safeParse({...liveConfig,liveAdmission:undefined}).success).toBe(false);
 expect(ProviderConfigSchema.safeParse({...liveConfig,liveAdmission:{...admission,freeTierVerified:false}}).success).toBe(false);
 expect(ProviderConfigSchema.safeParse({...liveConfig,liveAdmission:{...admission,maxDurationSeconds:601}}).success).toBe(false);
 expect(ProviderConfigSchema.safeParse({...liveConfig,model:'models/models/gemini-live-test'}).success).toBe(false);
 const legacy={id:'gemini',model:'gemini-text-test',dailyCap:10,quotaLimits:[{key:'text',requestsPerDay:10}],liveModel:'old-live'} as const;
 expect(ProviderConfigSchema.safeParse(legacy).success).toBe(true);
 expect(configuredProvider({...legacy,quotaLimits:[...legacy.quotaLimits],key:'synthetic'}).tasks).not.toContain('voice_session');
 expect(ProviderConfigSchema.safeParse({...legacy,model:'gemini-native-audio-test'}).success).toBe(false);
 expect(ProviderConfigSchema.safeParse({id:'cloudflare',model:'@cf/meta/model',dailyCap:10,quotaLimits:[{key:'cf',requestsPerDay:10}]}).success).toBe(true);
});
it('uses canonical Live model in selection, response and token constraints without text quota accounting',async()=>{
 let body:Record<string,unknown>|undefined;let calls=0;const reservations:unknown[]=[];
 const provider=configuredProvider({...liveConfig,key:'synthetic'},async(_url,options)=>{calls++;body=JSON.parse(String(options?.body));return Response.json({name:'auth_tokens/synthetic'});});
 expect(provider.tasks).toEqual(['voice_session']);
 const store=state();store.reserveLive=async(...args)=>{reservations.push(args);return true;};
 const router=createRouter({store,providers:[provider]});
 expect((await router('owner',{...request,modelOrder:[{provider:'gemini',model:'gemini-text-test'}]})).ok).toBe(false);expect(calls).toBe(0);
 const response=await router('owner',{...request,modelOrder:[{provider:'gemini',model:'gemini-live-test'}]});
 expect(response.ok).toBe(true);if(response.ok){expect(response.model).toBe('gemini-live-test');expect(response.result).toMatchObject({model:'gemini-live-test'});}
 expect(reservations).toEqual([['owner','gemini:gemini-live-test',10,admission]]);
 expect(body).toMatchObject({uses:1,liveConnectConstraints:{model:'models/gemini-live-test',config:{responseModalities:['AUDIO']}}});
 await expect(provider.invoke({...request,task:'coach_text'},new AbortController().signal)).rejects.toThrow();expect(calls).toBe(1);
});
it('fails closed without a persistent Live admission store or when its owner lease is held',async()=>{
 let calls=0;const provider=configuredProvider({...liveConfig,key:'synthetic'},async()=>{calls++;return Response.json({name:'auth_tokens/synthetic'});});
 const store=state();expect((await createRouter({store,providers:[provider]})('owner',request)).ok).toBe(false);
 store.reserveLive=async()=>false;expect((await createRouter({store,providers:[provider]})('owner',request)).ok).toBe(false);expect(calls).toBe(0);
});
it('reserves Live admissions through the dedicated RPC and requires affirmative persistence',async()=>{
 const requests:{url:string;body:unknown}[]=[];
 const store=createSupabaseState('https://example.invalid','synthetic',async(url,options)=>{requests.push({url:String(url),body:JSON.parse(String(options?.body))});return Response.json(true);});
 await expect(store.reserveLive!('owner','gemini:live',10,admission)).resolves.toBe(true);
 expect(requests).toEqual([{url:'https://example.invalid/rest/v1/rpc/lean_reserve_live_admission',body:{p_user:'owner',p_identity:'gemini:live',p_daily_cap:10,p_requests_per_minute:1,p_requests_per_day:10,p_duration_seconds:600}}]);
 const empty=createSupabaseState('https://example.invalid','synthetic',async()=>new Response(null,{status:200}));await expect(empty.reserveLive!('owner','gemini:live',10,admission)).resolves.toBe(false);
});

it('keeps the new-session start window within a short credential expiration',async()=>{
 let body:{expireTime:string;newSessionExpireTime:string}|undefined;
 const provider=configuredProvider({...liveConfig,key:'synthetic',liveAdmission:{...admission,maxDurationSeconds:30}},async(_url,options)=>{body=JSON.parse(String(options?.body));return Response.json({name:'auth_tokens/synthetic'});});
 await provider.invoke(request,new AbortController().signal);expect(Date.parse(body!.newSessionExpireTime)).toBeLessThanOrEqual(Date.parse(body!.expireTime));
});
