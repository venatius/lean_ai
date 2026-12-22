import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { Notice } from './ui';

type Recognition={lang:string;onresult:((event:{results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;onerror:(()=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void};
export function Dictation({onText}:{onText:(value:string)=>void}) {
 const [status,setStatus]=useState(''),[active,setActive]=useState(false);
 const recognition=useRef<Recognition|null>(null),epoch=useRef(0);
 function stop() {
  epoch.current++;
  const current=recognition.current;
  recognition.current=null;
  current?.abort();
  setActive(false);
 }
 useEffect(()=>{
  const pause=()=>{if(document.hidden)stop()};
  document.addEventListener('visibilitychange',pause);
  return()=>{document.removeEventListener('visibilitychange',pause);epoch.current++;recognition.current?.abort()};
 },[]);
 function start() {
  if(active){stop();return}
  const run=++epoch.current;
  try {
   const w=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition},Constructor=w.SpeechRecognition??w.webkitSpeechRecognition;
   if(!Constructor)throw Error('Browser dictation is unavailable here. Type your hint.');
   const r=new Constructor();recognition.current=r;r.lang='en-US';
   r.onresult=e=>{if(run!==epoch.current)return;const value=e.results[e.results.length-1];if(value?.isFinal)onText(value[0].transcript)};
   r.onerror=()=>{if(run!==epoch.current)return;setActive(false);setStatus('Speech permission or engine unavailable. Type your hint.')};
   r.onend=()=>{if(run===epoch.current){recognition.current=null;setActive(false)}};
   r.start();setActive(true);setStatus('Listening for your meal hint. Browser speech may require internet.');
  } catch(e) {stop();setStatus(e instanceof Error?e.message:'Dictation unavailable.')}
 }
 return <><button type="button" onClick={start}><Mic size={16}/>{active?'Stop dictation':'Speak a meal hint'}</button>{status&&<Notice>{status}</Notice>}</>;
}
