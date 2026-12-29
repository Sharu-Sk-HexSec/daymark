import {useEffect,useState} from "react";
import {Moon,Sun} from "lucide-react";
import "./theme.css";

const key="daymark.theme";
type Theme="light"|"dark";
function savedTheme(){
 try{
  const value=localStorage.getItem(key);
  if(value==="light"||value==="dark")return value;
 }catch{/* Storage may be disabled in a private window. */}
}
function apply(theme:Theme){
 document.documentElement.dataset.theme=theme;
 document.querySelector('meta[name="theme-color"]')?.setAttribute("content",theme==="dark"?"#1c191f":"#6F4E37");
}
export function ThemeToggle(){
 const [theme,setTheme]=useState<Theme>(()=>document.documentElement.dataset.theme==="dark"?"dark":"light");
 useEffect(()=>{
  const system=window.matchMedia("(prefers-color-scheme: dark)");
  function update(next:Theme){apply(next);setTheme(next)}
  function followSystem(){
   if(!savedTheme())update(system.matches?"dark":"light");
  }
  function sync(event:StorageEvent){
   if(event.key===key||event.key===null)update(savedTheme()??(system.matches?"dark":"light"));
  }
  window.addEventListener("storage",sync);
  system.addEventListener("change",followSystem);
  return ()=>{
   window.removeEventListener("storage",sync);
   system.removeEventListener("change",followSystem);
  };
 },[]);
 const next=theme==="dark"?"light":"dark";
 const label="Switch to "+next+" mode";
 function toggle(){
  apply(next);setTheme(next);
  try{localStorage.setItem(key,next)}catch{/* Keep the current tab usable without storage. */}
 }
 return <button className="theme-toggle" type="button" onClick={toggle} title={label} aria-label={label}>
  {theme==="dark"?<Sun size={20} aria-hidden/>:<Moon size={20} aria-hidden/>}
 </button>
}
