import homeShot from './shots/home-800.webp';
import workoutShot from './shots/workout-800.webp';
import foodShot from './shots/food-800.webp';
import bodyShot from './shots/body-800.webp';
import coachShot from './shots/coach-800.webp';
import loggerShot from './shots/logger-800.webp';
const variants=import.meta.glob('./shots/*.{avif,webp}',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
function capture(name:string,src:string,width:number,height:number){return {src,width,height,...Object.fromEntries(['avif','webp'].map(format=>[format,[400,800,1200].map(size=>`${variants[`./shots/${name}-${size}.${format}`]} ${size}w`).join(', ')]))}}
export const shots={plan:capture('workout',workoutShot,393,873),logger:capture('logger',loggerShot,393,873),muscle:capture('body',bodyShot,393,873),meal:capture('food',foodShot,393,873),analytics:capture('home',homeShot,393,873),coach:capture('coach',coachShot,393,873)};
