import {initializeApp} from "firebase/app";
import {getAuth} from "firebase/auth";
import {getFirestore,collection,doc,getDocsFromServer,onSnapshot,runTransaction,type Firestore,type DocumentSnapshot} from "firebase/firestore";
import {GoalSchema,stale,type Goal,type FirebaseConfig} from "./model";
export function authFor(config:FirebaseConfig){
 // The hosted Firebase popup matches its opener using "apiKey:appName".
 // Keep the web app ID intact in the options, but never put ':' in the name.
 const name="daymark-"+config.projectId+"-"+config.appId.replace(/:/g,"-");
 const app=initializeApp({...config,authDomain:config.projectId+".firebaseapp.com"},name);
 return getAuth(app);
}
export function records(db:Firestore,uid:string){
 const ref=collection(db,"daymark",uid,"goals");
 const read=(s:DocumentSnapshot)=>{const d=s.data();const g=GoalSchema.parse(JSON.parse(d?.body));
  if(g.id!==s.id||g.rev!==d?.rev)throw Error("Invalid record");return g};
 return {
  async list(){return (await getDocsFromServer(ref)).docs.map(read)},
  subscribe(receive:(goals:Goal[])=>void,fail:(err:unknown)=>void){return onSnapshot(ref,{includeMetadataChanges:true},snapshot=>{
    if(snapshot.metadata.hasPendingWrites||snapshot.metadata.fromCache)return;
    try{receive(snapshot.docs.map(read))}catch(e){fail(e)}
   },fail)},
  async save(goal:Goal){const target=doc(ref,goal.id);
   return runTransaction(db,async transaction=>{
    const current=await transaction.get(target);
    if((current.exists()?current.data().rev:0)!==goal.rev)throw Error(stale);
    const next=GoalSchema.parse({...goal,rev:goal.rev+1,updated:new Date().toISOString()});
    transaction.set(target,{body:JSON.stringify(next),rev:next.rev});return next;
   })},
 }
}
