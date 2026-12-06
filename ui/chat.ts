export const storageKey='tabby.chat.v1';

export function loadChat(){
  try {
    const saved=JSON.parse(sessionStorage.getItem(storageKey)??'null');
    if(Array.isArray(saved?.rows))return {rows:saved.rows.map((row:any)=>{
      if(row.step?.status==='working')return {...row,step:{...row.step,status:'waiting',detail:'The page closed during this step.'}};
      if(row.terms&&!row.terms.ticket&&!row.answer)return {...row,answer:'This earlier preview has closed.'};
      return row;
    })};
  }catch{ /* Chat also works when tab storage is unavailable. */ }
  return {rows:[] as any[]};
}
