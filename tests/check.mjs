import {runInNewContext} from "node:vm";
import assert from "node:assert/strict";
import {mkdirSync,readFileSync,writeFileSync,existsSync,readdirSync} from "node:fs";
import ts from "typescript";
import {deleteApp} from "firebase/app";
mkdirSync("work",{recursive:true});
for(const file of ["cloud","model","timers","pdfs","calendar"]){
 const result=ts.transpileModule(readFileSync("lib/"+file+".ts","utf8"),{compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext}});
 writeFileSync("work/"+file+".mjs",result.outputText.replaceAll('"./model"','"./model.mjs"'));
}
const {authFor}=await import("../work/cloud.mjs");
const conf={projectId:"demo-daymark-test",apiKey:"fake-demo-pub-key-for-tests",appId:"1:12345678:web:abcd"};
const auth=authFor(conf);
try{
 assert.equal((conf.apiKey+":"+auth.name).split(":")[1],auth.name);
 assert.equal(auth.app.options.appId,conf.appId);
 assert.equal(authFor({...conf}),auth);
}finally{await deleteApp(auth.app)}
const page=readFileSync("docs/index.html","utf8");
const sources=[...page.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
assert(sources.length>=3);
for(const source of sources){
 const url=new URL(source,"https://example.github.io/daymark/");
 assert.equal(url.origin,"https://example.github.io");
 assert(url.pathname.startsWith("/daymark/"));
 assert(existsSync("docs/"+url.pathname.slice("/daymark/".length)),source);
}
const scripts=readdirSync("docs/assets").map(f=>readFileSync("docs/assets/"+f,"utf8")).join("\n");
assert.match(scripts,/daymark-goals/);
assert.doesNotMatch(scripts,/\/api\/goals|signout-with-chatgpt|signin-with-chatgpt|BEGIN PRIVATE KEY|@gmail\.com|service_account/);
assert.doesNotMatch(scripts,/url\(\/?ridge\.svg\)/);
assert(existsSync("docs/ridge.svg"));
assert(!existsSync("docs/voice"));
assert.doesNotMatch(scripts,/AudioContext|speechSynthesis|Preview voice|Enable voice|voice\/worker/);
console.log("PASS project-relative assets, Firebase popup name, application identity and standalone hosting checks.");

// The first paint must respect a saved mode even before React or Firebase loads.
const bootstrap=page.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert(bootstrap&&page.indexOf(bootstrap)<page.indexOf('type="module"'));
for(const [stored,systemDark,expected] of [
 ["dark",false,"dark"],["light",true,"light"],[null,true,"dark"],
 [null,false,"light"],["invalid",true,"dark"],["blocked",false,"light"],["blocked",true,"dark"]
]){
 const meta={content:"#6F4E37"},root={dataset:{}};
 runInNewContext(bootstrap,{
  localStorage:{getItem(key){
   if(stored==="blocked")throw Error("No site storage");
   return key==="daymark.theme"?stored:null;
  }},
  matchMedia:query=>({matches:systemDark&&query==="(prefers-color-scheme: dark)"}),
  document:{documentElement:root,querySelector:()=>meta}
 });
 assert.equal(root.dataset.theme,expected);
 assert.equal(meta.content,expected==="dark"?"#1c191f":"#6F4E37");
}
assert(existsSync("docs/ridge-night.svg"));
assert.match(scripts,/\.\.\/ridge-night\.svg/);
console.log("PASS saved light and dark modes, device preference, unavailable storage and night artwork.");
