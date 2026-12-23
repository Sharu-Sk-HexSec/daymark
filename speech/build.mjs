// Regenerate the standalone, local speech worker. Keep only English and Tamil data
// and the two voice variants. Do not ship the other 23 MB of dictionaries.
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from "node:fs";
const pkg="node_modules/@echogarden/espeak-ng-emscripten/";
const output="public/voice/";
mkdirSync(output,{recursive:true});
const js=readFileSync(pkg+"espeak-ng.js","utf8");
const data=readFileSync(pkg+"espeak-ng.data");
const needed=new Set(["intonations","phondata","phonindex","phontab","en_dict","ta_dict",
 "lang/gmw/en","lang/gmw/en-US","lang/dra/ta","voices/!v/m3","voices/!v/f3"]);
const entries=[],chunks=[];
let offset=0;
for (const match of js.matchAll(/\{filename:"(\/usr\/share\/espeak-ng-data\/([^"]+))",start:(\d+),end:(\d+)\}/g)){
 const [,filename,name,start,end]=match;
 if(!needed.delete(name))continue;
 const piece=data.subarray(+start,+end);
 chunks.push(piece);entries.push({filename,start:offset,end:offset+piece.length});
 offset+=piece.length;
}
if(needed.size)throw Error("Speech data missing "+[...needed].join(", "));
const payload=Buffer.concat(chunks);
const loader=js.replace(/loadPackage\(\{files:\[.*?\],remote_package_size:\d+\}\)/,
 ()=>"loadPackage("+JSON.stringify({files:entries,remote_package_size:offset})+")");
if(loader===js)throw Error("Unexpected eSpeak package format");
const notice="// eSpeak NG, Echogarden port 0.3.5 (GPL-3.0). Daymark, 2026-12-23. Data index reduced to two languages and two variants. See COPYING.txt and SOURCE.txt.\n";
writeFileSync(output+"engine.js",notice+loader);
// Split the transport for small static-host uploads. The worker joins the bytes locally.
const half=Math.ceil(payload.length/2);
writeFileSync(output+"part1.bin",payload.subarray(0,half));
writeFileSync(output+"part2.bin",payload.subarray(half));
copyFileSync(pkg+"COPYING",output+"COPYING.txt");
for(const file of ["worker.js","synth.js","SOURCE.txt"])copyFileSync("speech/"+file,output+file);
