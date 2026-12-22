import { afterEach, expect, it, vi } from 'vitest';
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules()});
it('does not require optional wake lock or vibration capabilities',async()=>{
 vi.stubGlobal('navigator',{});vi.stubGlobal('document',{visibilityState:'visible',addEventListener:vi.fn()});const browser=await import('./native');await browser.keepAwake(true);await browser.haptic();await browser.keepAwake(false);await browser.scheduleRest(Date.now()+1000);await browser.cancelRest();
});
it('releases a late wake lock if the workout ends before permission returns',async()=>{
 let resolve!:(value:WakeLockSentinel)=>void;const release=vi.fn(async()=>{});vi.stubGlobal('navigator',{wakeLock:{request:()=>new Promise<WakeLockSentinel>(done=>{resolve=done})}});vi.stubGlobal('document',{visibilityState:'visible',addEventListener:vi.fn()});const browser=await import('./native');const acquiring=browser.keepAwake(true);await browser.keepAwake(false);resolve({release} as unknown as WakeLockSentinel);await acquiring;expect(release).toHaveBeenCalledOnce();
});
it('rejects credential-bearing or non-authorize sign-in destinations before navigation',async()=>{
 const assign=vi.fn();vi.stubGlobal('window',{location:{assign}});const {openGoogleSignIn}=await import('./native');for(const url of ['https://example.com/other?provider=google','https://example.com/auth/v1/authorize?provider=google&access_token=secret','https://user:password@example.com/auth/v1/authorize?provider=google'])await expect(openGoogleSignIn(url)).rejects.toThrow('Invalid sign-in destination');expect(assign).not.toHaveBeenCalled();await openGoogleSignIn('https://example.com/auth/v1/authorize?provider=google');expect(assign).toHaveBeenCalledOnce();
});
it('reacquires a released screen lock when the page returns to the foreground',async()=>{
 const listeners:Record<string,()=>void>={};let releaseEvent=()=>{};const sentinel={released:false,release:vi.fn(async()=>{}),addEventListener:(_name:string,listener:()=>void)=>{releaseEvent=listener}};const request=vi.fn(async()=>sentinel);const doc={visibilityState:'visible',addEventListener:(name:string,listener:()=>void)=>{listeners[name]=listener}};vi.stubGlobal('navigator',{wakeLock:{request}});vi.stubGlobal('document',doc);const browser=await import('./native');await browser.keepAwake(true);expect(request).toHaveBeenCalledOnce();sentinel.released=true;releaseEvent();doc.visibilityState='hidden';listeners.visibilitychange();expect(request).toHaveBeenCalledOnce();sentinel.released=false;doc.visibilityState='visible';listeners.visibilitychange();await vi.waitFor(()=>expect(request).toHaveBeenCalledTimes(2));await browser.keepAwake(false);expect(sentinel.release).toHaveBeenCalledOnce();
});
