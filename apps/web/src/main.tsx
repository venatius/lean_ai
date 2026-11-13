import '@lean/shared/tokens.css';

const root=document.getElementById('root')!;
const appRoute=new URL(location.href).searchParams.has('app');
let cleanup:(()=>void)|undefined,disposed=false;
const entry=appRoute
 ?import('./AppEntry').then(module=>module.mountApp)
 :import('../../landing/src/bootstrap').then(module=>module.mountLanding);
void entry.then(mount=>{if(!disposed)cleanup=mount(root)}).catch(()=>{
 if(disposed)return;
 const message=document.createElement('p');message.setAttribute('role','alert');message.textContent='Lean could not load. Check your connection and reload the page.';root.replaceChildren(message);
});
if(import.meta.hot)import.meta.hot.dispose(()=>{disposed=true;cleanup?.()});
