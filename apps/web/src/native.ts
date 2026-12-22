/** Browser capability adapters. Native source is retained separately as history. */
let wakeLock: WakeLockSentinel | undefined;
let wakeRequested = false;
let wakeGeneration = 0;
let visibilityInstalled = false;
const hidden = () => document.visibilityState === 'hidden';
async function acquireWakeLock() {
 const generation = ++wakeGeneration;
 if (!wakeRequested || hidden() || !navigator.wakeLock) return;
 if (wakeLock && !wakeLock.released) return;
 const acquired = await navigator.wakeLock.request('screen');
 if (!wakeRequested || generation !== wakeGeneration || document.visibilityState === 'hidden') {
  await acquired.release();
  return;
 }
 wakeLock = acquired;
 acquired.addEventListener('release', () => { if (wakeLock === acquired) wakeLock = undefined; });
}
export async function haptic() { navigator.vibrate?.(20); }
export async function keepAwake(enabled: boolean) {
 wakeRequested = enabled;
 if (!visibilityInstalled) {
  visibilityInstalled = true;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void acquireWakeLock().catch(() => {}); });
 }
 if (!enabled) {
  wakeGeneration++;
  const current = wakeLock;
  wakeLock = undefined;
  await current?.release();
  return;
 }
 await acquireWakeLock();
}
/** The app owns the persisted in-page countdown; browsers cannot guarantee background alarms. */
export async function scheduleRest(end: number) { void end; /* No background notification permission is requested. */ }
export async function cancelRest() { /* The app clears its in-page countdown. */ }
export async function openGoogleSignIn(value: string) {
 const url = new URL(value);
 const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
 // The data adapter separately validates against the configured Supabase origin.
 if ((url.protocol !== 'https:' && !local) || url.username || url.password || url.hash || !url.pathname.endsWith('/auth/v1/authorize') || url.searchParams.get('provider') !== 'google' || url.searchParams.has('access_token') || url.searchParams.has('refresh_token')) throw Error('Invalid sign-in destination.');
 window.location.assign(url.href);
}
export async function closeSignInBrowser() { /* Sign-in returns in this browser tab. */ }
