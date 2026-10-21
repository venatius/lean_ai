import { useLayoutEffect, useRef } from 'react';
import { mountLanding } from './bootstrap';

// Compatibility wrapper for consumers that already host the landing in React.
export function Landing(){
 const root=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>root.current?mountLanding(root.current):undefined,[]);
 return <div ref={root}/>;
}
