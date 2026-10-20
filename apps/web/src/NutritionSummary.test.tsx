import {expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {NutritionSummary} from './NutritionSummary';
it('shows real over-target energy and accessible macro amounts rather than hiding overage',()=>{
 const html=renderToStaticMarkup(<NutritionSummary totals={{kcal:2200,protein:160,carbs:180,fat:70}} targets={{kcal:2000,protein:140,carbs:200,fat:60}}/>);
 expect(html).toContain('over target');expect(html).toContain('200');expect(html).toContain('protein: 160 of 140 grams, over target');
});
it('renders missing targets without non-finite progress widths',()=>{
 const html=renderToStaticMarkup(<NutritionSummary totals={{kcal:0,protein:0,carbs:0,fat:0}} targets={{kcal:0,protein:0,carbs:0,fat:0}}/>);
 expect(html).not.toMatch(/NaN|Infinity/);expect(html).toContain('protein: 0 of 0 grams');
});
