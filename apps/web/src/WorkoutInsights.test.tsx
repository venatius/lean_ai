import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { EquipmentProfileSchema } from '@lean/shared';
import { isCriticalWarning, loadLabel, PlanInsights, readableTitle, warningText } from './WorkoutInsights';
const equipment=EquipmentProfileSchema.parse({id:'HOME',name:'Home',dumbbellMinKg:2,dumbbellMaxKg:8,dumbbellStepKg:1,equipment:[],benchInclines:false});
describe('workout presentation',()=>{
 it('keeps fractional volume and human muscle labels without universal advice',()=>{const text=warningText('side_delts: approximately 0.5 equivalent weekly sets; review the 10–20 target with this schedule/inventory without editing.',equipment);expect(text).toContain('Side delts: about 0.5 weekly sets');expect(text).not.toMatch(/side_delts|10–20|Adding one/);});
 it('keeps exclusions and feasibility visible instead of collapsing them',()=>{expect(isCriticalWarning('No feasible horizontal pull exercise in this inventory and exclusion list.')).toBe(true);expect(isCriticalWarning('Only explicit exclude:exercise:id entries are enforced.')).toBe(true);const html=renderToStaticMarkup(<PlanInsights warnings={['No feasible exercise','Deload: lower volume']} equipment={equipment}/>);expect(html).not.toContain('No feasible');expect(html).toContain('Why this plan');expect(html).not.toContain('open=""');});
 it('uses configured limits and distinguishes bodyweight from unset load',()=>{expect(warningText('Home limits: quads',equipment)).toContain('8 kg per hand');expect(loadLabel(0,'per_dumbbell')).toBe('Choose load');expect(loadLabel(0,'bodyweight')).toBe('Bodyweight');expect(['full_body 1','full body 2','upper lower 1','upper lower 4','ppl 3','My own day'].map(readableTitle)).toEqual(['Full body A','Full body B','Upper body','Lower body','Leg day','My own day']);});
});
