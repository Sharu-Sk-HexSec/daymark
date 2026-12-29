// This store is deliberately separate from Goal and from the Firebase clients.
export type StudyPdf={uid:string;goal:string;step:string;id:string;name:string;blob:Blob};
export async function preparePdf(uid:string,goal:string,step:string,file:File):Promise<StudyPdf>{
 const header=await file.slice(0,1024).text();
 if(!/\.pdf$/i.test(file.name)||!header.includes("%PDF-"))throw Error("Select a valid PDF file.");
 return {uid,goal,step,id:crypto.randomUUID(),name:file.name,blob:file.slice(0,file.size,"application/pdf")};
}
async function transact<T>(mode:IDBTransactionMode,action:(store:IDBObjectStore)=>IDBRequest<T>){
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open("daymark-study",1);
  req.onupgradeneeded=()=>{
   const store=req.result.createObjectStore("pdfs",{keyPath:["uid","id"]});
   store.createIndex("owner","uid");
  };
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>resolve(req.result);
 });
 try{
  return await new Promise<T>((resolve,reject)=>{
   const tx=db.transaction("pdfs",mode);
   tx.onabort=()=>reject(tx.error);
   try{
    const request=action(tx.objectStore("pdfs"));
    tx.oncomplete=()=>resolve(request.result);
   }catch(error){tx.abort();reject(error)}
  });
 }finally{db.close()}
}
export function listPdfs(uid:string):Promise<StudyPdf[]>{
 return transact("readonly",store=>store.index("owner").getAll(uid));
}
export function savePdfs(uid:string,files:StudyPdf[]){
 if(files.some(f=>f.uid!==uid))throw Error("Account changed");
 return transact("readwrite",store=>{
  for(const file of files)store.put(file);
  return store.count();
 });
}
export function removePdf(uid:string,id:string){
 return transact("readwrite",store=>store.delete([uid,id]));
}
