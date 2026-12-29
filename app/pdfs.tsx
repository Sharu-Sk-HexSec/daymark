import {useEffect,useState} from "react";
import {Download,FileText,X} from "lucide-react";
import {type StudyPdf,listPdfs,removePdf,savePdfs} from "../lib/pdfs";

export function useStudyFiles(uid:string){
 const [files,setFiles]=useState<StudyPdf[]>([]);
 const [retry,setRetry]=useState<StudyPdf[]>([]);
 const [error,warn]=useState("");
 const [working,work]=useState(false);
 async function refresh(){
  try{setFiles(await listPdfs(uid))}
  catch{warn("Can’t access study PDFs. Allow site storage in this browser and reload.")}
 }
 useEffect(()=>{
  void refresh();
  window.addEventListener("focus",refresh);
  return ()=>window.removeEventListener("focus",refresh);
 },[uid]);
 async function store(batch:StudyPdf[]){
  if(!batch.length)return;
  work(true);
  try{
   await savePdfs(uid,batch);
   const remaining=retry.filter(f=>!batch.some(item=>item.id===f.id));
   setRetry(remaining);if(!remaining.length)warn("");
   await refresh();
  }
  catch{setRetry(prev=>[...prev,...batch.filter(f=>!prev.some(p=>p.id===f.id))]);warn("Goal saved. PDF storage failed. Allow site storage or free up space, then retry before leaving.")}
  finally{work(false)}
 }
 async function remove(pdf:StudyPdf){
  if(!confirm("Remove “"+pdf.name+"” from this browser?"))return;
  try{await removePdf(uid,pdf.id);setFiles(old=>old.filter(f=>f.id!==pdf.id))}
  catch{warn("Couldn’t remove the PDF. Check site storage and try again.")}
 }
 return {uid,files,error,retry,working,store,remove};
}
export type Library=ReturnType<typeof useStudyFiles>;

export function PdfRow({pdf,remove,pending=false}:{pdf:StudyPdf;remove:()=>void;pending?:boolean}){
 const [url,setUrl]=useState("");
 useEffect(()=>{
  const src=URL.createObjectURL(pdf.blob);
  setUrl(src);
  return ()=>URL.revokeObjectURL(src);
 },[pdf.blob]);
 const size=pdf.blob.size;
 return <div className="pdf-row flex">
  <FileText size={16}/>
  <a href={url||undefined} target="_blank" rel="noopener noreferrer" title="Open PDF">{pdf.name}</a>
  <span className="small">{pending?"Pending":size<1048576?Math.ceil(size/1024)+" KB":(size/1048576).toFixed(1)+" MB"}</span>
  <a className="square" download={pdf.name} href={url||undefined} aria-label={"Download "+pdf.name}><Download size={17}/></a>
  <button className="square" type="button" onClick={remove} aria-label={"Remove "+pdf.name}><X size={16}/></button>
 </div>
}
