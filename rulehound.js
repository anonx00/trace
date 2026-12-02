// AWS detection rules from the Rulehound MITRE ATT&CK detection catalog.
// generated/rulehound-aws.json is refreshed daily by scripts/import_rulehound.py;
// this module re-validates it in the browser and indexes rules by TRACE service.
const snapshotUrl=new URL('./generated/rulehound-aws.json',import.meta.url);
const MAX_BYTES=4*1024*1024;
const REPOS={'SigmaHQ/sigma':'Sigma','elastic/detection-rules':'Elastic','splunk/security_content':'Splunk','panther-labs/panther-analysis':'Panther','anvilogic-forge/armory':'Anvilogic'};
const SEVERITY_ORDER={critical:0,high:1,medium:2,low:3,informational:4,info:4,'':5};
const listeners=new Set();
let state={phase:'loading',source:null,stats:null,rules:[],byService:new Map()};

const text=value=>typeof value==='string'?value.trim():'';
function ruleUrl(value){
  try{
    const url=new URL(value);
    const [owner,repo,kind]=url.pathname.split('/').filter(Boolean);
    return url.protocol==='https:'&&url.hostname==='github.com'&&kind==='blob'&&REPOS[`${owner}/${repo}`]?url.href:null;
  }catch{return null;}
}
function normalizeRule(value){
  if(!value||typeof value!=='object')return null;
  const url=ruleUrl(value.url),title=text(value.title),id=text(value.id);
  if(!url||!title||!id)return null;
  const services=Array.isArray(value.services)?value.services.filter(item=>typeof item==='string'&&/^[a-z0-9-]+$/.test(item)):[];
  const matched=value.matched&&typeof value.matched==='object'?Object.fromEntries(services.map(item=>[item,text(value.matched[item])])):{};
  return {
    id,title,url,services,matched,
    vendor:REPOS[`${new URL(url).pathname.split('/')[1]}/${new URL(url).pathname.split('/')[2]}`],
    severity:text(value.severity).toLowerCase(),
    techniques:Array.isArray(value.techniques)?value.techniques.filter(item=>/^T\d{4}(?:\.\d{3})?$/.test(item)):[],
    tactics:Array.isArray(value.tactics)?value.tactics.map(text).filter(Boolean):[],
  };
}
const bySeverity=(a,b)=>(SEVERITY_ORDER[a.severity]??5)-(SEVERITY_ORDER[b.severity]??5)||a.title.localeCompare(b.title);

async function load(){
  try{
    const response=await fetch(snapshotUrl,{cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const body=await response.text();
    if(body.length>MAX_BYTES)throw new Error('snapshot too large');
    const data=JSON.parse(body);
    const rules=(Array.isArray(data.rules)?data.rules:[]).map(normalizeRule).filter(Boolean).sort(bySeverity);
    const byService=new Map();
    for(const rule of rules)for(const id of rule.services){if(!byService.has(id))byService.set(id,[]);byService.get(id).push(rule);}
    state={phase:rules.length?'ready':'unavailable',source:data.source||null,stats:data.stats||null,importedAt:text(data.importedAt),rules,byService};
  }catch{
    state={phase:'unavailable',source:null,stats:null,rules:[],byService:new Map()};
  }
  listeners.forEach(listener=>{try{listener(state);}catch{}});
}
// The snapshot is ~300 KB and no first paint needs it, so it starts when the
// browser is idle, or immediately when a view asks for it.
let started=false;
export function ensureRulehound(){if(!started){started=true;load();}return state;}
(window.requestIdleCallback||(fn=>setTimeout(fn,1200)))(()=>ensureRulehound(),{timeout:2500});

export const rulehoundState=()=>state;
export const rulehoundForService=id=>state.byService.get(id)||[];
export const rulehoundUnmapped=()=>state.rules.filter(rule=>!rule.services.length);
export const rulehoundSearchText=id=>rulehoundForService(id).map(rule=>rule.title).join(' ');
export function onRulehoundUpdate(listener){listeners.add(listener);return()=>listeners.delete(listener);}
