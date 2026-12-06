export const storageKey='tabby.chat.v1';

export function loadChat(storage?:Pick<Storage,'getItem'>){
  try {
    const saved=JSON.parse((storage??sessionStorage).getItem(storageKey)??'null');
    if(Array.isArray(saved?.rows))return {rows:saved.rows.map((row:any)=>{
      if(row.step?.status==='working')return {...row,step:{...row.step,status:'waiting',detail:'The page closed during this step.'}};
      if(row.terms){
        const hash=typeof row.hash==='string'&&/^0x[0-9a-f]{64}$/i.test(row.hash)?row.hash:null;
        return {id:row.id,system:true,text:hash?'An earlier payment has a saved transaction.':'This earlier bill review has closed.',
          ...(hash?{receiptHash:hash}:{})};
      }
      return row;
    })};
  }catch{ /* Chat also works when tab storage is unavailable. */ }
  return {rows:[] as any[]};
}
