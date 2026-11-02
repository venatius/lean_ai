import { expect,it,vi } from 'vitest';
import { voiceLifecycle } from './voiceLifecycle';
it('disposes late captures after server close and finalizes only once',async()=>{const invalid=vi.fn(),stop=vi.fn();const call=voiceLifecycle(invalid);await call.close();call.add(stop);await Promise.resolve();expect(stop).toHaveBeenCalledOnce();await call.close();expect(invalid).toHaveBeenCalledOnce()});
it('continues cleanup when another resource rejects',async()=>{const stop=vi.fn();const call=voiceLifecycle(()=>{});call.add(()=>Promise.reject(Error('closed')));call.add(stop);await expect(call.close()).resolves.toBeUndefined();expect(stop).toHaveBeenCalledOnce()});
