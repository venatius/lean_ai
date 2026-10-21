type PreviewPlan=Record<string,{rule:string;s:Record<string,[string,string,string,string[]][]>}>;
export function initializeLanding(shots: Record<string,string|{src:string;width:number;height:number;avif?:string;webp?:string}>,plan:PreviewPlan|(()=>Promise<PreviewPlan>)): () => void;
