import type { Food, Meal } from './model';
// Curated starter references per 100 g; source and edits remain visible.
export const foods:Food[]=[
 {id:'egg',name:'Egg, whole, cooked',kcal:155,protein:12.6,carbs:1.1,fat:10.6,fiber:0,sugar:1.1,sodium:124,source:'USDA reference, per 100 g'},
 {id:'chicken',name:'Chicken breast, cooked',kcal:165,protein:31,carbs:0,fat:3.6,fiber:0,sugar:0,sodium:74,source:'USDA reference, per 100 g'},
 {id:'rice',name:'White rice, cooked',kcal:130,protein:2.7,carbs:28.2,fat:.3,fiber:.4,sugar:.1,sodium:1,source:'USDA reference, per 100 g'},
 {id:'oats',name:'Oats, dry',kcal:389,protein:16.9,carbs:66.3,fat:6.9,fiber:10.6,sugar:0,sodium:2,source:'USDA reference, per 100 g'},
 {id:'banana',name:'Banana',kcal:89,protein:1.1,carbs:22.8,fat:.3,fiber:2.6,sugar:12.2,sodium:1,source:'USDA reference, per 100 g'},
 {id:'yogurt',name:'Greek yogurt, plain nonfat',kcal:59,protein:10.2,carbs:3.6,fat:.4,fiber:0,sugar:3.2,sodium:36,source:'USDA reference, per 100 g'},
 {id:'oil',name:'Olive oil',kcal:884,protein:0,carbs:0,fat:100,fiber:0,sugar:0,sodium:2,source:'USDA reference, per 100 g'},
 {id:'apple',name:'Apple with skin',kcal:52,protein:.3,carbs:13.8,fat:.2,fiber:2.4,sugar:10.4,sodium:1,source:'USDA reference, per 100 g'},
 {id:'salmon',name:'Salmon, cooked',kcal:206,protein:22.1,carbs:0,fat:12.4,fiber:0,sugar:0,sodium:61,source:'USDA reference, per 100 g'},
 {id:'broccoli',name:'Broccoli, cooked',kcal:35,protein:2.4,carbs:7.2,fat:.4,fiber:3.3,sugar:1.4,sodium:41,source:'USDA reference, per 100 g'},
 {id:'milk',name:'Milk, whole',kcal:61,protein:3.2,carbs:4.8,fat:3.3,fiber:0,sugar:5.1,sodium:43,source:'USDA reference, per 100 g'},
 {id:'lentils',name:'Lentils, cooked',kcal:116,protein:9,carbs:20.1,fat:.4,fiber:7.9,sugar:1.8,sodium:2,source:'USDA reference, per 100 g'}
];
export function portion(food:Food,grams:number,meal='Lunch'):Meal{if(!Number.isFinite(grams)||grams<=0||grams>5000)throw Error('Enter a portion between 1 and 5,000 g.');const f=grams/100;return {foodId:food.id,name:food.name,grams,meal,source:food.source,kcal:food.kcal*f,protein:food.protein*f,carbs:food.carbs*f,fat:food.fat*f,fiber:food.fiber*f,sugar:food.sugar*f,sodium:food.sodium*f};}
export function sumMeals(meals:Meal[]){return meals.reduce((a,m)=>({kcal:a.kcal+m.kcal,protein:a.protein+m.protein,carbs:a.carbs+m.carbs,fat:a.fat+m.fat,fiber:a.fiber+m.fiber,sugar:a.sugar+m.sugar,sodium:a.sodium+m.sodium}),{kcal:0,protein:0,carbs:0,fat:0,fiber:0,sugar:0,sodium:0});}
