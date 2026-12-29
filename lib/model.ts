import { z } from "zod";
export const categories=["Study","Education","Career","Personal","Health","Money","Travel","Project"] as const;
const date=z.string().regex(/^\d{4}-\d\d-\d\d$/).refine(s=>{const d=new Date(s+"T00:00:00Z");return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s});
export const TimerSchema=z.object({
 id:z.string().uuid(), endsAt:z.string().datetime(), message:z.string().trim().min(1).max(200),
 seconds:z.number().int().min(1).max(86400).optional()
});
export type StepTimer=z.infer<typeof TimerSchema>;
// Accept a pasted domain or an explicit web URL. Store a canonical absolute URL.
export function studyUrl(raw:string){
 const text=raw.trim();
 if(!text||text.length>2048||/[\s\\\u0000-\u001f\u007f]/.test(text))return;
 const explicit=/^https?:\/\/[^/]/i.test(text);
 if(!explicit&&(/^[a-z][\w+.-]*:/i.test(text)||text.startsWith("/")))return;
 try{
  const url=new URL(explicit?text:"https://"+text);
  if(!["https:","http:"].includes(url.protocol)||url.username||url.password)return;
  if(!url.hostname.includes(".")||url.hostname.split(".").some(part=>!part||part.startsWith("-")||part.endsWith("-")))return;
  if(url.href.length<=2048)return url.href;
 }catch{/* Incomplete or malformed address. */}
}
export const linkHint="Enter a website like example.com/course or a full HTTP or HTTPS link without login details.";
const StudySchema=z.object({
 platform:z.string().trim().max(80).optional(),
 url:z.string().transform((value,ctx)=>{
  const url=studyUrl(value);
  if(url)return url;
  ctx.addIssue({code:z.ZodIssueCode.custom,message:linkHint});
  return z.NEVER;
 })
});
export type Study=z.infer<typeof StudySchema>;
export const StepSchema=z.object({id:z.string().uuid(),title:z.string().trim().min(1).max(180),done:z.string().datetime().nullable(),timer:TimerSchema.optional(),study:StudySchema.optional()});
export const GoalSchema=z.object({
 id:z.string().uuid(), title:z.string().trim().min(1).max(100),category:z.enum(categories),
 notes:z.string().max(2000),due:z.union([date,z.literal("")]),archived:z.boolean(),
 steps:z.array(StepSchema).min(1).max(150).refine(s=>new Set(s.map(x=>x.id)).size===s.length),
 created:z.string().datetime(),updated:z.string().datetime(),rev:z.number().int().min(0)
});
export type Goal=z.infer<typeof GoalSchema>;
export type Step=z.infer<typeof StepSchema>;
export const FirebaseSchema=z.object({
 projectId:z.string().regex(/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/),
 apiKey:z.string().regex(/^[A-Za-z0-9_-]{20,100}$/),
 appId:z.string().regex(/^1:\d+:web:[a-zA-Z0-9]+$/)
});
export type FirebaseConfig=z.infer<typeof FirebaseSchema>;
export const progress=(steps:Step[])=>{const count=steps.filter(s=>s.done!==null).length;return {count,total:steps.length,pct:steps.length?Math.min(count===steps.length?100:99,Math.round(count*100/steps.length)):0}};
export const complete=(g:Goal)=>g.steps.every(s=>s.done);
export function isoDay(d:Date){return [String(d.getFullYear()).padStart(4,"0"),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
export function dayCount(due:string,now:Date){return Math.round((Date.parse(due)-Date.parse(isoDay(now)))/86400000)}
export function weekDates(now:Date,shift=0){const monday=new Date(now);monday.setHours(12,0,0,0);monday.setDate(monday.getDate()-(monday.getDay()+6)%7+shift*7);return Array.from({length:7},(_,i)=>{let d=new Date(monday);d.setDate(d.getDate()+i);return d})}
export function merge(goals:Goal[],incoming:Goal[]){
 const list=new Map(goals.map(g=>[g.id,g]));for(const g of incoming){if((list.get(g.id)?.rev??-1)<g.rev)list.set(g.id,g)}
 return [...list.values()].sort((a,b)=>b.created.localeCompare(a.created)||a.id.localeCompare(b.id))
}
export const stale="This goal changed on another device. Open the latest version before editing again.";
export const templates=[
 {title:"Earn my CCNA",category:"Study",steps:["Review network fundamentals","Practise subnetting","Build a Packet Tracer lab","Take a mock exam","Pass the CCNA exam"]},
 {title:"Complete my HND",category:"Education",steps:["Review the assessment plan","Finish this term’s assignments","Submit the final project","Confirm my qualification"]},
 {title:"Build a portfolio",category:"Career",steps:["Choose three projects","Write a project summary","Publish my portfolio","Ask for feedback"]}
] as const;
export function goalDraft(template?:typeof templates[number]):Goal{
 const now=new Date().toISOString();
 return {id:crypto.randomUUID(),title:template?.title||"",category:template?.category||"Personal",notes:"",due:"",archived:false,created:now,updated:now,rev:0,steps:(template?.steps||[""]).map(title=>({title,id:crypto.randomUUID(),done:null}))}
}

