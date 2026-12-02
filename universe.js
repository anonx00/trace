import {mountResearchHome} from './research-home.js';
import {domainEmblem,sourceJourneyMarkup} from './atlas-graphics.js';
import {knowledgeGraph} from './knowledge-graph.js';
import {mountStory} from './story-player.js';
import {mountPathIndex,enhanceScenarioReader,enhanceSourceReader} from './reader-experience.js';
import {mountCoverage} from './coverage-view.js';
import {scenarioSearchText} from './research-index.js';
import {parseRoute} from './route-utils.js';
import {mountEvidence,serviceEvidence} from './evidence-view.js';
import {evidenceGuides,evidenceReviewDate} from './evidence-data.js';
import {mountField} from './universe-field.js';
let cleanupResearchHome=()=>{},cleanupMindPage=()=>{},graphPage=0,mindPaused=matchMedia('(prefers-reduced-motion: reduce)').matches;
import {services,domains,connections,insights,serviceById,domainById,domainFor} from './catalog.js';
import {s3Notes} from './s3-notes.js';
import {profileFor} from './security-data.js';
import {commandFor} from './defensive-commands.js';
import {communityDetections,detectionsForService,detectionCoverage,detectionSearchText,detectionLibraryUrl,detectionReviewDate} from './community-detections.js';
import {scenarios,scenarioById,scenariosForService,scenarioSources,researchForDomain,researchSources} from './scenario-data.js';
import {hacktricksServiceResearch,hacktricksCoverageGaps,hacktricksForService,hacktricksSearchText,hacktricksReviewCommit,hacktricksReviewDate} from './hacktricks-data.js';
import {rayrt,pentestBook,pentestBookCommit,rayrtAccountWide,pentestBookAccountWide,hacktricksMethodology,hacktricksMethodologyCommit,hacktricksMethodologySteps,hacktricksDetectionNote,hacktricksTools,hacktricksLabs,hacktricksDebug,fieldPhases,fieldSources,cheatsheetsForService,cheatsheetCommandCount,cheatsheetSearchText,cheatsheetReviewDate} from './cheatsheet-data.js';
import {fieldCounters,counterById,countersForService,counterSearchText} from './field-counters.js';
import {rulehoundState,rulehoundForService,rulehoundUnmapped,rulehoundSearchText,onRulehoundUpdate,ensureRulehound} from './rulehound.js';
import {currentNewsItems,newsForService,newsSearchText,newsSnapshotState,onNewsIntelUpdate} from './news-intel.js';

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={key:'M14 4a6 6 0 1 1-4 10l-6 6H1v-3l6-6a6 6 0 0 1 7-7Zm3 3h.01',chip:'M6 6h12v12H6zM9 9h6v6H9zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4',database:'M20 5c0 2-4 3-8 3S4 7 4 5s4-3 8-3 8 1 8 3ZM4 5v14c0 2 4 3 8 3s8-1 8-3V5M4 12c0 2 4 3 8 3s8-1 8-3',network:'M9 3h6v6H9zM2 16h6v6H2zM16 16h6v6h-6zM12 9v4M5 16v-3h14v3',shield:'M12 2 3 6v7c0 5 9 9 9 9s9-4 9-9V6L12 2Zm-5 10 3 3 7-7',layers:'m12 2 10 6-10 6L2 8l10-6ZM2 12l10 6 10-6M2 16l10 6 10-6',workflow:'M3 3h6v6H3zM15 15h6v6h-6zM6 9v9h9M9 6h9v9',chart:'M3 3v18h19M7 16v-5m5 5V6m5 10v-8',doc:'M5 2h10l4 4v16H5V2Zm10 0v5h4M8 11h8M8 15h8M8 18h5'};
function icon(name,attrs=''){return `<svg ${attrs} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.doc}"/></svg>`;}
const linkOut=(url,label,cls='')=>`<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} <span>↗</span></a>`;
let docs={documents:[],references:[],stats:{fetched:0,sections:0,references:0}},loadError=false,activeTab='intel',graphMode='security',routeState={},universeDetail=false,transitioning=false;
const visits=[];
let saved=[];
try{saved=JSON.parse(localStorage.getItem('trace-saved')||'[]');if(!Array.isArray(saved))saved=[];}catch{saved=[];}
try{const res=await fetch('./generated/docs.json');if(!res.ok)throw Error(res.status);docs=await res.json();}catch{loadError=true;}
onRulehoundUpdate(()=>{
  const serviceMount=$('.rulehound-mount');
  if(serviceMount&&routeState.type==='service'){serviceMount.innerHTML=rulehoundSection(routeState.s.id);serviceMount.setAttribute('aria-busy','false');}
  const sourceMount=$('.rulehound-source-mount');
  if(sourceMount&&routeState.type==='sources'){sourceMount.innerHTML=rulehoundSourceIndex();sourceMount.setAttribute('aria-busy','false');}
});
onNewsIntelUpdate(()=>{
  if(routeState.type==='service'&&!routeState.topic&&activeTab==='intel'){
    const mount=$('.news-intel-mount');
    if(mount){mount.innerHTML=newsIntelForService(routeState.s.id);mount.setAttribute('aria-busy','false');}
  }
  if(routeState.type==='sources'){
    const mount=$('.news-source-mount');
    if(mount){mount.innerHTML=newsSourceIndex(newsSnapshotState(),currentNewsItems());mount.setAttribute('aria-busy','false');}
  }
  if(routeState.type==='library'&&$('#library-search'))$('#library-search').dispatchEvent(new Event('input'));
  if($('#search-dialog')?.open)searchResults($('#search-input').value);
});
const docFor=id=>docs.documents.find(d=>d.id===id&&d.status==='ok');
const refsFor=id=>docs.references.filter(r=>r.from===id&&serviceById(r.from)&&serviceById(r.to));
const connected=id=>connections.filter(c=>c.from===id||c.to===id);
const other=(c,id)=>c.from===id?c.to:c.from;
const date=iso=>iso?new Date(iso).toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'Not fetched';

$('#domain-nav').innerHTML=domains.map(d=>`<a class="domain-link" href="#/domain/${d.id}" style="--color:${d.color}" data-domain="${d.id}">${icon(d.icon)}<span>${esc(d.short)}</span><span class="count">${String(d.services.length).padStart(2,'0')}</span></a>`).join('');
function breadcrumb(items=[]){return `<div class="breadcrumb"><a href="#/">Atlas</a><span class="separator">/</span><a href="#/">AWS universe</a>${items.map(([label,url],i)=>`<span class="separator">/</span>${url?`<a href="${url}">${esc(label)}</a>`:`<span class="current">${esc(label)}</span>`}`).join('')}</div>`;}
function announce(text){$('#announcement').textContent=text;}
function provenance(doc){return `<div class="provenance"><span class="source-dot"></span> ${doc?`Source fetched ${date(doc.fetchedAt)}.`:loadError?'Documentation index unavailable.':'Independent documentation atlas.'}<br>${doc?linkOut(doc.resolvedUrl,'Read the original AWS page'): '<a href="#/sources">Explore sources & methodology ↗</a>'}</div>`;}
function sourceTopicPage(s,d,topic,index){
  const doc=docFor(s.id),note=s.id==='s3'?s3Notes[topic.title]:null;
  const children=[];
  for(let i=index+1;i<doc.sections.length&&doc.sections[i].level>topic.level;i++){
    if(doc.sections[i].level===topic.level+1)children.push({...doc.sections[i],index:i});
  }
  const adjacent=[['Previous section',index-1],['Next section',index+1]].filter(([,i])=>doc.sections[i]);
  routeState={type:'topic',s,d,topic,topicIndex:index};
  $('#view').innerHTML=`<article class="content-page source-topic-page">
    ${breadcrumb([[d.short,`#/domain/${d.id}`],[s.name,`#/service/${s.id}`],['AWS documentation',null]])}
    <header class="source-topic-header"><span class="eyebrow">AWS DOCUMENTATION · SECTION ${index+1}</span><h1>${esc(topic.title)}</h1><p>From ${esc(doc.title)}.</p></header>
    <section class="source-topic-reading" aria-label="Source section"><span class="eyebrow">OFFICIAL AWS SOURCE</span>${note?`<div class="topic-editorial"><h2>About this topic</h2><p>${esc(note)}</p></div>`:'<p>TRACE indexes this heading and its source link. Read the AWS section for its instructions and details.</p>'}${linkOut(topic.url,'Open exact AWS section','source-button')}<p class="source-topic-date">Index fetched ${date(doc.fetchedAt)}. The linked AWS page may have changed since then.</p></section>
    ${children.length?`<section class="source-topic-children"><h2>In this section</h2><ul>${children.map(t=>`<li><a href="#/service/${s.id}/topic/${t.index}">${esc(t.title)}</a></li>`).join('')}</ul></section>`:''}
    <nav class="source-topic-adjacent" aria-label="AWS guide section navigation">${adjacent.map(([label,i])=>`<a href="#/service/${s.id}/topic/${i}"><span>${label}</span><strong>${esc(doc.sections[i].title)}</strong></a>`).join('')}</nav>
    <footer class="source-topic-footer"><div><h2>Explore ${esc(s.short)} security</h2><p>Service-wide threats, evidence, and detections are on the service overview.</p></div><a class="source-button" href="#/service/${s.id}">Open service overview →</a><a href="#/service/${s.id}?tab=docs">All AWS topics</a></footer>
  </article>`;
  document.title=`${topic.title} — TRACE`;
}
function mapPage(type,id,topicIndex){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)mindPaused=true;
  const d=type==='domain'?domainById(id):domainFor(id),s=type==='service'?serviceById(id):null;
  if((type==='domain'&&!d)||(type==='service'&&!s))return notFound();
  const topic=s&&Number.isInteger(topicIndex)?docFor(id)?.sections[topicIndex]:null;
  if(Number.isInteger(topicIndex)&&!topic)return notFound();
  if(topic)return sourceTopicPage(s,d,topic,topicIndex);
  routeState={type,id,d,s,topic,topicIndex};
  const title=s?(topic?esc(topic.title):esc(s.name)):d?esc(d.name):'Enter the <em>AWS</em><br>security universe.';
  const subtitle=s?(topic?'Investigate how this AWS capability changes attack paths, observable evidence, and response controls.':profileFor(s.id).boundary):d?d.description:'Follow identities, workloads, data, and evidence across real cloud attack and response paths.';
  const crumbs=d?[[d.short,s?`#/domain/${d.id}`:null],...(s?[[s.name,topic?`#/service/${id}`:null]]:[]),...(topic?[[topic.title,null]]:[])]:[];
  const depth=topic?4:s?3:d?2:1;
  $('#view').innerHTML=`<section class="map-page mind-page" style="--color:${d.color}">
    <header class="map-header mind-header">${breadcrumb(crumbs)}<div class="heading-row"><div><p class="mind-eyebrow">${topic?'SOURCE KNOWLEDGE':s?'SERVICE INTELLIGENCE':'SECURITY DOMAIN'} / LAYER 0${depth}</p><h1 class="map-title">${title}</h1><p class="map-subtitle">${esc(subtitle)}</p></div><div class="mind-header-aside"><span>${topic?'READ THE SOURCE':s?'THINK ACROSS BOUNDARIES':'CHOOSE YOUR POINT OF ENTRY'}</span><p>${s?'Threat context. Evidence.<br>Defense. Connected.':d.services.length+' services.<br>One connected investigation.'}</p><a href="#/paths">Follow a research path ↗</a></div></div></header>
    <div class="mind-workspace"><div class="mind-toolbar"><div><span class="mind-eyebrow">${topic?'KNOWLEDGE MAP':s?'CONNECTED SECURITY CONTEXT':'INSIDE THE DOMAIN'}</span><p>${s?'Select a node to follow its context and sources.':'Select a service to explore threats, evidence, and controls.'}</p></div><button id="mind-reading" aria-pressed="false">Reading view</button><button id="mind-motion" aria-label="${mindPaused?'Resume':'Pause'} graph animation">${mindPaused?'Resume motion':'Pause motion'}</button></div>
    <div class="mind-grid"><div class="explore-column"><div class="canvas-wrap"><canvas class="atlas-field" aria-hidden="true"></canvas><svg class="world-svg" role="group" aria-label="Interactive AWS knowledge graph. Tab to nodes, arrow keys to move between nodes, Enter to explore. Drag background to pan; Home resets the view." viewBox="0 0 1200 800" tabindex="0"></svg></div><div class="map-bottom"><div class="map-key"><span id="legend-text"></span></div><div class="map-controls"><button id="zoom-out" aria-label="Zoom out">−</button><span class="zoom-label" id="zoom-label">100%</span><button id="zoom-in" aria-label="Zoom in">+</button><button id="zoom-fit" aria-label="Fit graph to view">⊡</button></div></div><div class="mind-graph-pagination"></div><section class="mind-ledger"><div class="mind-section-title"><span>WHY THESE NODES CONNECT</span><small>Sources travel with the relationship.</small></div><div class="mind-ledger-items"></div></section></div><aside class="inspector" aria-label="Selected node details" style="--color:${d.color}"></aside></div></div>
    <div class="depth-bar"><a href="#/"><b>01</b> Universe</a><i class="depth-line"></i><a href="#/domain/${d.id}" class="${depth===2?'current':''}"><b>02</b> Domain</a><i class="depth-line"></i><a href="#/service/${s?.id||d.services[0]}" class="${depth>=3?'current':''}"><b>03</b> Service</a><a class="mind-depth-source" href="#/sources">Research index ↗</a></div>
  </section>`;
  renderPanel();renderGraph();decoratePage();
  if(s&&!topic){
    $('.mind-header').insertAdjacentHTML('beforeend',`<section class="service-primer" aria-label="Service introduction"><div><span>IN PLAIN ENGLISH / ${esc(s.label)}</span><p>${esc(s.summary)}</p>${linkOut(s.source,'Read the AWS overview')}</div><nav aria-label="Where to go next"><span>CHOOSE YOUR NEXT QUESTION</span><a href="#/service/${s.id}?tab=evidence">What evidence is available? <b>→</b></a><a href="#/service/${s.id}?tab=defense">Which controls matter? <b>→</b></a><a href="#/?learn=${['iam','sts','s3','cloudtrail'].includes(s.id)?s.id:'iam'}">Take the guided basics <b>↗</b></a></nav></section>`);
  }
  $('.canvas-wrap').insertAdjacentHTML('beforebegin','<div class="graph-reading-hint"><span>Hover or focus a node to trace its connection.</span><button>Connection notes ↓</button></div>');
  $('.graph-reading-hint button').onclick=()=>{const ledger=$('.mind-ledger');ledger.scrollIntoView({behavior:'instant',block:'start'});ledger.setAttribute('tabindex','-1');ledger.focus({preventScroll:true});};
  const field=mountField($('.canvas-wrap'),mindPaused),button=$('#mind-motion'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const setMotion=value=>{mindPaused=value;field.setPaused(value);button.setAttribute('aria-label',`${value?'Resume':'Pause'} graph animation`);button.textContent=value?'Resume motion':'Pause motion';if(value)$('.world-svg')?.pauseAnimations();else $('.world-svg')?.unpauseAnimations();};
  button.onclick=()=>setMotion(!mindPaused);
  $('#mind-reading').onclick=()=>{const reading=$('.mind-page').classList.toggle('mind-reading-mode');$('#mind-reading').setAttribute('aria-pressed',String(reading));$('#mind-reading').textContent=reading?'Show map':'Reading view';
    if(reading){$('.mind-page').classList.remove('is-focus');$('#focus-graph').setAttribute('aria-pressed','false');$('#focus-graph').textContent='Focus graph';}
  };
  const motionChanged=()=>setMotion(motion.matches);motion.addEventListener('change',motionChanged);
  cleanupMindPage=()=>{field.destroy();motion.removeEventListener('change',motionChanged);};
  $('.mind-toolbar').append($('.reading-controls'));
  if($('.trail-history'))$('.mind-header').append($('.trail-history'));
  $('#focus-graph').addEventListener('click',()=>{$('.mind-page').classList.remove('mind-reading-mode');$('#mind-reading').setAttribute('aria-pressed','false');$('#mind-reading').textContent='Reading view';});
  document.title=`${topic?.title||s?.name||d?.name||'Explore the AWS universe'} — TRACE`;
}
function renderFieldCommand(panel,item){
  const label=document.createElement('div');
  label.className='panel-label source-heading';
  label.textContent='READ-ONLY FIELD CHECK / AWS CLI';
  const list=document.createElement('ol');
  list.className='defense-list';
  const row=document.createElement('li');
  row.className='field-command';
  const badge=document.createElement('span');
  badge.textContent='CLI';
  const content=document.createElement('p');
  const title=document.createElement('strong');
  title.textContent=item.title;
  const command=document.createElement('code');
  command.textContent=item.command;
  const source=document.createElement('a');
  source.href=item.source;
  source.target='_blank';
  source.rel='noopener noreferrer';
  source.textContent='AWS CLI reference ↗';
  content.append(title,document.createElement('br'),command,document.createElement('br'),source);
  row.append(badge,content);
  list.append(row);
  const note=document.createElement('p');
  note.className='map-tools-note';
  note.textContent='Confirm the active account and Region where applicable. Replace values in angle brackets. These checks read configuration or status; they do not prove that a control is effective.';
  panel.querySelector('.source-button').before(label,list,note);
}

const ruleBasisLabels={'Exact upstream selection':'UPSTREAM RULE LOGIC','Publisher summary':'PUBLISHER’S SUMMARY','Public matched content':'PUBLIC RULE CONTENT'};
const ruleBasisLabel=rule=>ruleBasisLabels[rule.basis]||rule.basis.toUpperCase();
// Reviewed signals are short statements such as "eventName is A, B, or C".
// Render them as field / operator / values rather than as pseudo-code.
function ruleCondition(signal){
  const match=signal.match(/^(?:CloudTrail )?([A-Za-z$][\w.$]*) (is|contains) (.+)$/);
  if(match&&!/\s(?:and|the)\s/.test(match[3])){
    const values=match[3].split(/,\s*(?:or\s+)?|\s+or\s+/).map(value=>value.trim()).filter(Boolean);
    const op=match[2]==='contains'?'contains':values.length>1?'is any of':'is';
    return `<div class="rule-condition"><dt><code>${esc(match[1])}</code></dt><dd><small>${op}</small>${values.map(value=>`<span class="rule-value">${esc(value)}</span>`).join('')}</dd></div>`;
  }
  const [,verb='',rest=signal]=signal.match(/^(Exclude|Restrict to|Review|Retain|Correlate|Keep)\s+(.+)$/i)||[];
  const label=/^exclude/i.test(verb)?'EXCEPT':/^restrict/i.test(verb)?'SCOPE':verb?'TRIAGE':'FLAGS';
  const text=label==='EXCEPT'||label==='SCOPE'?rest:signal;
  return `<div class="rule-condition is-${label.toLowerCase()}"><dt>${label}</dt><dd>${esc(text.charAt(0).toUpperCase()+text.slice(1))}</dd></div>`;
}
const ruleLogic=rule=>`<dl class="rule-logic">${rule.signals.map(ruleCondition).join('')}</dl>`;
function ruleLinks(rule,compact=false){return `<div class="detection-links">${linkOut(rule.source,compact?'Community page':'View on detections.ai','source-button')}${rule.upstream?linkOut(rule.upstream,compact?'Upstream rule':'Open pinned upstream rule','source-button'):''}</div>`;}
function detectionSummaryCards(rules,mode){
  if(!rules.length)return '<p class="empty-note detection-gap-inline">No reviewed community detection is mapped to this node. TRACE leaves this visible instead of generating a rule.</p>';
  if(mode==='intel')return `<div class="detection-intel-list">${rules.slice(0,3).map(rule=>`<a href="${esc(rule.source)}" target="_blank" rel="noopener noreferrer"><span>${esc(rule.language)} · ${esc(rule.contributor)}</span><strong>${esc(rule.title)}</strong><p>${esc(rule.summary)}</p>${rule.mitre.length?`<small>${rule.mitre.map(id=>`MITRE ${esc(id)}`).join(' · ')}</small>`:''}</a>`).join('')}</div>`;
  if(mode==='evidence')return `<div class="detection-evidence-list">${rules.slice(0,3).map(rule=>`<article><span>${esc(rule.title)}</span>${ruleLogic(rule)}<p><b>Requires</b> ${esc(rule.telemetry)}</p><a href="${esc(rule.source)}" target="_blank" rel="noopener noreferrer">Review native ${esc(rule.language)} rule ↗</a></article>`).join('')}</div>`;
  return `<div class="detection-tuning-list">${rules.slice(0,3).map(rule=>`<article><span>${esc(rule.title)}</span><p>${esc(rule.tune)}</p>${rule.applicability?`<small>${esc(rule.applicability)}</small>`:''}<a href="${esc(rule.source)}" target="_blank" rel="noopener noreferrer">Source and rule context ↗</a></article>`).join('')}</div>`;
}
function hacktricksCard(item){
  if(!item)return `<div class="service-research-gap"><span>HACKTRICKS CLOUD / COVERAGE GAP</span><p>No direct HackTricks service page is mapped to this node. TRACE does not borrow a neighboring service page to imply coverage.</p></div>`;
  return `<article class="service-research-card"><div class="service-research-head"><span>HACKTRICKS CLOUD / SERVICE RESEARCH</span><small>REVIEWED ${esc(hacktricksReviewDate.toUpperCase())}</small></div><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p><ul>${item.focus.map(point=>`<li>${esc(point)}</li>`).join('')}</ul><div class="service-research-links">${linkOut(item.url,'Read live research')}${linkOut(item.reviewedSource,`Reviewed source @ ${hacktricksReviewCommit.slice(0,7)}`)}</div></article>`;
}
function commandCountLabel(groups){const count=cheatsheetCommandCount(groups);return `${count} command${count===1?'':'s'}`;}
const outLink=(url,label,cls='')=>`<a${cls?` class="${cls}"`:''} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
const fieldSourceChip=source=>`<span class="field-source is-${source}">${esc(fieldSources[source].short)}</span>`;
// One visible credit line, with license terms and TRACE's changes one click away.
function fieldCredits(sourceIds){
  const visible=sourceIds.map(id=>{const item=fieldSources[id];return `${outLink(item.url,esc(item.short))}${id==='rayrt'?` (${outLink(rayrt.licenseUrl,esc(rayrt.license))})`:''}`;}).join(' · ');
  const details=sourceIds.map(id=>{
    const item=fieldSources[id];
    const pinned=id==='pentestBook'?` at ${outLink(pentestBook.reviewedSource,esc(pentestBookCommit.slice(0,7)))}`:id==='hacktricks'?` at ${outLink(hacktricksMethodology.reviewedSource,esc(hacktricksMethodologyCommit.slice(0,7)))}`:'';
    const notCopied=id==='pentestBook'?` Not copied: ${esc(pentestBook.notCopied)}`:'';
    return `<li><b>${esc(item.title)}</b> by ${esc(item.author)}${pinned}. ${item.changes.map(esc).join(' ')}${notCopied}</li>`;
  }).join('');
  return `<footer class="field-credits"><p>Copied from ${visible}.</p><details><summary>Credits and changes</summary><ul>${details}</ul></details></footer>`;
}
function fieldCommandList(commands){
  return `<dl>${commands.map(entry=>`<dt>${esc(entry.label)}</dt><dd><pre tabindex="0"><code>${esc(entry.code)}</code></pre></dd>`).join('')}</dl>`;
}
function fieldGroup(item){
  const counters=item.counters.map(counterById).filter(Boolean);
  const jumps=counters.length?`<div class="field-counter-links"><span>COUNTERED BY</span>${counters.map(c=>`<button type="button" data-counter="${esc(c.id)}">${esc(c.title)} <i aria-hidden="true">↘</i></button>`).join('')}</div>`:'';
  return `<section class="field-group"><header><h4>${esc(item.title)}</h4>${fieldSourceChip(item.source)}</header>${fieldCommandList(item.commands)}${jumps}</section>`;
}
// Copied commands, grouped by TRACE's attack phases. Each phase collapses so
// the Intel tab stays readable; counters open in the Defense tab.
function cheatsheetCard(serviceId){
  const {groups,sections}=cheatsheetsForService(serviceId);
  if(!groups.length&&!sections.length)return `<div class="cheatsheet-gap"><span>FIELD COMMANDS / NOT MAPPED</span><p>No field cheatsheet has commands for this service. TRACE does not substitute a neighboring service's commands.</p></div>`;
  const sources=[...new Set(groups.map(item=>item.source))];
  const phases=fieldPhases.map((phase,index)=>({phase,index,items:groups.filter(item=>item.phase===phase.id)})).filter(row=>row.items.length);
  const phaseRows=phases.map(({phase,index,items})=>`<details class="field-phase"><summary><b>${String(index+1).padStart(2,'0')}</b><span>${esc(phase.label)}</span><small>${commandCountLabel(items)}</small><em>${[...new Set(items.map(item=>item.source))].map(fieldSourceChip).join('')}</em></summary><div class="field-groups">${items.map(fieldGroup).join('')}</div></details>`).join('');
  const originals=sections.length?`<div class="field-originals"><span>ORIGINAL SECTIONS</span>${sections.map(item=>outLink(item.url,`Pentest Book · ${esc(item.heading)} <i aria-hidden="true">↗</i>`)).join('')}</div>`:'';
  const counterCount=countersForService(serviceId).length;
  return `<article class="field-card"><header class="field-card-head"><span>OFFENSIVE FIELD COMMANDS</span><small>${commandCountLabel(groups)} · ${counterCount} AWS counter${counterCount===1?'':'s'} in Defense</small></header>${phaseRows?`<div class="field-phases">${phaseRows}</div>`:''}${originals}${sources.length?fieldCredits(sources):''}</article>`;
}
function bindCounterJumps(root){
  root.querySelectorAll('[data-counter]').forEach(button=>button.onclick=()=>{
    graphPage=0;activeTab='defense';graphMode='security';renderPanel();renderGraph();
    const card=document.getElementById(`counter-${button.dataset.counter}`);
    if(!card)return;
    card.classList.add('is-target');card.setAttribute('tabindex','-1');
    card.scrollIntoView({block:'start'});card.focus({preventScroll:true});
  });
}
function counterSection(serviceId){
  const items=countersForService(serviceId);
  const groups=cheatsheetsForService(serviceId).groups;
  if(!items.length)return groups.length?`<div class="panel-label source-heading">COUNTERS TO THE FIELD COMMANDS</div><p class="empty-note">No AWS-documented counter is mapped to this service's field commands yet.</p>`:'';
  const cli=(label,code)=>code?`<dt>${label}</dt><dd><pre tabindex="0"><code>${esc(code)}</code></pre></dd>`:'';
  return `<div class="panel-label source-heading">COUNTERS TO THE FIELD COMMANDS / ${items.length}</div><div class="counter-stack">${items.map(item=>{
    const answers=groups.filter(group=>group.counters.includes(item.id)).length;
    return `<article class="counter-card" id="counter-${esc(item.id)}"><span class="counter-against">AGAINST · ${esc(item.against)}</span><h3>${esc(item.title)}</h3><p>${esc(item.body)}</p>${item.check||item.fix?`<dl class="counter-cli">${cli('CHECK',item.check)}${cli('FIX',item.fix)}</dl>`:''}${item.limit?`<p class="counter-limit"><b>LIMIT</b> ${esc(item.limit)} ${outLink(item.limitSource.url,`${esc(item.limitSource.label)} <i aria-hidden="true">↗</i>`)}</p>`:''}<footer>${outLink(item.source.url,`<span>AWS</span>${esc(item.source.label)} <i aria-hidden="true">↗</i>`,'counter-source')}${answers?`<small>Answers ${answers} command group${answers===1?'':'s'} on this page</small>`:''}</footer></article>`;
  }).join('')}</div>`;
}
function fieldMethodologySection(){
  const commandTotal=services.reduce((total,service)=>total+cheatsheetCommandCount(cheatsheetsForService(service.id).groups),0);
  const servicePages=services.filter(service=>cheatsheetsForService(service.id).groups.length).length;
  const serviceChip=id=>`<a href="#/service/${id}">${esc(serviceById(id).name)}</a>`;
  const toolItem=item=>`<li>${outLink(item.url,`${esc(item.name)} <i aria-hidden="true">↗</i>`)}${item.note?`<small>${esc(item.note)}</small>`:''}${item.code?`<details><summary>Commands</summary><pre tabindex="0"><code>${esc(item.code)}</code></pre></details>`:''}</li>`;
  const leftovers=[...rayrtAccountWide.map(item=>({...item,source:'rayrt'})),...pentestBookAccountWide.map(item=>({...item,source:'pentestBook'}))];
  return `<section class="field-source-index"><div class="section-heading"><span>02</span><div><small>FIELD METHODOLOGY</small><h2>From a first credential to the organization.</h2></div></div>
    <div class="sources-note">Six steps condensed from ${outLink(hacktricksMethodology.url,'HackTricks Cloud · AWS Pentesting')} at commit ${outLink(hacktricksMethodology.reviewedSource,esc(hacktricksMethodologyCommit.slice(0,7)))}, reviewed ${esc(cheatsheetReviewDate)}. ${commandTotal} copied commands sit on ${servicePages} service pages, and ${fieldCounters.length} AWS-sourced counters sit in their Defense tabs.</div>
    <ol class="field-steps">${hacktricksMethodologySteps.map((step,index)=>`<li><b>${String(index+1).padStart(2,'0')}</b><h3>${esc(step.title)}</h3><p>${esc(step.text)}</p><div class="field-step-links">${step.services.map(serviceChip).join('')}</div></li>`).join('')}</ol>
    <div class="field-detection-note"><span>WHAT DEFENDERS SEE</span><p>${esc(hacktricksDetectionNote)}</p><a href="#/service/guardduty">GuardDuty counters <i aria-hidden="true">→</i></a></div>
    <div class="field-tool-grid">${hacktricksTools.map(category=>`<section><header>${esc(category.title.toUpperCase())}</header><ul>${category.tools.map(toolItem).join('')}</ul></section>`).join('')}</div>
    <details class="field-more"><summary>Labs and attack simulation</summary><ul class="field-lab-list">${hacktricksLabs.map(toolItem).join('')}</ul></details>
    <details class="field-more"><summary>${esc(hacktricksDebug.title)}</summary>${fieldCommandList(hacktricksDebug.commands)}</details>
    <details class="field-more"><summary>Commands with no direct service node</summary>${leftovers.map(item=>`<section class="field-group"><header><h4>${esc(item.title)}</h4>${fieldSourceChip(item.source)}</header>${fieldCommandList(item.commands)}</section>`).join('')}</details>
    ${fieldCredits(['rayrt','pentestBook','hacktricks'])}
  </section>`;
}
function newsIntelForService(serviceId){
  const state=newsSnapshotState();
  // Keep expired intelligence off service nodes. The Sources page retains one
  // concise refresh notice so the atlas stays honest without repeating stale
  // banners across all 40 services.
  if(state.phase!=='ready'||state.stale)return '';
  const headingId=`news-intel-${serviceId}`;
  const items=newsForService(serviceId);
  if(!items.length)return '';
  return `<section class="news-intel" aria-labelledby="${esc(headingId)}"><header class="news-intel-heading"><div><span>TIME-SENSITIVE INTEL / ${items.length} ACTIVE</span><h3 id="${esc(headingId)}">Reviewed changes worth checking now.</h3></div><small>Snapshot <time datetime="${esc(state.generatedAt)}">${date(state.generatedAt)}</time></small></header><div class="news-intel-list">${items.map(item=>{const nodeBasis=item.mapping.find(mapping=>mapping.service===serviceId)?.basis||item.whyItMatters;return `<article class="news-intel-card"><div class="news-intel-card-head"><span>${esc(item.source.kindLabel)} · ${esc(item.source.publisher)}</span><strong class="news-freshness is-${item.freshness.toLowerCase()}">${esc(item.freshness)}</strong></div><h4>${esc(item.title)}</h4><p class="news-intel-summary">${esc(item.summary)}</p><div class="news-intel-context"><span>WHY THIS NODE</span><p>${esc(nodeBasis)}</p><span>DEFENSIVE SIGNIFICANCE</span><p>${esc(item.whyItMatters)}</p></div><div class="news-intel-checks"><span>CHECK NEXT</span><ul>${item.checks.slice(0,2).map(check=>`<li>${esc(check)}</li>`).join('')}</ul></div><div class="news-intel-meta"><span>PUBLISHED <time datetime="${esc(item.publishedAt)}">${date(item.publishedAt)}</time> · REVIEWED <time datetime="${esc(item.reviewedAt)}">${date(item.reviewedAt)}</time> · EXPIRES <time datetime="${esc(item.expiresAt)}">${date(item.expiresAt)}</time></span><div><a href="${esc(item.source.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open original source for ${esc(item.title)}">Original source <span aria-hidden="true">↗</span></a>${item.reference?`<a href="${esc(item.reference.url)}" target="_blank" rel="noopener noreferrer">${esc(item.reference.label)} <span aria-hidden="true">↗</span></a>`:''}</div></div></article>`;}).join('')}</div><p class="news-intel-note">Published dates describe the source. Review and expiry dates describe TRACE’s curated snapshot, not the state of an AWS account.</p></section>`;
}
const severityName=value=>value==='informational'||value==='info'?'info':value||'unrated';
const shortDate=value=>{const parsed=Date.parse(String(value||'').replace(' UTC','Z').replace(' ','T'));return Number.isFinite(parsed)?new Date(parsed).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';};
function catalogRow(rule,serviceId){
  const matched=serviceId&&rule.matched[serviceId]?` · matched “${esc(rule.matched[serviceId])}”`:'';
  return `<li><a href="${esc(rule.url)}" target="_blank" rel="noopener noreferrer"><i class="catalog-sev is-${esc(severityName(rule.severity))}" aria-hidden="true"></i><span><strong>${esc(rule.title)}</strong><small>${esc(rule.vendor)} · ${esc(severityName(rule.severity))}${rule.techniques.length?` · ${rule.techniques.slice(0,3).map(esc).join(' ')}`:''}${matched}</small></span></a></li>`;
}
const vendorCounts=rules=>Object.entries(rules.reduce((acc,rule)=>(acc[rule.vendor]=(acc[rule.vendor]||0)+1,acc),{})).sort((a,b)=>b[1]-a[1]);
// Auto-imported catalog rules sit below the reviewed rules and say so.
function rulehoundSection(serviceId){
  const state=ensureRulehound();
  if(state.phase==='loading')return '<p class="empty-note">Loading the detection catalog…</p>';
  if(state.phase!=='ready')return '<p class="empty-note">The detection catalog is unavailable right now. The reviewed rules above are unaffected.</p>';
  const rules=rulehoundForService(serviceId);
  const head=`<header class="catalog-head"><span>DETECTION CATALOG / ${rules.length} RULE${rules.length===1?'':'S'}</span><small>RULEHOUND · UPDATED ${esc(shortDate(state.importedAt).toUpperCase())}</small></header>`;
  if(!rules.length)return `<section class="catalog-rules">${head}<p class="catalog-intro">No rule in the catalog names this service.</p></section>`;
  const vendors=vendorCounts(rules);
  return `<section class="catalog-rules">${head}<p class="catalog-intro">${vendors.map(([name])=>esc(name)).join(', ')} rules whose title or file name names this service, from the ${outLink(state.source?.sheet||'#','Rulehound catalog')}. Imported automatically each day and matched by keyword; TRACE has not reviewed them. Each opens the rule itself.</p><div class="catalog-vendors">${vendors.map(([name,count])=>`<span>${esc(name)} <b>${count}</b></span>`).join('')}</div><ol class="catalog-list">${rules.slice(0,8).map(rule=>catalogRow(rule,serviceId)).join('')}</ol>${rules.length>8?`<details class="catalog-more"><summary>Show ${rules.length-8} more</summary><ol class="catalog-list">${rules.slice(8).map(rule=>catalogRow(rule,serviceId)).join('')}</ol></details>`:''}</section>`;
}
function rulehoundSourceIndex(){
  const state=ensureRulehound();
  if(state.phase==='loading')return '<p class="empty-note">Loading the detection catalog…</p>';
  if(state.phase!=='ready')return '<p class="empty-note">The detection catalog is unavailable right now.</p>';
  const unmapped=rulehoundUnmapped(),mapped=state.rules.length-unmapped.length;
  const repos=Object.entries(state.source?.repositories||{});
  return `<div class="catalog-source"><div class="sources-note"><strong>Detection catalog · ${state.rules.length} AWS rules</strong><p>Taken from the ${esc(String(state.source?.catalogRules||''))}-rule ${outLink(state.source?.sheet||'#','Rulehound MITRE ATT&amp;CK catalog')}. A daily GitHub Actions job re-reads every tab and publishes only when the AWS rule set changes. ${mapped} rules name a TRACE service and appear on its Detections tab, matched by keyword and not reviewed. Last change imported ${esc(shortDate(state.importedAt))}.</p></div><div class="catalog-vendors">${vendorCounts(state.rules).map(([name,count])=>`<span>${esc(name)} <b>${count}</b></span>`).join('')}</div>${repos.length?`<p class="catalog-commits">Catalog snapshot of upstream repositories: ${repos.map(([name,item])=>`${esc(name)} <code>${esc(item.commit)}</code>`).join(' · ')}</p>`:''}${unmapped.length?`<details class="field-more"><summary>${unmapped.length} rules for services TRACE does not map yet</summary><ol class="catalog-list">${unmapped.map(rule=>catalogRow(rule)).join('')}</ol></details>`:''}</div>`;
}
function renderCommunityDetections(body,rules,profile){
  if(!rules.length){
    body.innerHTML=`<div class="detection-intro detection-gap"><span>COMMUNITY DETECTIONS / REVIEWED COVERAGE GAP</span><h3>No defensible rule is mapped here.</h3><p>This is a visible research gap, not evidence that the service is quiet. TRACE does not generate substitute SQL or translate an unreviewed rule into a made-up common dialect.</p></div><div class="detection-gap-actions">${linkOut(detectionLibraryUrl,'Search the community library','source-button')}${linkOut(profile.source,'Review service telemetry','source-button')}</div>`;
    return;
  }
  body.innerHTML=`<div class="detection-intro"><span>COMMUNITY DETECTIONS / ${rules.length} REVIEWED</span><h3>Native rules, with provenance intact.</h3><p>Exact predicates appear only when the upstream selection was reviewed. Other cards show the publisher's public signal summary and link to the native rule instead of inventing a translation.</p></div><div class="detection-stack">${rules.map(rule=>`<article class="detection-card"><div class="detection-card-head"><span>${esc(rule.language)}</span><span>${esc(ruleBasisLabel(rule))}</span></div><h3>${esc(rule.title)}</h3><p class="detection-summary">${esc(rule.summary)}</p><dl class="detection-meta"><div><dt>CONTRIBUTOR</dt><dd>${esc(rule.contributor)}</dd></div><div><dt>COLLECTION</dt><dd>${esc(rule.collection)}</dd></div><div><dt>STATUS</dt><dd>${esc(rule.status)} · ${esc(rule.level)}</dd></div></dl><div class="panel-label">${esc(ruleBasisLabel(rule))}</div>${ruleLogic(rule)}<div class="detection-requirement"><span>TELEMETRY REQUIRED</span><p>${esc(rule.telemetry)}</p></div><div class="detection-tune"><span>TRIAGE / TUNING</span><p>${esc(rule.tune)}</p>${rule.applicability?`<small>${esc(rule.applicability)}</small>`:''}</div>${rule.mitre.length?`<div class="detection-mitre">${rule.mitre.map(id=>`<span>MITRE ${esc(id)}</span>`).join('')}</div>`:''}${ruleLinks(rule)}</article>`).join('')}</div><p class="detection-review-note">Curated from the public community index and upstream projects · reviewed ${esc(detectionReviewDate)} · validate field mappings and thresholds against your own pipeline.</p>`;
}

function renderPanel(){const {type,d,s,topic,topicIndex}=routeState;const panel=$('.inspector');
  if(type==='universe'){
    panel.innerHTML=`<span class="entry-label">YOUR FIRST INCIDENT</span><h2>One web request.<br>A whole AWS identity.</h2><p class="inspector-intro">Trace an SSRF path from the edge to instance metadata, temporary credentials, data access, and response evidence.</p><a href="#/scenario/web-to-role" class="start-path">Trace the attack path <span>↗</span></a><div class="entry-stats"><div><strong>${services.length}</strong><small>services</small></div><div><strong>${docs.stats.sections}</strong><small>source topics</small></div><div><strong>08</strong><small>security domains</small></div></div>${provenance()}`;
  }else if(type==='domain'){
    panel.innerHTML=`<div class="inspector-kicker"><span>DOMAIN / 02</span><span class="number">${String(d.services.length).padStart(2,'0')} SERVICES</span></div><div class="detail-icon">${icon(d.icon)}</div><h2>${esc(d.name)}</h2><p class="inspector-intro">${esc(d.description)}</p><div class="service-list">${d.services.map(id=>{const v=serviceById(id);return `<a href="#/service/${id}">${icon(d.icon)}<span><strong>${esc(v.name)}</strong><small>${esc(v.label)}</small></span><span class="arrow">↗</span></a>`;}).join('')}</div><p class="map-tools-note">Domains are TRACE’s navigation categories. Dashed graph lines group services in this editorial domain. Open a service to inspect documented capabilities and scenario relationships.</p>${provenance()}`;
  }else{
    const doc=docFor(s.id),profile=profileFor(s.id),related=scenariosForService(s.id),research=researchForDomain(d.id).filter(item=>item.publisher!=='HackTricks Cloud'),rules=detectionsForService(s.id),hacktricks=hacktricksForService(s.id);
    const tabs=[['intel','Intel'],['evidence','Evidence'],['detections','Detections'],['defense','Defense'],['docs','AWS docs']];
    panel.innerHTML=`<div class="inspector-kicker"><span>SECURITY NODE / 03</span><span class="number">${esc(d.short.toUpperCase())}</span></div><div class="detail-icon">${icon(d.icon)}</div><p class="service-type">${esc(s.label)}</p><h2>${esc(s.name)}</h2><div class="tabs" role="tablist" aria-label="Service security information">${tabs.map(([tab,label])=>`<button role="tab" id="tab-${tab}" aria-selected="${activeTab===tab}" tabindex="${activeTab===tab?0:-1}" aria-controls="tab-panel" class="${activeTab===tab?'active':''}" data-tab="${tab}">${label}</button>`).join('')}</div><div id="tab-panel" role="tabpanel" aria-labelledby="tab-${activeTab}"></div>${provenance(doc)}`;
    panel.querySelectorAll('[data-tab]').forEach(btn=>btn.onclick=()=>{graphPage=0;activeTab=btn.dataset.tab;graphMode=activeTab==='docs'?'docs':'security';renderPanel();renderGraph();$(`#tab-${activeTab}`)?.focus();});
    const body=$('#tab-panel');
    if(activeTab==='intel'){
      body.innerHTML=`<div class="security-boundary"><span>SECURITY BOUNDARY</span><p>${esc(profile.boundary)}</p></div><div class="news-intel-mount" aria-busy="${newsSnapshotState().phase==='loading'}">${newsIntelForService(s.id)}</div><div class="panel-label">COMMON ABUSE PATHS / DEFENSIVE MODEL</div><ol class="intel-list">${profile.threats.map((v,i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><p>${esc(v)}</p></li>`).join('')}</ol><div class="panel-label source-heading">SERVICE-SPECIFIC COMMUNITY RESEARCH</div>${hacktricksCard(hacktricks)}<div class="panel-label source-heading">FIELD CHEATSHEETS</div>${cheatsheetCard(s.id)}<div class="panel-label source-heading">COMMUNITY-OBSERVED RULES / ${rules.length}</div>${detectionSummaryCards(rules,'intel')}<div class="panel-label source-heading">CROSS-SERVICE SCENARIOS</div><div class="scenario-mini-list">${related.map(v=>`<a href="#/scenario/${v.id}"><span>${esc(v.kicker.split(' -> ')[0])}</span><strong>${esc(v.title)}</strong><small>${v.services.length} connected services</small></a>`).join('')||'<p class="empty-note">This node has no published cross-service scenario yet.</p>'}</div>`;
      bindCounterJumps(body);
    }else if(activeTab==='evidence'){
      body.innerHTML=`<div class="panel-label">OBSERVABLE EVIDENCE</div><ul class="evidence-list">${profile.evidence.map(v=>`<li><i></i><span>${esc(v)}</span></li>`).join('')}</ul><div class="panel-label source-heading">RULE SIGNALS & TELEMETRY</div>${detectionSummaryCards(rules,'evidence')}<div class="responder-question"><span>RESPONDER QUESTION</span><p>${esc(profile.responder)}</p></div>${related.slice(0,2).map(v=>`<a class="scenario-signal" href="#/scenario/${v.id}"><span>TRACE IN SCENARIO</span><strong>${esc(v.title)}</strong><small>${esc(v.stages.find(x=>x.service===s.id)?.signal||v.summary)}</small></a>`).join('')}`;
    }else if(activeTab==='detections'){
      renderCommunityDetections(body,rules,profile);
      body.insertAdjacentHTML('beforeend',`<div class="rulehound-mount" aria-busy="${rulehoundState().phase==='loading'}">${rulehoundSection(s.id)}</div>`);
    }else if(activeTab==='defense'){
      body.innerHTML=`<div class="panel-label">PREVENT / CONTAIN / RECOVER</div><ol class="defense-list">${profile.defenses.map((v,i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><p>${esc(v)}</p></li>`).join('')}</ol>${linkOut(profile.source,'Official AWS security guidance','source-button')}${counterSection(s.id)}<div class="panel-label source-heading">RULE TUNING & FALSE POSITIVES</div>${detectionSummaryCards(rules,'defense')}<div class="panel-label source-heading">TRADECRAFT & VALIDATION SOURCES</div><div class="research-links">${hacktricks?`<a href="${esc(hacktricks.url)}" target="_blank" rel="noopener noreferrer"><span>COMMUNITY / SERVICE-SPECIFIC</span><strong>HackTricks Cloud</strong><small>${esc(hacktricks.title)} · reviewed ${esc(hacktricksReviewDate)}</small></a>`:`<div class="research-link-gap"><span>HACKTRICKS CLOUD / GAP</span><small>No direct service page mapped.</small></div>`}${research.map(v=>`<a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(v.kind)}</span><strong>${esc(v.publisher)}</strong><small>${esc(v.label)}</small></a>`).join('')}</div><p class="map-tools-note">Community sources describe authorized assessment and emulation techniques. AWS documentation remains authoritative for service behavior and controls.</p>`;
    }else{
      body.innerHTML=`<input class="topic-filter" aria-label="Filter documentation topics" placeholder="Filter AWS topics..."><div id="topic-list"></div>`;
      const fill=q=>{$('#topic-list').innerHTML=(doc?.sections||[]).map((t,i)=>({...t,i})).filter(t=>t.title.toLowerCase().includes(q)).map(t=>`<a class="topic-link" href="#/service/${s.id}/topic/${t.i}">${esc(t.title)}<small>Official guide / section ${t.i+1}</small></a>`).join('')||'<p class="empty-note">No matching headings in the imported page. Open the AWS guide for the complete documentation.</p>';};fill('');$('.topic-filter').oninput=e=>fill(e.target.value.toLowerCase());
    }
  }
  if(type==='service'&&!topic&&activeTab==='evidence')$('#tab-panel').insertAdjacentHTML('beforeend',serviceEvidence(s.id));
  if(activeTab==='defense') renderFieldCommand(panel,commandFor(s.id));
}

let camera={x:0,y:0,w:1200,h:800},baseCamera={x:0,y:0,w:1200,h:800};
function renderGraph(){
  const svg=$('.world-svg');if(!svg||$('.research-home'))return;
  const {type,d,s,topic,topicIndex}=routeState;
  const result=knowledgeGraph({type,d,s,topic,topicIndex,doc:s?docFor(s.id):null,tab:activeTab,page:graphPage,references:s?refsFor(s.id):[]});
  graphPage=result.current;svg.innerHTML=result.markup;
  $('#legend-text').textContent=result.legend;
  $('.mind-ledger-items').innerHTML=result.ledger||'<p class="empty-note">Use the service research panel to explore this node.</p>';
  $('.mind-graph-pagination').innerHTML=`<span>${result.total} connections · Page ${result.current+1} of ${result.pages}</span><div><button id="graph-previous" ${result.current===0?'disabled':''}>← Previous nodes</button><button id="graph-next" ${result.current===result.pages-1?'disabled':''}>More nodes →</button></div>`;
  $('#graph-previous').onclick=()=>{graphPage--;renderGraph();};
  $('#graph-next').onclick=()=>{graphPage++;renderGraph();};
  const graphNodes=[...svg.querySelectorAll('.mind-graph-node')],rowHeights=[164,164,164];
  graphNodes.forEach((n,i)=>{const h=Math.max(164,n.querySelector('.mind-node-copy').scrollHeight+44);rowHeights[i%3]=Math.max(rowHeights[i%3],h);});
  const compact=matchMedia('(max-width:650px)').matches;
  const rowY=[28,28+rowHeights[0]+44,28+rowHeights[0]+rowHeights[1]+88];
  let cursor=220;const mobileY=graphNodes.map((n,i)=>{const y=cursor;cursor+=rowHeights[i%3]+28;return y;});
  const graphHeight=compact?Math.max(400,cursor):Math.max(640,rowY[2]+rowHeights[2]+28),hubY=compact?70:graphHeight/2,hubX=compact?220:480;
  svg.querySelector('.mind-hub').setAttribute('transform',`translate(${hubX} ${hubY})`);
  graphNodes.forEach((n,i)=>{const x=compact?114:i<3?24:652,y=compact?mobileY[i]:rowY[i%3],height=rowHeights[i%3];n.setAttribute('transform',`translate(${x},${y})`);n.querySelector('.mind-node-back').setAttribute('height',height);n.querySelector('foreignObject').setAttribute('height',height-44);
    const nx=compact?x:i<3?x+284:x,ny=y+height/2,dx=nx-hubX,dy=ny-hubY,length=Math.hypot(dx,dy),ux=dx/length,uy=dy/length;
    let a={x:hubX+ux*44,y:hubY+uy*44},b={x:nx,y:ny};
    if(n.dataset.incoming==='true')[a,b]=[b,a];
    const link=svg.querySelector('#mind-edge-'+i);link.setAttribute('d',`M${a.x},${a.y} C${(a.x+b.x)/2},${a.y} ${(a.x+b.x)/2},${b.y} ${b.x},${b.y}`);
    if(compact)link.setAttribute('d',n.dataset.incoming==='true'?`M${nx},${ny} H64 Q44,${ny} 44,${ny-20} V${hubY+20} Q44,${hubY} 64,${hubY} H${hubX-44}`:`M${hubX-44},${hubY} H64 Q44,${hubY} 44,${hubY+20} V${ny-20} Q44,${ny} 64,${ny} H${nx}`);
    if(n.dataset.kind!=='membership')link.setAttribute('marker-end',`url(#mind-direction-${n.dataset.kind})`);
  });
  svg.querySelector('rect[fill="url(#mind-grid)"]').setAttribute('height',graphHeight);
  baseCamera={x:0,y:0,w:compact?440:960,h:graphHeight};camera={...baseCamera};svg.parentElement.style.setProperty('--graph-aspect',`${baseCamera.w} / ${graphHeight}`);setCamera();bindMap(svg);
  if(mindPaused){svg.setCurrentTime(.1);svg.pauseAnimations();}
  if(document.fonts.status==='loading')document.fonts.ready.then(()=>{if(svg.isConnected&&svg===$('.world-svg'))renderGraph();});
}
function setCamera(){const svg=$('.world-svg');if(!svg)return;svg.setAttribute('viewBox',`${camera.x} ${camera.y} ${camera.w} ${camera.h}`);$('#zoom-label').textContent=Math.round(baseCamera.w/camera.w*100)+'%';}
function zoom(factor,center){const old={...camera};const width=Math.max(360,Math.min(2600,old.w*factor));factor=width/old.w;const p=center||{x:old.x+old.w/2,y:old.y+old.h/2};camera={x:p.x-(p.x-old.x)*factor,y:p.y-(p.y-old.y)*factor,w:width,h:old.h*factor};setCamera();}
function navigateNode(n){
  $('#graph-tooltip').classList.remove('visible');
  if(transitioning)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||n.dataset.route===location.hash){location.hash=n.dataset.route;return;}
  const svg=$('.world-svg'),start={...camera},m=n.transform.baseVal.consolidate()?.matrix;
  if(!m){location.hash=n.dataset.route;return;}
  transitioning=true;const target={x:m.e-start.w*.28,y:m.f-start.h*.28,w:start.w*.56,h:start.h*.56};let first;
  const frame=t=>{if($('.world-svg')!==svg){transitioning=false;return;}first??=t;const p=Math.min(1,(t-first)/230),ease=1-(1-p)**3;for(const key of ['x','y','w','h'])camera[key]=start[key]+(target[key]-start[key])*ease;setCamera();if(p<1)requestAnimationFrame(frame);else{transitioning=false;location.hash=n.dataset.route;}};
  requestAnimationFrame(frame);
}
function bindMap(svg){let drag=null,moved=false;const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const nodes=[...svg.querySelectorAll('.mind-graph-node')];
  const clearNodeFocus=()=>{svg.classList.remove('has-node-focus');svg.querySelectorAll('.is-node-active').forEach(el=>el.classList.remove('is-node-active'));};
  const focusConnection=n=>{clearNodeFocus();svg.classList.add('has-node-focus');n.classList.add('is-node-active');svg.querySelector('#mind-edge-'+n.dataset.edgeIndex)?.classList.add('is-node-active');};
  function highlight(n){if(routeState.type!=='universe')return;const [,kind,id]=n.dataset.route.split('/');const ids=new Set([id]);if(kind==='domain')domainById(id)?.services.forEach(x=>ids.add(x));else{docs.references.filter(r=>r.from===id||r.to===id).forEach(r=>{ids.add(r.from);ids.add(r.to);});scenariosForService(id).forEach(scenario=>scenario.services.forEach(service=>ids.add(service)));}svg.classList.add('has-focus');svg.querySelectorAll('[data-route]').forEach(el=>el.classList.toggle('is-neighbor',ids.has(el.dataset.route.split('/')[2])));svg.querySelectorAll('.map-link').forEach(el=>el.classList.toggle('is-neighbor',ids.has(el.dataset.from)&&ids.has(el.dataset.to)));}
  function tip(n,event){const [,kind,id,sub,index]=n.dataset.route.split('/'),d=kind==='domain'?domainById(id):domainFor(id),s=serviceById(id);const title=kind==='domain'?d.name:sub==='topic'?docFor(id)?.sections[Number(index)]?.title:s?.name;const description=kind==='domain'?d.description:sub==='topic'?'Follow the AWS topic and its service security context.':s?.label;const tip=$('#graph-tooltip');tip.innerHTML=`<strong>${esc(title||'Documentation')}</strong><p>${esc(description||'Explore this source-linked node.')}</p><small>${kind==='domain'?'ENTER DOMAIN':'EXPLORE NODE'} ↗</small>`;const box=n.getBoundingClientRect();tip.style.left=Math.max(12,Math.min(innerWidth-268,(event?.clientX||box.right)+18))+'px';tip.style.top=Math.max(12,Math.min(innerHeight-140,(event?.clientY||box.top)+18))+'px';tip.classList.add('visible');}
  svg.querySelectorAll('[data-route]').forEach(n=>{n.addEventListener('pointerenter',e=>{if(n.matches('.mind-graph-node'))focusConnection(n);else{highlight(n);tip(n,e);}});n.addEventListener('focus',()=>{if(n.matches('.mind-graph-node'))focusConnection(n);else{highlight(n);tip(n);}});n.addEventListener('pointerleave',()=>{if(svg.contains(document.activeElement)&&document.activeElement.matches('.mind-graph-node'))focusConnection(document.activeElement);else clearNodeFocus();svg.classList.remove('has-focus');$('#graph-tooltip').classList.remove('visible');});n.addEventListener('blur',()=>{clearNodeFocus();svg.classList.remove('has-focus');$('#graph-tooltip').classList.remove('visible');});});
  svg.querySelectorAll('[data-route]').forEach(n=>{n.onclick=e=>{if(moved)return;e.stopPropagation();navigateNode(n);};n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();navigateNode(n);}};});
  svg.onpointerdown=e=>{if(e.button!==0)return;const p=point(e);drag={p,x:camera.x,y:camera.y,screenX:e.clientX,screenY:e.clientY};moved=false;if(!e.target.closest('[data-route]'))svg.setPointerCapture(e.pointerId);};
  svg.onpointermove=e=>{if(!drag)return;if(Math.hypot(e.clientX-drag.screenX,e.clientY-drag.screenY)>5)moved=true;if(!moved)return;const p=point(e);camera.x+=drag.p.x-p.x;camera.y+=drag.p.y-p.y;setCamera();};
  const end=()=>{drag=null;setTimeout(()=>{moved=false;},0);};svg.onpointerup=end;svg.onpointercancel=end;svg.onlostpointercapture=end;
  svg.onwheel=e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoom(Math.exp(Math.max(-100,Math.min(100,e.deltaY))*.0015),point(e));};
  svg.onkeydown=e=>{
    const node=e.target.closest('.mind-graph-node'),i=nodes.indexOf(node);
    if(node&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)){
      e.preventDefault();const compact=matchMedia('(max-width:650px)').matches;
      const next=e.key==='Home'?0:e.key==='End'?nodes.length-1:compact?Math.max(0,Math.min(nodes.length-1,i+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1))):e.key==='ArrowRight'?(i<3&&nodes[i+3]?i+3:i):e.key==='ArrowLeft'?(i>=3?i-3:i):Math.max(i<3?0:3,Math.min(i<3?Math.min(2,nodes.length-1):nodes.length-1,i+(e.key==='ArrowDown'?1:-1)));
      nodes[next].focus();return;
    }
    if(e.key==='Escape'){svg.focus({preventScroll:true});clearNodeFocus();return;}
    if(e.target!==svg)return;const moves={ArrowLeft:[-60,0],ArrowRight:[60,0],ArrowUp:[0,-60],ArrowDown:[0,60]};if(moves[e.key]){e.preventDefault();camera.x+=moves[e.key][0];camera.y+=moves[e.key][1];setCamera();}if(e.key==='+'||e.key==='=')zoom(.8);if(e.key==='-')zoom(1.25);if(e.key==='Home'){$('#zoom-fit').click();}
  };
  $('#zoom-in').onclick=()=>zoom(.8);$('#zoom-out').onclick=()=>zoom(1.25);$('#zoom-fit').onclick=()=>{camera={...baseCamera};setCamera();};
}

function decoratePage(){const page=$('.map-page');if(!page)return;const {type,d,s,topic}=routeState;
  page.classList.toggle('universe-view',type==='universe');
  if(type==='universe'){
    $('.heading-row').insertAdjacentHTML('afterbegin','<div class="map-overline">MAP THE ATTACK SURFACE</div>');
    page.insertAdjacentHTML('beforeend',`<div class="scene-switch" role="group" aria-label="Graph detail"><button data-detail="overview" class="${!universeDetail?'active':''}" aria-pressed="${!universeDetail}">Security domains <span>08</span></button><button data-detail="services" class="${universeDetail?'active':''}" aria-pressed="${universeDetail}">Attack surface <span>${services.length}</span></button></div><nav class="domain-dock" aria-label="Quick domain navigation">${domains.map(v=>`<a href="#/domain/${v.id}" style="--color:${v.color}">${icon(v.icon)}${esc(v.short)}</a>`).join('')}</nav>`);
    page.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>{universeDetail=b.dataset.detail==='services';page.querySelectorAll('[data-detail]').forEach(el=>{const active=el===b;el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active));});renderGraph();});
    const intro=document.createElement('div');intro.className='home-intro';intro.append(page.querySelector('.map-header'),page.querySelector('.inspector'));page.prepend(intro);
    const controls=document.createElement('div');controls.className='home-controls';controls.append(page.querySelector('.depth-bar'),page.querySelector('.map-bottom'));page.append(controls);
  }else{
    const thisRoute=location.hash||'#/',label=topic?.title||s?.name||d?.name;
    if(visits[0]?.url!==thisRoute){visits.unshift({url:thisRoute,label});visits.splice(7);}
    page.insertAdjacentHTML('beforeend',`<div class="reading-controls">${s?`<button class="bookmark-button ${saved.includes(s.id)?'saved':''}" aria-pressed="${saved.includes(s.id)}" id="save-service">${saved.includes(s.id)?'✓ Saved':'＋ Save service'}</button>`:''}<button id="focus-graph" aria-pressed="false">⤢ Focus graph</button></div>${visits.length>1?`<nav class="trail-history" aria-label="Recently explored"><span>TRAIL</span>${visits.slice(1,4).reverse().map(v=>`<a href="${esc(v.url)}">${esc(v.label)}</a>`).join('')}</nav>`:''}`);
    $('#focus-graph').onclick=()=>{const focused=page.classList.toggle('is-focus');$('#focus-graph').setAttribute('aria-pressed',String(focused));$('#focus-graph').textContent=focused?'↙ Show details':'⤢ Focus graph';$('#focus-graph').classList.toggle('focus-active',focused);};
    if(s)$('#save-service').onclick=()=>{const exists=saved.includes(s.id);saved=exists?saved.filter(id=>id!==s.id):[...saved,s.id];try{localStorage.setItem('trace-saved',JSON.stringify(saved));}catch{}$('#save-service').textContent=exists?'＋ Save service':'✓ Saved';$('#save-service').classList.toggle('saved',!exists);$('#save-service').setAttribute('aria-pressed',String(!exists));announce(exists?'Service removed from saved list':'Service saved. Find it with the Saved filter in the service library.');};
  }
}

const explorerButton=document.createElement('button');explorerButton.className='explorer-toggle';explorerButton.setAttribute('aria-expanded','false');explorerButton.setAttribute('aria-controls','domain-nav');explorerButton.innerHTML=icon('layers')+'<span>Domains</span>';explorerButton.setAttribute('aria-label','Browse security domains');document.querySelector('.top-actions').prepend(explorerButton);
function closeExplorer(){const wasOpen=$('.sidebar').classList.contains('is-open');$('.sidebar').classList.remove('is-open');explorerButton.setAttribute('aria-expanded','false');return wasOpen;}
explorerButton.onclick=()=>{const open=$('.sidebar').classList.toggle('is-open');explorerButton.setAttribute('aria-expanded',String(open));};
document.addEventListener('click',e=>{if(!e.target.closest('.sidebar')&&!e.target.closest('.explorer-toggle'))closeExplorer();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeExplorer())explorerButton.focus();if(e.target.matches('[role="tab"]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const tabs=[...e.target.closest('[role="tablist"]').querySelectorAll('[role="tab"]')],i=tabs.indexOf(e.target);tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length].click();}});
window.addEventListener('hashchange',()=>{$('#graph-tooltip').classList.remove('visible');closeExplorer();});


function attackPaths(){
  routeState={type:'paths'};
  mountPathIndex($('#view'));
  document.title='AWS attack paths - TRACE';
}

function scenarioPage(id,params=new URLSearchParams()){
  const scenario=scenarioById(id);if(!scenario)return notFound();
  routeState={type:'scenario',scenario};
  const sources=scenarioSources(scenario),rules=detectionCoverage(scenario.services),covered=new Set(rules.flatMap(rule=>rule.services)),gaps=scenario.services.filter(serviceId=>!covered.has(serviceId));
  $('#view').innerHTML=`<section class="content-page scenario-page">${breadcrumb([['Attack paths','#/paths'],[scenario.title]])}<article><header class="scenario-header"><div><span class="eyebrow">${esc(scenario.kicker)}</span><h1>${esc(scenario.title)}</h1><p>${esc(scenario.summary)}</p><div class="mitre-row">${scenario.mitre.map(v=>`<span>MITRE ${v}</span>`).join('')}</div></div><div class="scenario-confidence"><span>SCENARIO BASIS</span><strong>${esc(scenario.confidence)}</strong><small>Authorized testing and incident-response model</small></div></header><section class="attack-trace"><div class="section-heading"><span>01</span><div><small>ATTACK TRACE</small><h2>Follow the identity and control plane.</h2></div></div><div class="trace-stages" style="--stage-count:${scenario.stages.length}">${scenario.stages.map((stage,i)=>{const service=serviceById(stage.service),domain=domainFor(stage.service);return `<div class="trace-stage" style="--color:${domain.color}"><a class="stage-service" href="#/service/${stage.service}">${icon(domain.icon)}<span><small>STAGE ${String(i+1).padStart(2,'0')} / ${esc(domain.short.toUpperCase())}</small><strong>${esc(service.name)}</strong></span></a><h3>${esc(stage.title)}</h3><p>${esc(stage.detail)}</p><div class="stage-signal"><span>OBSERVABLE</span><p>${esc(stage.signal)}</p></div></div>`;}).join('')}</div></section><div class="response-grid"><section><div class="section-heading"><span>02</span><div><small>DETECT</small><h2>Prove the sequence.</h2></div></div><ul>${scenario.detect.map(v=>`<li>${esc(v)}</li>`).join('')}</ul></section><section><div class="section-heading"><span>03</span><div><small>CONTAIN</small><h2>Stop reach and preserve evidence.</h2></div></div><ul>${scenario.contain.map(v=>`<li>${esc(v)}</li>`).join('')}</ul></section><section><div class="section-heading"><span>04</span><div><small>HARDEN</small><h2>Close the path.</h2></div></div><ul>${scenario.harden.map(v=>`<li>${esc(v)}</li>`).join('')}</ul></section></div><section class="scenario-detections"><div class="section-heading"><span>05</span><div><small>COMMUNITY COVERAGE</small><h2>Rules that touch this path.</h2></div></div><p>These are related service-level detections, not proof that the complete scenario occurred. Use their native logic as individual signals and correlate the path with the evidence above.</p><div class="scenario-detection-grid">${rules.map(rule=>`<a href="${esc(rule.source)}" target="_blank" rel="noopener noreferrer"><span>${esc(rule.language)} · ${esc(rule.contributor)}</span><strong>${esc(rule.title)}</strong><small>${esc(rule.signals[0])}</small></a>`).join('')||'<p class="empty-note">No reviewed community rule maps to this path yet.</p>'}</div>${gaps.length?`<div class="scenario-coverage-gap"><span>VISIBLE GAPS</span><p>${gaps.map(serviceId=>esc(serviceById(serviceId).name)).join(' · ')}</p></div>`:''}</section><section class="scenario-sources"><div class="section-heading"><span>06</span><div><small>PROVENANCE</small><h2>Research behind the path.</h2></div></div><p>Attack steps are synthesized from cited labs, research, and official behavior. Sources labeled DISCOVERY ONLY supply review prompts, not evidence or text. Response actions are synthesized from AWS guidance and incident playbooks. Prerequisite permissions and evidence limits remain explicit. No private target data or exploit payloads are published.</p><div>${sources.map(v=>`<a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(v.kind)}</span><strong>${esc(v.publisher)}</strong><small>${esc(v.label)}</small></a>`).join('')}</div></section></article></section>`;
  const story=document.createElement('div');story.className='mind-story-host';$('.scenario-header').after(story);mountStory(story,scenario,{initialStage:Number(params.get('stage')||1)-1,onStageChange:({index})=>{history.replaceState(null,'',`#/scenario/${scenario.id}${index?'?stage='+(index+1):''}`);}});
  enhanceScenarioReader($('.scenario-page'));
  document.title=`${scenario.title} - TRACE`;
}

function library(){routeState={type:'library'};let filter='all';$('#view').innerHTML=`<section class="content-page">${breadcrumb([['Service library']])}<div class="content-hero"><div><span class="eyebrow">THE INDEX / ${services.length} SECURITY NODES</span><h1>Find a service.<br>Understand its place.</h1><p>Start with what a service does, then explore its connections, evidence, and defensive controls. Search a service name, event, CVE, or MITRE ID.</p></div></div><div class="library-tools"><input id="library-search" type="search" aria-label="Search service library" placeholder="Search services, CVEs, events, MITRE IDs…">${[{id:'all',short:'All services'},{id:'saved',short:'Saved'},...domains].map(d=>`<button class="filter-button ${d.id==='all'?'active':''}" data-filter="${d.id}" aria-pressed="${d.id==='all'}">${esc(d.short)}</button>`).join('')}</div><div class="library-results" id="library-count"></div><div class="library-grid" id="library-grid"></div></section>`;
 const fill=()=>{const q=$('#library-search').value.toLowerCase().trim();const items=services.filter(s=>(filter==='all'||(filter==='saved'?saved.includes(s.id):domainFor(s.id).id===filter))&&`${s.name} ${s.label} ${profileFor(s.id).boundary} ${profileFor(s.id).threats.join(' ')} ${detectionSearchText(s.id)} ${hacktricksSearchText(s.id)} ${cheatsheetSearchText(s.id)} ${counterSearchText(s.id)} ${rulehoundSearchText(s.id)} ${newsSearchText(s.id)}`.toLowerCase().includes(q));$('#library-count').textContent=`${items.length} SERVICES`;$('#library-grid').innerHTML=items.map(s=>{const d=domainFor(s.id),ruleCount=detectionsForService(s.id).length,newsCount=newsForService(s.id).length,hasResearch=Boolean(hacktricksForService(s.id));return `<a class="library-card" style="--color:${d.color}" href="#/service/${s.id}"><span class="card-arrow">↗</span><span class="library-emblem">${domainEmblem(d,s.id)}</span><span class="eyebrow">${esc(d.name.toUpperCase())}</span><h2>${esc(s.name)}</h2><p>${esc(profileFor(s.id).boundary)}</p><div class="card-source">${scenariosForService(s.id).length} attack paths / ${ruleCount} reviewed detection${ruleCount===1?'':'s'} / ${docFor(s.id)?.sections.length||0} AWS topics<br><span class="card-research-state ${hasResearch?'is-mapped':'is-gap'}">${hasResearch?'Service research mapped':'Research coverage gap'}</span>${newsCount?`<br><span class="card-research-state is-mapped">${newsCount} current reviewed update${newsCount===1?'':'s'}</span>`:''}</div></a>`;}).join('')||'<p class="empty-note">No services match. Try a broader search or another domain.</p>';};fill();$('#library-search').oninput=fill;document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b));});fill();});
}
function newsSourceIndex(state,items){
  const heading='<div class="section-heading"><span>05</span><div><small>TIME-SENSITIVE SOURCE INDEX</small><h2>Reviewed updates, bounded by time.</h2></div></div>';
  if(state.phase==='loading')return `<section class="community-source-index news-source-index">${heading}<div class="sources-note">Loading the reviewed time-sensitive snapshot. Static research and AWS documentation remain available while it resolves.</div></section>`;
  if(state.phase!=='ready')return `<section class="community-source-index news-source-index">${heading}<div class="sources-note">The time-sensitive snapshot is unavailable. The static research and AWS documentation indexes remain usable; TRACE does not treat a fetch failure as evidence that there are no relevant updates.</div></section>`;
  if(state.stale)return `<section class="community-source-index news-source-index">${heading}<div class="sources-note">The reviewed snapshot expired <time datetime="${esc(state.snapshotExpiresAt)}">${date(state.snapshotExpiresAt)}</time>. Its items are hidden until a checked refresh is published. Last generated <time datetime="${esc(state.generatedAt)}">${date(state.generatedAt)}</time>.</div></section>`;
  const covered=new Set(items.flatMap(item=>item.services));
  const note=`${items.length} current approved item${items.length===1?'':'s'} mapped to ${covered.size} service node${covered.size===1?'':'s'} · generated <time datetime="${esc(state.generatedAt)}">${date(state.generatedAt)}</time> · refresh by <time datetime="${esc(state.snapshotExpiresAt)}">${date(state.snapshotExpiresAt)}</time>.<br>Only explicit service mappings, HTTPS sources, review dates, and item expiry windows are eligible for display. An item is a triage prompt—not telemetry or proof of compromise. <a href="./generated/news.json">Download the reviewed snapshot ↗</a>`;
  const cards=items.map(item=>{const mapped=item.services.map(serviceById).filter(Boolean).map(service=>service.name);return `<a href="${esc(item.source.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(item.source.kindLabel)} · ${esc(item.source.publisher)}</span><h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p><small>${mapped.map(esc).join(' · ')} · expires ${date(item.expiresAt)} ↗</small></a>`;}).join('');
  return `<section class="community-source-index news-source-index">${heading}<div class="sources-note">${note}</div>${cards?`<div class="reference-grid news-source-grid">${cards}</div>`:''}</section>`;
}
function sources(){
  routeState={type:'sources'};
  const research=Object.values(researchSources),detectionCovered=services.filter(s=>detectionsForService(s.id).length),detectionGaps=services.filter(s=>!detectionsForService(s.id).length);
  const newsState=newsSnapshotState(),newsItems=currentNewsItems();
  const researchGroups=domains.map(domain=>({domain,items:hacktricksServiceResearch.filter(item=>domain.services.includes(item.service))}));
  const researchGaps=hacktricksCoverageGaps.map(serviceById);
  $('#view').innerHTML=`<section class="content-page sources-page">
    ${breadcrumb([['Sources & methodology']])}
    <div class="content-hero"><div><span class="eyebrow">TRACEABLE BY DESIGN</span><h1>Every claim has<br>a way back.</h1><p>AWS documentation defines service behavior. Reviewed current intel, community research, and detections preserve their original provenance, coverage limits, and native language.</p></div></div>
    <div class="source-principles"><div><span>01</span><strong>Official behavior</strong><p>AWS service guides define features, controls, events, and limitations.</p></div><div><span>02</span><strong>Source-specific research</strong><p>Community material is mapped only where a direct service page supports the node, with a reviewed source snapshot attached.</p></div><div><span>03</span><strong>Evidence before verdict</strong><p>A research lead or rule match is not a verdict. Prerequisites, false positives, scenario limits, and coverage gaps travel with it.</p></div></div>
    <section class="reference-catalog"><div class="section-heading"><span>01</span><div><small>RESEARCH INDEX</small><h2>Tools, labs, references, and playbooks.</h2></div></div><div class="reference-grid">${research.map(v=>`<a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(v.kind)}</span><h3>${esc(v.publisher)}</h3><p>${esc(v.label)}</p><small>Open source ↗</small></a>`).join('')}</div></section>
    ${fieldMethodologySection()}
    <section class="hacktricks-source-index"><div class="section-heading"><span>03</span><div><small>HACKTRICKS SERVICE MAP</small><h2>${hacktricksServiceResearch.length} exact service mappings. ${researchGaps.length} explicit gaps.</h2></div></div><div class="sources-note">Each card links to the live HackTricks page and was checked against source commit <a href="https://github.com/HackTricks-wiki/hacktricks-cloud/tree/${hacktricksReviewCommit}" target="_blank" rel="noopener noreferrer">${hacktricksReviewCommit.slice(0,7)} ↗</a> on ${esc(hacktricksReviewDate)}. AWS documentation remains authoritative for service behavior.<br>Direct service pages were not found for: ${researchGaps.map(service=>`<a href="#/service/${service.id}">${esc(service.name)}</a>`).join(' · ')}.</div><div class="hacktricks-domain-grid">${researchGroups.map(({domain,items})=>`<section class="hacktricks-domain" style="--color:${domain.color}"><header><span>${esc(domain.short.toUpperCase())}</span><strong>${items.length} MAPPED</strong></header><div>${items.map(item=>`<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(serviceById(item.service).name)}</span><strong>${esc(item.title)}</strong><small>${esc(item.focus.join(' · '))} ↗</small></a>`).join('')||'<p>No direct service page mapped.</p>'}</div></section>`).join('')}</div></section>
    <section class="community-source-index"><div class="section-heading"><span>04</span><div><small>COMMUNITY DETECTION INDEX</small><h2>${communityDetections.length} reviewed rules. Original language intact.</h2></div></div><div class="sources-note">${communityDetections.length} community rules mapped to ${detectionCovered.length} of ${services.length} service nodes · reviewed ${esc(detectionReviewDate)}.<br>Unmapped nodes remain explicit: ${detectionGaps.map(s=>esc(s.name)).join(' · ')}.</div><div class="community-source-grid">${communityDetections.map(rule=>`<a href="${esc(rule.source)}" target="_blank" rel="noopener noreferrer"><span>${esc(rule.language)} · ${esc(rule.contributor)}</span><h3>${esc(rule.title)}</h3><p>${esc(rule.summary)}</p><small>${esc(rule.basis)}${rule.mitre.length?' · '+rule.mitre.map(id=>'MITRE '+id).join(' · '):''} ↗</small></a>`).join('')}</div><div class="community-index-actions">${linkOut(detectionLibraryUrl,'Browse AWS detections on detections.ai','source-button')}</div><div class="rulehound-source-mount" aria-busy="${rulehoundState().phase==='loading'}">${rulehoundSourceIndex()}</div></section>
    <div class="news-source-mount" aria-busy="${newsState.phase==='loading'}">${newsSourceIndex(newsState,newsItems)}</div>
    <section class="aws-source-index"><div class="section-heading"><span>06</span><div><small>AWS SERVICE INDEX</small><h2>Imported documentation provenance.</h2></div></div><div class="sources-note">${docs.stats.fetched} of ${services.length} selected service pages imported / ${docs.stats.sections} headings / ${docs.stats.references} cross-service references.<br>Attack-path lines are analyst synthesis and are labeled separately from documented AWS relationships. Domains are editorial security groupings, not live account inventory.</div><div class="source-table-wrap"><table class="source-table"><thead><tr><th>SERVICE</th><th>DOMAIN</th><th>RULES</th><th>LAST FETCHED</th><th>OFFICIAL SOURCE</th></tr></thead><tbody>${services.map(s=>{const d=docFor(s.id);return `<tr><td><a href="#/service/${s.id}">${esc(s.name)}</a></td><td><span class="source-kind">${esc(domainFor(s.id).short.toUpperCase())}</span></td><td>${detectionsForService(s.id).length}</td><td>${date(d?.fetchedAt)}</td><td>${linkOut(profileFor(s.id).source,'Security guide')}</td></tr>`;}).join('')}</tbody></table></div><div class="sources-note methodology-note">The documentation importer publishes titles, anchors, headings, short attributed excerpts, retrieval dates, and hashes; it does not mirror articles. Community research summaries are constrained to reviewed source pages. Discovery-only corpora contribute review prompts—not prose, detections, mappings, or evidence. Detection cards preserve rule provenance and summarize only what was publicly reviewable. Field mappings and thresholds must be validated in the destination platform. <a href="./generated/docs.json">Download the documentation index ↗</a></div></section>
  </section>`;
  document.title='Sources and methodology - TRACE';
  enhanceSourceReader($('.sources-page'));
  $('.source-principles').insertAdjacentHTML('afterend',`<section class="sources-note evidence-source-note"><strong>${evidenceGuides.length} AWS evidence collection guides · reviewed ${evidenceReviewDate}</strong><p>New collection notes separate prerequisites, observable records, and documented limits for CloudTrail, VPC, EKS, Lambda, and S3.</p><a href="#/evidence">Open the evidence workspace and original AWS sources ↗</a></section>`);
}
function concept(id){const article=insights.find(x=>x.id===id);if(!article)return notFound();routeState={type:'concept'};$('#view').innerHTML=`<section class="content-page">${breadcrumb([['Concepts'],[article.title]])}<article class="article"><span class="eyebrow">${esc(article.tag)} · SOURCE-BASED EXPLANATION</span><h1>${esc(article.title)}</h1><p>${esc(article.description)}</p><div class="article-flow">${article.services.map((id,i)=>`${i?'<span>↔</span>':''}<a href="#/service/${id}" style="--color:${domainFor(id).color}">${esc(serviceById(id).name)}</a>`).join('')}</div><p>${esc(article.body)}</p><div class="sources-note">The diagram groups the services discussed in this concept; the source links below explain their relationship.</div>${[article.source,...article.sources||[]].map(url=>linkOut(url,'Read the supporting AWS documentation','source-button')).join('')}</article></section>`;}
function notFound(){routeState={type:'404'};document.title='Find your place - TRACE';$('#view').innerHTML=`<section class="content-page route-recovery"><span class="eyebrow">LET’S GET YOU BACK TO THE ATLAS</span><h1>This link doesn’t<br>match a page.</h1><p>The address may be incomplete or from an older version. Your next step is below.</p><div class="recovery-links"><a href="#/"><strong>Explore the map</strong><span>40 connected AWS services →</span></a><a href="#/paths"><strong>Follow an investigation</strong><span>21 sourced research paths →</span></a><a href="#/coverage"><strong>Review coverage</strong><span>Documentation and mapping gaps →</span></a></div><button class="recovery-search">Search the atlas</button></section>`;$('.recovery-search').onclick=openSearch;}
function route(){
  cleanupMindPage();cleanupResearchHome();cleanupMindPage=()=>{};cleanupResearchHome=()=>{};graphPage=0;
  const {type,id,sub,index,params}=parseRoute(location.hash);activeTab='intel';graphMode='security';
  if(type==='library')library();
  else if(type==='coverage'){routeState={type};mountCoverage($('#view'),{documents:docs.documents,docsAvailable:!loadError});document.title='Research coverage - TRACE';}
  else if(type==='evidence'){routeState={type};mountEvidence($('#view'),params);document.title='Evidence workspace - TRACE';}
  else if(type==='paths')attackPaths();
  else if(type==='scenario')scenarioPage(id,params);
  else if(type==='sources')sources();
  else if(type==='concept')concept(id);
  else if(type==='domain')mapPage('domain',id);
  else if(type==='service'){if(['intel','evidence','detections','defense','docs'].includes(params.get('tab')))activeTab=params.get('tab');mapPage('service',id,sub==='topic'?Number(index):undefined);}
  else if(!type){routeState={type:'home'};cleanupResearchHome=mountResearchHome($('#view'),{topicCount:docs.stats.sections,openSearch,initialLesson:params.get('learn')});}
  else notFound();
  if(routeState.type==='sources')$('#view .content-hero')?.insertAdjacentHTML('afterend',sourceJourneyMarkup());
  const nav=type==='scenario'?'paths':['service','domain'].includes(type)?'library':['library','paths','coverage','evidence','sources'].includes(type)?type:'map';
  document.querySelectorAll('[data-nav]').forEach(a=>{const active=a.dataset.nav===nav;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  document.querySelectorAll('[data-domain]').forEach(a=>a.classList.toggle('active',a.dataset.domain===(type==='domain'?id:domainFor(id)?.id)));
  document.body.dataset.page=routeState.type||type||'home';window.scrollTo(0,0);announce(document.querySelector('h1')?.textContent||'Atlas updated');
}
function openSearch(){const dialog=$('#search-dialog');if(!dialog.open)dialog.showModal();$('#search-input').value='';searchResults('');$('#search-input').focus();}
function searchResults(query){
  const q=query.toLowerCase().trim();
  const results=[
    ...services.filter(s=>`${s.name} ${s.label} ${profileFor(s.id).boundary} ${profileFor(s.id).threats.join(' ')} ${detectionSearchText(s.id)} ${hacktricksSearchText(s.id)} ${cheatsheetSearchText(s.id)} ${counterSearchText(s.id)} ${rulehoundSearchText(s.id)} ${newsSearchText(s.id)}`.toLowerCase().includes(q)).map(s=>({label:s.name,sub:s.label,url:`#/service/${s.id}`,d:domainFor(s.id)})),
    ...domains.filter(d=>d.name.toLowerCase().includes(q)).map(d=>({label:d.name,sub:'Architecture domain',url:`#/domain/${d.id}`,d}))
  ];
  if(q.length>=2){
    // Reserve room for investigations; broad service matches must not hide them.
    const paths=scenarios.filter(s=>scenarioSearchText(s).includes(q)).map(s=>({label:s.title,sub:`Research path · ${s.stages.length} stages`,url:`#/scenario/${s.id}`,d:domainFor(s.stages[0].service)}));
    results.splice(Math.min(results.length,6),0,...paths);
    evidenceGuides.filter(g=>[g.title,g.category,g.availability,g.prerequisite,g.limitation,...g.services].join(' ').toLowerCase().includes(q)).forEach(g=>results.push({label:g.title,sub:'Evidence guide · '+g.availability,url:'#/evidence?service='+g.services[0],d:domainFor(g.services[0])}));
    currentNewsItems().filter(item=>`${item.title} ${item.summary} ${item.whyItMatters} ${item.source.publisher} ${item.mapping.flatMap(entry=>[entry.term,entry.basis]).join(' ')} ${item.checks.join(' ')}`.toLowerCase().includes(q)).forEach(item=>{const serviceId=item.services.find(id=>serviceById(id));if(serviceId)results.push({label:item.title,sub:`Time-sensitive intel · ${item.services.length} mapped node${item.services.length===1?'':'s'}`,url:`#/service/${serviceId}`,d:domainFor(serviceId)});});
    communityDetections.filter(rule=>`${rule.title} ${rule.summary} ${rule.language} ${rule.contributor} ${rule.signals.join(' ')} ${rule.mitre.join(' ')}`.toLowerCase().includes(q)).forEach(rule=>{const serviceId=rule.services[0];results.push({label:rule.title,sub:`${rule.language} detection · ${serviceById(serviceId).name}`,url:`#/service/${serviceId}`,d:domainFor(serviceId)});});
    docs.documents.filter(d=>d.status==='ok').forEach(doc=>doc.sections.forEach((t,i)=>{if(t.title.toLowerCase().includes(q))results.push({label:t.title,sub:serviceById(doc.id).name+' · Source topic',url:`#/service/${doc.id}/topic/${i}`,d:domainFor(doc.id)});}));
  }
  $('#search-results').innerHTML=results.slice(0,30).map(r=>`<a class="search-result" style="--color:${r.d.color}" href="${r.url}">${icon(r.d.icon)}<span>${esc(r.label)}<small>${esc(r.sub)}</small></span><span class="result-arrow">↗</span></a>`).join('')||'<p class="empty-note" style="padding:15px">No matching results. Try a service name, scenario, event, reviewed update, MITRE ID, rule title, or AWS topic.</p>';
  $('#search-results').querySelectorAll('a').forEach(a=>a.onclick=()=>$('#search-dialog').close());
}
$('.search-launch').onclick=openSearch;$('#search-input').oninput=e=>searchResults(e.target.value);$('#search-close').onclick=()=>$('#search-dialog').close();$('#search-dialog').onclick=e=>{if(e.target===$('#search-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();}});window.addEventListener('hashchange',route);route();
$('#search-dialog').addEventListener('keydown',e=>{const results=[...$('#search-results').querySelectorAll('a')];if(!results.length)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const index=results.indexOf(document.activeElement);const next=index<0?(e.key==='ArrowDown'?0:results.length-1):(index+(e.key==='ArrowDown'?1:results.length-1))%results.length;results[next].focus();}else if(e.key==='Enter'&&e.target===$('#search-input')){e.preventDefault();results[0].click();}});
matchMedia('(max-width:650px)').addEventListener('change',()=>{if($('.world-svg')&&!$('.research-home'))renderGraph();});
