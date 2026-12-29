import {onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signOut,type User} from "firebase/auth";
import {getFirestore} from "firebase/firestore";
import {useCallback,useEffect,useRef,useState} from "react";
import {authFor,records} from "./cloud";
import {merge,stale,type Goal} from "./model";

// Public Firebase Web app settings. Access to goals is enforced by Firestore rules.
const auth=authFor({
  projectId:"daymark-goals",
  appId:"1:410462493811:web:44f270b7c15f4c0abede06",
  apiKey:"AIzaSyAtyVYIcP3-LS-ycmst489Oq64XwgCyM_c"
});
const google=new GoogleAuthProvider().setCustomParameters({prompt:"select_account"});
const codeOf=(e:unknown)=>String((e as {code?:string})?.code||"");
export function explain(e:unknown){
 const code=codeOf(e);
 switch(code){
  case "auth/popup-closed-by-user":return "The Google window closed before Daymark received the result. Please try again in a regular browser tab.";
  case "auth/popup-blocked":return "Allow pop-ups for this site, then sign in again.";
  case "auth/unauthorized-domain":return "The site owner needs to add "+location.hostname+" to Firebase Authentication’s authorized domains.";
  case "auth/web-storage-unsupported":return "Open Daymark in a browser tab with storage enabled.";
  case "auth/network-request-failed":case "unavailable":return "Can’t reach Firebase. Check your internet connection and try again.";
  case "permission-denied":return "This account couldn’t open the tracker. Use the Google account that owns your goals.";
  default:return e instanceof Error&&e.message===stale?stale:"Couldn’t connect to Firebase. Please try again."+(code?" ("+code+")":"");
 }
}
type Phase="loading"|"login"|"ready"|"saving"|"offline"|"error";
export type Storage={
 user:User;goals:Goal[];phase:Phase;error:string;
 save:(g:Goal)=>Promise<Goal>;logout:()=>Promise<void>;refresh:()=>void;
}
export function useStorage(){
 const [user,setUser]=useState<User|null>(null);
 const [goals,setGoals]=useState<Goal[]>([]);
 const [phase,setPhase]=useState<Phase>("loading"),[error,setError]=useState("");
 const [connecting,setConnecting]=useState(false),[loaded,setLoaded]=useState(false);
 const [revision,restart]=useState(0);
 const refresh=useCallback(()=>restart(v=>v+1),[]);
 const saving=useRef(false);
 const activeUid=useRef<string|null>(null);
 useEffect(()=>{
  let unsubscribe:(()=>void)|undefined;
  let detached=false;
  const observe=onAuthStateChanged(auth,next=>{
   unsubscribe?.();
   setError("");
   if(!next||activeUid.current!==next.uid){setLoaded(false);setGoals([])}
   activeUid.current=next?.uid||null;setUser(next);
   if(!next){setPhase("login");return}
   setPhase(navigator.onLine?"loading":"offline");
   const store=records(getFirestore(auth.app),next.uid);
   unsubscribe=store.subscribe(items=>{
    if(detached||auth.currentUser?.uid!==next.uid)return;
    setGoals(old=>merge(old,items));setLoaded(true);
    if(!saving.current){setError("");setPhase("ready")}
   },e=>{
    if(detached||auth.currentUser?.uid!==next.uid)return;
    setLoaded(false);setGoals([]);setPhase("error");setError(explain(e));
   });
  },e=>{setPhase("error");setError(explain(e))});
  const lost=()=>{setPhase("offline");setError("You’re offline. Reconnect to save your changes.")};
  const wake=()=>{if(auth.currentUser)refresh();else {setError("");setPhase("login")}};
  if(!navigator.onLine)lost();
  window.addEventListener("offline",lost);window.addEventListener("online",wake);
  return ()=>{detached=true;unsubscribe?.();observe();window.removeEventListener("offline",lost);window.removeEventListener("online",wake)}
 },[revision,refresh]);
 useEffect(()=>{
  if(phase!=="loading")return;
  const timer=setTimeout(()=>{setPhase("error");setError("Firebase is taking longer than expected. Check your connection and retry.")},18000);
  return ()=>clearTimeout(timer);
 },[phase,user?.uid,revision]);
 async function login(){
  setError("");setConnecting(true);
  try{await signInWithPopup(auth,google)}
  catch(e){setError(explain(e));setPhase("login")}
  finally{setConnecting(false)}
 }
 async function logout(){
  try{await signOut(auth)}catch(e){setError(explain(e))}
 }
 async function save(goal:Goal){
  if(!user||auth.currentUser?.uid!==user.uid||!loaded||saving.current)throw Error("Sign in before saving.");
  if(!navigator.onLine)throw Error("You’re offline.");
  saving.current=true;setPhase("saving");setError("");
  try{
   const result=await records(getFirestore(auth.app),user.uid).save(goal);
   if(auth.currentUser?.uid===user.uid){
    setGoals(old=>merge(old,[result]));setPhase("ready");
   }
   return result;
  }catch(e){
   if(auth.currentUser?.uid===user.uid){setPhase("error");setError(explain(e))}
   throw e
  }finally{saving.current=false}
 }
 const storage:Storage|null=user&&loaded?{user,goals,phase,error,save,logout,refresh}:null;
 return {storage,user,phase,error,connecting,login,logout,refresh}
}

export const ownerDatabase=(uid:string)=>{
 if(auth.currentUser?.uid!==uid)throw Error("Account changed");
 return getFirestore(auth.app);
};
