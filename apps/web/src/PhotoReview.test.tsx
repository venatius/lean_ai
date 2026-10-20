import {it,expect} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {PhotoReview} from './PhotoReview';
import {Store,type AppStore} from './store';
import {emptySnapshot} from './model';
import {food} from '@lean/food';
import type {PhotoJob} from '@lean/shared';
it('opens the selected saved photo result directly including already analyzed photos',()=>{
 const initialJob:PhotoJob={id:'selected-photo',blob:new Blob(['synthetic']),imageHash:'synthetic',hint:'100 g banana',status:'analyzed',createdAt:'2026-10-15T12:00:00.000Z',model:'synthetic-reviewed-model',result:{items:[{name:'Banana',estimatedGrams:100,cookingMethod:'raw',confidence:.9}],questions:[]}};
 const store={snapshot:{...structuredClone(emptySnapshot),photos:[initialJob],foods:[{...food.portion(food.starterFoods[0],85,'Lunch'),photoId:initialJob.id}]},food} as unknown as AppStore;
 const html=renderToStaticMarkup(createElement(Store,{value:store,children:createElement(PhotoReview,{initialJobId:initialJob.id,onDone:()=>{}})}));
 expect(html).toContain('synthetic-reviewed-model');expect(html).toContain('Banana');expect(html).toContain('This photo was already reviewed.');expect(html).not.toContain('Approve &amp; log reviewed foods');expect(html).not.toContain('Choose or take a meal photo');expect(html).toContain('85');expect(html).not.toContain('Try another model');
});
it('opens a selected unreviewed result with explicit approval instead of another upload',()=>{
 const job:PhotoJob={id:'review-photo',blob:new Blob(['synthetic']),imageHash:'synthetic',hint:'',status:'needs_review',createdAt:'2026-10-15T12:00:00.000Z',model:'synthetic',result:{items:[{name:'Banana',estimatedGrams:100,cookingMethod:'raw',confidence:.9}],questions:[]}};
 const other:PhotoJob={...job,id:'other-photo',result:{items:[{name:'Other meal',estimatedGrams:200,cookingMethod:'raw',confidence:.9}],questions:[]}};
 const store={snapshot:{...structuredClone(emptySnapshot),photos:[other,job]},food} as unknown as AppStore;
 const html=renderToStaticMarkup(createElement(Store,{value:store,children:createElement(PhotoReview,{initialJobId:job.id,onDone:()=>{}})}));
 expect(html).toContain('Review meal totals');expect(html).not.toContain('Approve &amp; log reviewed foods');expect(html).toContain('Banana');expect(html).not.toContain('Other meal');expect(html).not.toContain('Choose or take a meal photo');
});
it('keeps empty vision results saved and offers manual/retry without zero-food approval',()=>{
 const job:PhotoJob={id:'empty-photo',blob:new Blob(['synthetic']),imageHash:'synthetic',hint:'',status:'needs_review',createdAt:'2026-10-15T12:00:00.000Z',model:'synthetic',result:{items:[],questions:[]}};
 const store={snapshot:{...structuredClone(emptySnapshot),photos:[job]},food} as unknown as AppStore;
 const html=renderToStaticMarkup(createElement(Store,{value:store,children:createElement(PhotoReview,{initialJobId:job.id,onDone:()=>{}})}));
 expect(html).toContain('No foods were identified');expect(html).toContain('Continue with manual logging');expect(html).toContain('Try another model');expect(html).not.toContain('Approve &amp; log reviewed foods');
});

