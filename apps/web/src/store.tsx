import { createContext, useContext, type ReactNode } from 'react';
import type { Snapshot, Services } from './model';
import type { EquipmentProfile, Profile, Readiness, RecordKind, SyncStatus, WorkoutPlan } from '@lean/shared';
export type AppStore=Services&{snapshot:Snapshot;scope:string;profile:Profile;equipment:EquipmentProfile;plan?:WorkoutPlan;status:SyncStatus;save:<T extends {id:string}>(kind:RecordKind,value:T)=>Promise<void>;refresh:()=>Promise<void>;notify:(message:string,undo?:()=>Promise<void>)=>void;/** Removes one entry and offers to put it back. */discard:<T extends {id:string}>(kind:RecordKind,value:T,message:string,restored?:()=>Promise<void>)=>Promise<void>;switchEquipment:(id:'HOME'|'GYM')=>void;reviewReadiness:(readiness:Readiness)=>void;timer:{end:number|null;start:(seconds:number)=>void;stop:()=>void};};
const Context=createContext<AppStore|null>(null);
export function Store({value,children}:{value:AppStore;children:ReactNode}){return <Context.Provider value={value}>{children}</Context.Provider>}
export function useApp(){const value=useContext(Context);if(!value)throw Error('Lean context unavailable');return value;}
