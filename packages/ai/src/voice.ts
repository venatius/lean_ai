import {VoiceToolSchema,type AIAPI,type VoiceTool} from '@lean/shared';
export type VoiceEvents={audio:(base64:string,mimeType:string)=>void;interrupted:()=>void;proposal:(tool:VoiceTool)=>void;text:(text:string)=>void;error:(message:string)=>void;state:(state:'connecting'|'listening'|'closed')=>void};
export type VoiceConnection={sendPCM:(base64:string,sampleRate?:number)=>void;sendText:(text:string)=>void;close:()=>void};
/** Audio must be PCM16 mono. No transcript or tool invocation is persisted automatically. */
export async function connectLive(ai:AIAPI,events:VoiceEvents,options:{summary?:string;socket?:(url:string)=>WebSocket}={}):Promise<VoiceConnection|null>{
 const credential=await ai.run({id:crypto.randomUUID(),task:'voice_session',input:{summary:options.summary},neverSendPhotos:false});
 if(!credential.ok||!('token'in credential.result)){events.error('Live voice unavailable; use on-device speech or text');return null;}
 const c=credential.result;if(!c.token.startsWith('auth_tokens/')||!c.model||!Number.isFinite(Date.parse(c.expiresAt))||Date.parse(c.expiresAt)<=Date.now()){events.error('Voice credential invalid or expired');return null;}
 events.state('connecting');let ready=false;let closed=false;
 const ws=(options.socket??(url=>new WebSocket(url)))(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(c.token)}`);
 const handshake=setTimeout(()=>{if(!ready&&!closed){events.error('Live voice setup timed out; use local speech or text');ws.close();}},8000);
 const expiry=setTimeout(()=>{if(!closed){events.error('Voice session expired; start a new call or use local speech');ws.close();}},Math.max(1,Date.parse(c.expiresAt)-Date.now()));
 const clearTimers=()=>{clearTimeout(handshake);clearTimeout(expiry);};
 const send=(value:unknown)=>{if(!closed&&ws.readyState===1)ws.send(JSON.stringify(value));};
 ws.onopen=()=>send({setup:{model:`models/${c.model}`,generationConfig:{responseModalities:['AUDIO']},inputAudioTranscription:{},outputAudioTranscription:{},systemInstruction:{parts:[{text:'You are Lean coach. Never claim to save or change records. Offer proposed actions for explicit review. Do not infer unspecified food portions or set weights. Compact context: '+(options.summary??'No context provided')}]},tools:[{functionDeclarations:[{name:'propose_action',description:'Propose a Lean action for user review; never executes writes',parameters:{type:'OBJECT',properties:{command:{type:'STRING',description:'JSON encoded Lean VoiceTool'}},required:['command']}}]}]}});
 ws.onmessage=async(event)=>{try{if(closed)return;const raw=typeof event.data==='string'?event.data:event.data instanceof Blob?await event.data.text():'';if(closed)return;const message=JSON.parse(raw);if(message.setupComplete){ready=true;clearTimeout(handshake);events.state('listening');}
 if(message.serverContent?.interrupted)events.interrupted();
 for(const part of message.serverContent?.modelTurn?.parts??[]){if(part.inlineData?.data)events.audio(part.inlineData.data,part.inlineData.mimeType??'audio/pcm;rate=24000');if(part.text)events.text(part.text);}
 if(message.serverContent?.outputTranscription?.text)events.text(message.serverContent.outputTranscription.text);
 for(const call of message.toolCall?.functionCalls??[]){let accepted=false;if(call.name==='propose_action'){try{const parsed=VoiceToolSchema.safeParse(JSON.parse(call.args?.command??''));if(parsed.success&&parsed.data.type!=='unknown'){events.proposal(parsed.data);accepted=true;}}catch{}}
 send({toolResponse:{functionResponses:[{id:call.id,name:call.name,response:{status:accepted?'proposed_for_review':'invalid',executed:false}}]}});}
 }catch{events.error('Invalid voice message');}};
 ws.onerror=()=>{clearTimers();events.error('Live voice disconnected; use local speech or text');ws.close();};ws.onclose=()=>{clearTimers();closed=true;ready=false;events.interrupted();events.state('closed');};
 return {sendPCM(base64,sampleRate=16000){if(ready)send({realtimeInput:{audio:{mimeType:`audio/pcm;rate=${sampleRate}`,data:base64}}});},sendText(text){if(ready)send({clientContent:{turns:[{role:'user',parts:[{text}]}],turnComplete:true}});},close(){clearTimers();closed=true;ready=false;ws.close();events.interrupted();events.state('closed');}};
}
/** Browser PCM bridge; native Android adapters may provide PCM directly instead. */
export async function capturePCM(send:(base64:string,sampleRate:number)=>void):Promise<()=>Promise<void>>{
 const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}});
 let context:AudioContext|undefined;let source:MediaStreamAudioSourceNode|undefined;let processor:ScriptProcessorNode|undefined;let muted:GainNode|undefined;
 const stop=async()=>{if(processor)processor.onaudioprocess=null;for(const node of [processor,source,muted])try{node?.disconnect();}catch{/* Setup may have failed before connection. */}stream.getTracks().forEach(t=>t.stop());if(context&&context.state!=='closed')await context.close();};
 try {
 context=new AudioContext({sampleRate:16000});await context.resume();source=context.createMediaStreamSource(stream);processor=context.createScriptProcessor(2048,1,1);muted=context.createGain();muted.gain.value=0;
 processor.onaudioprocess=event=>{const values=event.inputBuffer.getChannelData(0);const bytes=new Uint8Array(values.length*2);const view=new DataView(bytes.buffer);values.forEach((value,i)=>view.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(value*32767))),true));let binary='';for(const b of bytes)binary+=String.fromCharCode(b);send(btoa(binary),context!.sampleRate);};source.connect(processor);processor.connect(muted);muted.connect(context.destination);
 return stop;
 }catch(error){await stop().catch(()=>{});throw error;}
}
export function createPCMPlayer(){let context:AudioContext|undefined;let next=0;let generation=0;let sources:AudioBufferSourceNode[]=[];
 return {async play(base64:string,mimeType='audio/pcm;rate=24000'){const turn=generation;const active=context??=new AudioContext();await active.resume();if(turn!==generation||context!==active)return;const rate=Number(mimeType.match(/rate=(\d+)/)?.[1]??24000);const binary=atob(base64);const bytes=Uint8Array.from(binary,x=>x.charCodeAt(0));const view=new DataView(bytes.buffer);const buffer=active.createBuffer(1,Math.floor(bytes.length/2),rate);const channel=buffer.getChannelData(0);for(let i=0;i<channel.length;i++)channel[i]=view.getInt16(i*2,true)/32768;const source=active.createBufferSource();source.buffer=buffer;source.connect(active.destination);sources.push(source);source.onended=()=>{sources=sources.filter(s=>s!==source);};next=Math.max(next,active.currentTime);source.start(next);next+=buffer.duration;},interrupt(){generation++;for(const source of sources){try{source.stop();}catch{}}sources=[];next=0;},async close(){this.interrupt();const active=context;context=undefined;await active?.close();}};
}
