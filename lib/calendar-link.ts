import {doc,getDocFromServer,runTransaction} from "firebase/firestore";
import {GoogleAuthProvider,reauthenticateWithPopup,type User} from "firebase/auth";
import {ownerDatabase} from "./connection";
import {calendarScope,calendarClient,CalendarError,validId} from "./calendar";

export async function connectCalendar(user:User,signal:AbortSignal){
 const {uid,email}=user;
 if(!email||!user.emailVerified)throw new CalendarError("Sign in with your verified Google account.");
 const provider=new GoogleAuthProvider();provider.addScope(calendarScope);
 provider.setCustomParameters({login_hint:email,prompt:"consent"});
 const result=await reauthenticateWithPopup(user,provider);
 signal.throwIfAborted();
 if(result.user.uid!==uid||result.user.email!==email)throw new CalendarError("Use the same Google account as Daymark.");
 const token=GoogleAuthProvider.credentialFromResult(result)?.accessToken;
 if(!token)throw new CalendarError("Google did not share Calendar access. Connect again.");
 const api=calendarClient(token,signal);
 const db=ownerDatabase(uid);
 const link=doc(db,"daymark",uid,"settings","calendar");
 const snapshot=await getDocFromServer(link);
 let id:unknown=snapshot.data()?.calendarId;
 if(!snapshot.exists()){
  const created=await api.create();
  // Never perform external side effects inside a retried transaction.
  id=await runTransaction(db,async tx=>{
   const current=await tx.get(link);
   if(current.exists())return current.data().calendarId;
   tx.set(link,{calendarId:created});
   return created;
  });
 }
 if(!validId(id))throw new CalendarError("Couldn’t read your Daymark calendar link.");
 const linkedId=id;
 return (goals:Parameters<typeof api.sync>[1])=>api.sync(linkedId,goals);
}
