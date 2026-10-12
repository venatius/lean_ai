import {expect,it,vi} from 'vitest';
import {callbackReceiver} from './callback';
it('redeems duplicate native launch/event receipts once and reports failures once',async()=>{
 const handle=vi.fn(async(url:string)=>{if(url.includes('bad'))throw Error('invalid');}),error=vi.fn();const receive=callbackReceiver(handle,error);
 await Promise.all([receive('app.lean.personal://auth/callback?code=synthetic'),receive('app.lean.personal://auth/callback?code=synthetic')]);
 expect(handle).toHaveBeenCalledTimes(1);expect(error).not.toHaveBeenCalled();
 await receive('app.lean.personal://auth/callback?code=bad');await receive('app.lean.personal://auth/callback?code=bad');expect(handle).toHaveBeenCalledTimes(2);expect(error).toHaveBeenCalledTimes(1);
});
