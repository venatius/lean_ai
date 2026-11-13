import type { ModelSelection } from '@lean/shared';
/** Prefer a configured alternative to the last result; preserve normal cache/order behavior. */
export function retryModelOrder(order:ModelSelection[]|undefined,lastModel:string|undefined,different:boolean){
 if(!different||!order?.length)return order;
 const index=order.findIndex(item=>item.model===lastModel);
 if(index<0)return [...order.slice(1),order[0]];
 return [...order.slice(index+1),...order.slice(0,index+1)];
}
