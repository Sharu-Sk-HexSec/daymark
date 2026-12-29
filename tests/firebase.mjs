import {initializeApp,deleteApp} from "firebase/app";
import {getFirestore,connectFirestoreEmulator,deleteDoc,doc,terminate,getDocFromServer,setDoc} from "firebase/firestore";
import assert from 'node:assert/strict';
import {records} from '../work/cloud.mjs';
import {goalDraft,progress,weekDates,isoDay,merge} from '../work/model.mjs';
import {withTimers} from '../work/timers.mjs';
const all=[];
function open(uid,path=uid){const app=initializeApp({projectId:'demo-daymark-test',apiKey:"mock",appId:"test"},crypto.randomUUID());const db=getFirestore(app);
connectFirestoreEmulator(db,"127.0.0.1",8580,uid?{mockUserToken:{sub:uid,email:uid+"@example.com",email_verified:true,firebase:{identities:{email:[uid+"@example.com"]},sign_in_provider:"google.com"}}}:{});all.push([app,db]);return [records(db,path),db]}
const [one,db]=open("alice"),[two,db2]=open("alice"),[other,db3]=open("bob","alice"),[anon,db4]=open(null,"alice");
try{
 const [nonowner]=open("bob");await assert.rejects(nonowner.list(),{code:"permission-denied"});
 const link=database=>doc(database,"daymark","alice","settings","calendar");
 const value={calendarId:"abc123@group.calendar.google.com"};
 assert.equal((await getDocFromServer(link(db))).exists(),false);
 for(const account of [db3,db4]){
  await assert.rejects(setDoc(link(account),value),{code:"permission-denied"});
  await assert.rejects(getDocFromServer(link(account)),{code:"permission-denied"});
 }
 for(const invalid of [{calendarId:"primary"},{...value,token:"never-store"},{}])
  await assert.rejects(setDoc(link(db),invalid),{code:"permission-denied"});
 await setDoc(link(db),value);
 assert.deepEqual((await getDocFromServer(link(db2))).data(),value);
 await assert.rejects(setDoc(link(db2),value),{code:"permission-denied"});
 await assert.rejects(deleteDoc(link(db)),{code:"permission-denied"});
 console.log("PASS calendar link persists across devices, denies other accounts, extra fields and rewrites.");
 const g=goalDraft();g.title="Test goal";g.steps[0].title="Check off a step";
 g.steps[0].study={url:"https://learn.example.com/chapter?number=2",platform:"Study site"};
 const timed=withTimers(g,{[g.steps[0].id]:{message:"Time to focus.",seconds:120}});
 const saved=await one.save(timed);assert.equal(saved.rev,1);
 const [copy]=await two.list();assert.deepEqual(copy,saved);assert.deepEqual(copy.steps[0].timer,timed.steps[0].timer);
 const watched=new Promise((res,rej)=>{const end=one.subscribe(list=>{if(list[0]?.rev===2){end();res(list[0])}},rej)});
 copy.steps[0].done=new Date().toISOString();
 const complete=await two.save(withTimers(copy));assert.equal(complete.steps[0].timer,undefined);
 assert.deepEqual(complete.steps[0].study,g.steps[0].study);
 assert.deepEqual(await watched,complete);assert.equal(progress(complete.steps).pct,100);
 await assert.rejects(one.save(saved),/changed on another device/);
 assert.equal(merge([complete],[saved])[0].rev,2);
 await assert.rejects(other.list(),{code:'permission-denied'});await assert.rejects(other.save(g),{code:'permission-denied'});
 await assert.rejects(anon.list(),{code:'permission-denied'});
 await assert.rejects(deleteDoc(doc(db,"daymark","alice","goals",g.id)),{code:'permission-denied'});
 const arch=await one.save({...complete,archived:true});assert.equal((await two.list())[0].archived,true);
 await two.save({...arch,archived:false});assert.equal((await one.list())[0].archived,false);
 const again=(await two.list())[0];
 assert.deepEqual(again.steps[0].study,g.steps[0].study);
 again.steps[0].study={url:"https://second.example.com/"};
 await two.save(again);
 const edited=(await one.list())[0];
 assert.deepEqual(edited.steps[0].study,again.steps[0].study);
 delete edited.steps[0].study;
 await one.save(edited);
 assert.equal((await two.list())[0].steps[0].study,undefined);
 console.log("PASS saved study link, timer, completion, archive, cross-device edit and removal.");
 assert.equal(isoDay(weekDates(new Date(2027,0,1))[0]),"2026-12-28");
 console.log("PASS cross-client timer sync and removal, create/read, listener, completion, stale conflict, merge, account isolation, anonymous denial, delete denial, archive & restore, week boundary.");
}finally{await Promise.all(all.map(async ([app,db])=>{await terminate(db);await deleteApp(app)}))}
