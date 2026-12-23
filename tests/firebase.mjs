import {initializeApp,deleteApp} from "firebase/app";
import {getFirestore,connectFirestoreEmulator,deleteDoc,doc,terminate} from "firebase/firestore";
import assert from 'node:assert/strict';
import {records} from '../work/cloud.mjs';
import {goalDraft,progress,weekDates,isoDay,merge} from '../work/model.mjs';
import {withTimers} from '../work/timers.mjs';
const all=[];
function open(uid,path=uid){const app=initializeApp({projectId:'demo-daymark-test',apiKey:"mock",appId:"test"},crypto.randomUUID());const db=getFirestore(app);
connectFirestoreEmulator(db,"127.0.0.1",8580,uid?{mockUserToken:{sub:uid,email:uid+"@example.com",email_verified:true,firebase:{identities:{email:[uid+"@example.com"]},sign_in_provider:"google.com"}}}:{});all.push([app,db]);return [records(db,path),db]}
const [one,db]=open("alice"),[two]=open("alice"),[other]=open("bob","alice"),[anon]=open(null,"alice");
try{
 const [nonowner]=open("bob");await assert.rejects(nonowner.list(),{code:"permission-denied"});
 const g=goalDraft();g.title="Test goal";g.steps[0].title="Check off a step";
 const timed=withTimers(g,{[g.steps[0].id]:{message:"Time to focus.",seconds:120,voice:"woman"}});
 const saved=await one.save(timed);assert.equal(saved.rev,1);
 const [copy]=await two.list();assert.deepEqual(copy,saved);assert.deepEqual(copy.steps[0].timer,timed.steps[0].timer);
 const watched=new Promise((res,rej)=>{const end=one.subscribe(list=>{if(list[0]?.rev===2){end();res(list[0])}},rej)});
 copy.steps[0].done=new Date().toISOString();
 const complete=await two.save(withTimers(copy));assert.equal(complete.steps[0].timer,undefined);
 assert.deepEqual(await watched,complete);assert.equal(progress(complete.steps).pct,100);
 await assert.rejects(one.save(saved),/changed on another device/);
 assert.equal(merge([complete],[saved])[0].rev,2);
 await assert.rejects(other.list(),{code:'permission-denied'});await assert.rejects(other.save(g),{code:'permission-denied'});
 await assert.rejects(anon.list(),{code:'permission-denied'});
 await assert.rejects(deleteDoc(doc(db,"daymark","alice","goals",g.id)),{code:'permission-denied'});
 const arch=await one.save({...complete,archived:true});assert.equal((await two.list())[0].archived,true);
 await two.save({...arch,archived:false});assert.equal((await one.list())[0].archived,false);
 assert.equal(isoDay(weekDates(new Date(2027,0,1))[0]),"2026-12-28");
 console.log("PASS cross-client timer sync and removal, create/read, listener, completion, stale conflict, merge, account isolation, anonymous denial, delete denial, archive & restore, week boundary.");
}finally{await Promise.all(all.map(async ([app,db])=>{await terminate(db);await deleteApp(app)}))}
