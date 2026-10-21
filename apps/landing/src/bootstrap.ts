import markup from './reference-body.html?raw';
import { shots } from './landing-shots';
import { initializeLanding } from './interactions.js';
import './landing.css';

// Landing content paints without requiring the application or React runtime.
export function mountLanding(root:HTMLElement){
 root.innerHTML=markup;root.classList.add('lean-reference');document.documentElement.classList.add('js');
 let disposed=false,cleanupMap:(()=>void)|undefined;
 const cleanup=initializeLanding(shots,()=>import('./landing-plans').then(module=>module.plans));
 const map=root.querySelector<HTMLElement>('#map');
 const mountMap=async()=>{
  try{const module=await import('./landing-map');if(!disposed)cleanupMap=module.mountLandingMap(root)}
  catch{if(!disposed){const message=root.querySelector('#mText');if(message){message.textContent='The sample muscle map could not load. Reload the page to try again.';message.setAttribute('role','status')}}}
 };
 const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void mountMap()}},{rootMargin:'400px'});
 if(map)observer.observe(map);
 return()=>{disposed=true;observer.disconnect();cleanup();cleanupMap?.();root.classList.remove('lean-reference')};
}
