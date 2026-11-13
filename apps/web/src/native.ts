import { Browser } from '@capacitor/browser';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { NativeSpeechPlugin } from '@lean/ai';
export const isNative=()=>Capacitor.isNativePlatform();
export const nativeSpeech=registerPlugin<NativeSpeechPlugin&{keepAwake:(options:{enabled:boolean})=>Promise<void>;saveText:(options:{content:string;filename:string;format:'json'|'csv'})=>Promise<{saved:boolean}>}>('LeanNative');
export async function haptic(){if(isNative())await Haptics.impact({style:ImpactStyle.Light});else navigator.vibrate?.(20)}
export async function keepAwake(enabled:boolean){if(isNative())await nativeSpeech.keepAwake({enabled})}
export async function capturePhoto(){if(!isNative())return null;const photo=await Camera.getPhoto({quality:90,allowEditing:false,resultType:CameraResultType.Uri,source:CameraSource.Camera,saveToGallery:false});if(!photo.webPath)throw Error('Camera did not return a photo.');const blob=await (await fetch(photo.webPath)).blob();return new File([blob],'meal.jpg',{type:blob.type||'image/jpeg'})}
const restId=301;
export async function scheduleRest(end:number){if(!isNative())return;let permission=await LocalNotifications.checkPermissions();if(permission.display==='prompt')permission=await LocalNotifications.requestPermissions();if(permission.display!=='granted')throw Error('Rest timer is running, but notification permission is not granted.');await LocalNotifications.cancel({notifications:[{id:restId}]});await LocalNotifications.schedule({notifications:[{id:restId,title:'Rest complete',body:'Ready for your next set?',schedule:{at:new Date(end),allowWhileIdle:true}}]})}
export async function cancelRest(){if(isNative())await LocalNotifications.cancel({notifications:[{id:restId}]})}

let signInBrowserListener:{remove:()=>Promise<void>}|undefined;
export async function openGoogleSignIn(value:string) {
 const url=new URL(value);
 const local=url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname);
 // The data adapter separately validates this endpoint against its configured Supabase origin.
 if((url.protocol!=='https:'&&!local)||url.username||url.password||url.hash||!url.pathname.endsWith('/auth/v1/authorize')||url.searchParams.get('provider')!=='google'||url.searchParams.has('access_token')||url.searchParams.has('refresh_token'))throw Error('Invalid sign-in destination.');
 if(isNative()){await signInBrowserListener?.remove();signInBrowserListener=await Browser.addListener('browserFinished',()=>{void signInBrowserListener?.remove();signInBrowserListener=undefined;window.dispatchEvent(new CustomEvent('lean:notice',{detail:'Sign-in browser closed. If sign-in did not finish, retry on this device.'}))});try{await Browser.open({url:url.href})}catch(error){await signInBrowserListener?.remove();signInBrowserListener=undefined;throw error}}else window.location.assign(url.href);
}
export async function closeSignInBrowser(){if(isNative()){await signInBrowserListener?.remove();signInBrowserListener=undefined;await Browser.close().catch(()=>{})}}
