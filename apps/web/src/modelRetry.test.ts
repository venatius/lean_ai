import { expect,it } from 'vitest';
import { retryModelOrder } from './modelRetry';
it('starts an explicit retry after the model that produced the last estimate',()=>{
 const order=[{provider:'gemini' as const,model:'a'},{provider:'gemini' as const,model:'b'},{provider:'groq' as const,model:'c'}];
 expect(retryModelOrder(order,'b',true)?.map(x=>x.model)).toEqual(['c','a','b']);
 expect(retryModelOrder(order,'b',false)).toBe(order);
 expect(order.map(x=>x.model)).toEqual(['a','b','c']);
 expect(retryModelOrder(undefined,'b',true)).toBeUndefined();
});
