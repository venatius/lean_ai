import {AIResponseSchema,VisionResultSchema,CoachResultSchema,type AIRequest,type AIResponse} from '../../shared/src/index.ts';
export function validateResponse(request:AIRequest,value:unknown):AIResponse {
 const r=AIResponseSchema.safeParse(value); if (!r.success||r.data.task!==request.task) return {ok:false,task:request.task,code:'invalid',message:'Invalid AI response'};
 if(r.data.ok) { const result=r.data.result; const valid=request.task==='food_vision'?VisionResultSchema.safeParse(result).success:request.task==='coach_text'?CoachResultSchema.safeParse(result).success:request.task==='voice_session'?('token' in result&&result.token.startsWith('auth_tokens/')&&result.model.length>0&&Date.parse(result.expiresAt)>Date.now()&&Date.parse(result.expiresAt)<=Date.now()+11*60000):('text' in result); if(!valid)return {ok:false,task:request.task,code:'invalid',message:'Invalid task response'}; }
 return r.data;
}
