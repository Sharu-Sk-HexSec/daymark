import {useId,useLayoutEffect,useRef,useState} from "react";
import {ArrowUpRight,Link2,Paperclip,X} from "lucide-react";
import {linkHint,studyUrl,type Study} from "../lib/model";
import {type StudyPdf,preparePdf} from "../lib/pdfs";
import {PdfRow,type Library} from "./pdfs";
import "./resources.css";

export function StudyLink({study}:{study:Study}){
 const url=studyUrl(study.url);
 if(!url)return null;
 const host=new URL(url).hostname.replace(/^www\./,"");
 const name=study.platform?.trim();
 return <a className="study-link" href={url} target="_blank" rel="noopener noreferrer" title={url}>
  <ArrowUpRight size={16} aria-hidden/>
  <span>{name||host}</span>
  {name&&name!==host&&<small>{host}</small>}
 </a>
}

type Change=(value:Study|undefined)=>void;
function StudyFields({study,change,close}:{study:Study;change:Change;close:()=>void}){
 const hint=useId();
 const field=useRef<HTMLInputElement>(null);
 const [touched,touch]=useState(false);
 const url=studyUrl(study.url);
 const invalid=touched&&!url;
 useLayoutEffect(()=>{field.current?.setCustomValidity(url?"":linkHint)},[url]);
 function finish(){
  if(!url){touch(true);field.current?.focus();return}
  change({url,platform:study.platform?.trim()||undefined});close();
 }
 return <div className="study-fields" onKeyDown={event=>{
  if(event.key==="Enter"&&event.target instanceof HTMLInputElement&&!event.nativeEvent.isComposing){
   event.preventDefault();finish();
  }
 }}>
  <label>Website or course link
   <input autoFocus inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false}
    placeholder="example.com/course" ref={field} value={study.url} maxLength={2048}
    onChange={e=>change({...study,url:e.target.value})} onInvalid={()=>touch(true)}
    aria-invalid={invalid} aria-describedby={invalid?hint:undefined}/>
  </label>
  {invalid&&<span className="warning" role="alert" id={hint}>{linkHint}</span>}
  <label>Platform name <span className="optional">Optional</span>
   <input placeholder="e.g. Coursera" maxLength={80} value={study.platform??""} onChange={e=>change({...study,platform:e.target.value})}/>
  </label>
  <div className="spread">
   <button type="button" className="textbtn" onClick={()=>{change(undefined);close()}}>Remove link</button>
   <button type="button" className="outlined" onClick={finish}>Done</button>
  </div>
 </div>
}

type Props={
 library:Library;goal:string;step:string;study?:Study;change:Change;
 pending:StudyPdf[];update:(fn:(list:StudyPdf[])=>StudyPdf[])=>void;reading:(diff:number)=>void;
};
export function StepResources({library,goal,step,study,change,pending,update,reading}:Props){
 const [editing,edit]=useState(false);
 const input=useRef<HTMLInputElement>(null);
 const [error,warn]=useState("");
 const [busy,work]=useState(false);
 const saved=library.files.filter(f=>f.goal===goal&&f.step===step);
 const staged=pending.filter(f=>f.step===step);
 async function select(files:File[]){
  if(!files.length)return;
  warn("");work(true);reading(1);
  try{
   const batch=await Promise.all(files.map(file=>preparePdf(library.uid,goal,step,file)));
   update(list=>[...list,...batch]);
  }catch{warn("Couldn’t read these files. Choose valid PDFs and try again.")}
  finally{work(false);reading(-1)}
 }
 return <div className="pdf-slot">
  <input type="file" hidden multiple accept="application/pdf,.pdf" ref={input} aria-label="Choose study PDFs" onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value="";void select(files)}}/>
  <div className="flex resource-tools">
   <button type="button" className="flex textbtn" onClick={()=>{if(!study)change({url:""});edit(true)}} disabled={editing}>
    <Link2 size={16}/>{study?"Edit link":"Add link"}
   </button>
   <button className="flex textbtn" type="button" disabled={busy} onClick={()=>input.current?.click()}><Paperclip size={14}/>{busy?"Checking…":"Add PDF"}</button>
  </div>
  {study&&(editing?<StudyFields study={study} change={change} close={()=>edit(false)}/>:
   <div className="study-row flex">
    <StudyLink study={study}/>
    <button className="square" type="button" title="Remove link" aria-label="Remove link" onClick={()=>change(undefined)}><X size={16}/></button>
   </div>)}
  {saved.map(pdf=><PdfRow key={pdf.id} pdf={pdf} remove={()=>void library.remove(pdf)}/>)}
  {staged.map(pdf=><PdfRow key={pdf.id} pdf={pdf} pending remove={()=>update(list=>list.filter(f=>f.id!==pdf.id))}/>)}
  {error&&<small className="warning" role="alert">{error}</small>}
 </div>
}
