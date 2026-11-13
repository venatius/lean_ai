import type {EquipmentProfile,Profile,RecordKind,WorkoutPlan} from '@lean/shared';
/** Publish the onboarding profile only after its usable equipment/plan persist. */
export async function persistProfileSetup(save:<T extends {id:string}>(kind:RecordKind,value:T)=>Promise<void>,profile:Profile,equipment:EquipmentProfile[],plan?:WorkoutPlan){
 for(const item of equipment)await save('equipment',item);
 if(plan)await save('plan',plan);
 await save('profile',profile);
}
