
const historyBudget=160000;
const historyLimit=20;
const isObj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
export function readHistory(input:unknown):string[]{
  if(!Array.isArray(input))return [];
  const out:string[]=[];
  for(const item of input.slice(-historyLimit)){
    if(!isObj(item)||!Array.isArray(item.layers)||!Array.isArray(item.creative)||!isObj(item.background)||typeof item.frame!=='string')continue;
    out.push(JSON.stringify(item));
  }
  return out;
}
export function packHistory(past:string[],future:string[]){
  let left=historyBudget;
  const pack=(items:string[])=>{
    const out:unknown[]=[];
    for(const value of items.slice(-historyLimit).reverse()){
      const bytes=new TextEncoder().encode(value).length;
      if(bytes>left)break;
      try{out.unshift(JSON.parse(value));left-=bytes;}catch{break;}
    }
    return out;
  };
  const p=pack(past),f=pack(future);return {past:p,future:f};
}
