import assert from 'node:assert/strict';
import {services} from '../catalog.js';
import {researchSources} from '../scenario-data.js';
import {rayrt,pentestBook,pentestBookCommit,pentestBookAnchors,hacktricksMethodology,hacktricksMethodologyCommit,hacktricksMethodologySteps,hacktricksTools,hacktricksLabs,rayrtServiceCommands,rayrtAccountWide,pentestBookServiceCommands,pentestBookAccountWide,hacktricksServiceCommands,pentestBookSections,fieldPhases,fieldClassification,cheatsheetsForService,cheatsheetCommandCount,cheatsheetSearchText} from '../cheatsheet-data.js';
import {fieldCounters,counterById,countersForService,counterSearchText} from '../field-counters.js';

const serviceIds=new Set(services.map(service=>service.id));
const phaseIds=new Set(fieldPhases.map(phase=>phase.id));

// Attribution for every copied source.
assert.equal(rayrt.license,'CC BY 4.0');
assert.equal(rayrt.licenseUrl,'https://creativecommons.org/licenses/by/4.0/');
for(const [name,item] of [['RayRT',rayrt],['Pentest Book',pentestBook],['HackTricks',hacktricksMethodology]]){
  assert.ok(item.author&&item.title&&item.url.startsWith('https://'),name+': attribution is incomplete');
  assert.ok(item.changes.length>=1,name+': state how TRACE changed the copied material');
}
assert.match(pentestBookCommit,/^[0-9a-f]{40}$/);
assert.match(hacktricksMethodologyCommit,/^[0-9a-f]{40}$/);
assert.ok(pentestBook.reviewedSource.includes(`/blob/${pentestBookCommit}/enumeration/cloud/aws.md`),'Pentest Book source must stay commit-pinned');
assert.ok(hacktricksMethodology.reviewedSource.includes(`/blob/${hacktricksMethodologyCommit}/src/pentesting-cloud/aws-security/README.md`),'HackTricks source must stay commit-pinned');
assert.ok(pentestBook.notCopied,'Record which Pentest Book material is not copied');

const checkGroups=(groups,where)=>{
  assert.ok(groups.length>=1,where+': expected at least one command group');
  for(const item of groups){
    assert.ok(item.title,where+': command group without a title');
    assert.ok(item.commands.length>=1,where+': empty command group '+item.title);
    for(const entry of item.commands)assert.ok(entry.label&&entry.code,where+': incomplete command in '+item.title);
  }
};
const copied={rayrt:rayrtServiceCommands,pentestBook:pentestBookServiceCommands,hacktricks:hacktricksServiceCommands};
for(const [source,mapping] of Object.entries(copied)){
  for(const [id,groups] of Object.entries(mapping)){
    assert.ok(serviceIds.has(id),`${source} commands mapped to unknown service ${id}`);
    checkGroups(groups,`${source} ${id}`);
    assert.equal(new Set(groups.map(item=>item.title)).size,groups.length,`${source} ${id}: duplicate group title`);
    // Every copied group is classified, and every classification names a real group.
    const plan=fieldClassification[source]?.[id]||{};
    for(const item of groups){
      const entry=plan[item.title];
      assert.ok(entry,`${source} ${id}: "${item.title}" has no phase`);
      const [phase,...counters]=entry;
      assert.ok(phaseIds.has(phase),`${source} ${id}: unknown phase ${phase}`);
      for(const counterId of counters){
        const counter=counterById(counterId);
        assert.ok(counter,`${source} ${id}: unknown counter ${counterId}`);
        assert.ok(counter.services.includes(id),`${counterId} must appear on ${id}'s Defense tab to answer "${item.title}"`);
      }
    }
    for(const title of Object.keys(plan))assert.ok(groups.some(item=>item.title===title),`${source} ${id}: classification for missing group "${title}"`);
  }
}
for(const source of Object.keys(fieldClassification))
  for(const id of Object.keys(fieldClassification[source]))assert.ok(copied[source][id],`${source}: classification for service without commands: ${id}`);
checkGroups(rayrtAccountWide,'RayRT account-wide');
checkGroups(pentestBookAccountWide,'Pentest Book account-wide');

const allCode=groups=>groups.flatMap(item=>item.commands.map(entry=>entry.code)).join('\n');
const nodeCode=mapping=>Object.values(mapping).map(allCode).join('\n');
// Commands that query no TRACE node must not be attached to a neighbouring one.
assert.match(allCode(rayrtAccountWide),/aws deploy list-applications/);
assert.ok(!nodeCode(rayrtServiceCommands).includes('aws deploy '),'CodeDeploy command attached to a service node');
assert.ok(!nodeCode(pentestBookServiceCommands).includes('aws-nuke'),'Account-wide cleanup attached to a service node');
// Excluded Pentest Book material stays excluded.
const bookCode=nodeCode(pentestBookServiceCommands)+'\n'+allCode(pentestBookAccountWide);
for(const marker of ['Enumerating the buckets...','You can read the following buckets:','Should have been called','CapitalOne Hack'])
  assert.ok(!bookCode.includes(marker),'Excluded Pentest Book material was copied: '+marker);
assert.ok(!bookCode.includes('–'),'En dash left in a copied command');

for(const [id,sections] of Object.entries(pentestBookSections)){
  assert.ok(serviceIds.has(id),'Pentest Book section mapped to unknown service '+id);
  for(const item of sections){
    assert.ok(pentestBookAnchors.includes(item.anchor),id+': unverified Pentest Book anchor '+item.anchor);
    assert.equal(item.url,`${pentestBook.url}#${item.anchor}`);
  }
}

// HackTricks methodology on the Sources page.
assert.equal(hacktricksMethodologySteps.length,6);
for(const step of hacktricksMethodologySteps){
  assert.ok(step.title&&step.text,'Incomplete methodology step');
  for(const id of step.services)assert.ok(serviceIds.has(id),`Methodology step "${step.title}" links unknown service ${id}`);
}
for(const item of [...hacktricksTools.flatMap(category=>category.tools),...hacktricksLabs])assert.match(item.url,/^https?:\/\//,item.name+': tool needs a link');

// Counters: one AWS page each, and every counter answers at least one copied group.
assert.equal(new Set(fieldCounters.map(item=>item.id)).size,fieldCounters.length,'Duplicate counter id');
const answered=new Set(Object.values(fieldClassification).flatMap(byService=>Object.values(byService).flatMap(byTitle=>Object.values(byTitle).flatMap(([,...ids])=>ids))));
for(const item of fieldCounters){
  assert.ok(item.title&&item.against&&item.body,item.id+': incomplete counter');
  assert.ok(item.source?.label&&item.source.url.startsWith('https://docs.aws.amazon.com/'),item.id+': a counter cites exactly one AWS documentation page');
  for(const id of item.services)assert.ok(serviceIds.has(id),item.id+': unknown service '+id);
  if(item.limit)assert.ok(item.limitSource?.url?.startsWith('https://'),item.id+': a limit names its own source');
  for(const code of [item.check,item.fix].filter(Boolean))assert.ok(!code.includes('–'),item.id+': en dash in a command');
  assert.ok(answered.has(item.id),item.id+': counter answers no copied command group');
}

// Both sources appear in the Sources page research index.
assert.equal(researchSources.rayrtCheatsheet.url,rayrt.url);
assert.equal(researchSources.pentestBookAws.url,pentestBook.reviewedSource);
assert.equal(researchSources.hacktricksAwsMethodology.url,hacktricksMethodology.reviewedSource);

const total=mapping=>Object.values(mapping).reduce((sum,groups)=>sum+cheatsheetCommandCount(groups),0);
const counts={rayrt:total(rayrtServiceCommands),pentestBook:total(pentestBookServiceCommands),hacktricks:total(hacktricksServiceCommands)};
assert.deepEqual(counts,{rayrt:71,pentestBook:103,hacktricks:12},'Copied command set changed; review it and update this invariant');
assert.equal(fieldCounters.length,18,'Counter set changed; review it and update this invariant');

for(const id of serviceIds){
  const {groups,sections}=cheatsheetsForService(id);
  assert.equal(Boolean(cheatsheetSearchText(id)),Boolean(groups.length||sections.length),id+': search text does not match mapping');
  assert.equal(Boolean(counterSearchText(id)),countersForService(id).length>0);
  for(let i=1;i<groups.length;i++)assert.ok(fieldPhases.findIndex(p=>p.id===groups[i-1].phase)<=fieldPhases.findIndex(p=>p.id===groups[i].phase),id+': groups out of phase order');
}
assert.match(cheatsheetSearchText('iam'),/list-users/);
assert.match(counterSearchText('ec2'),/IMDSv2/);

const mapped=[...serviceIds].filter(id=>cheatsheetsForService(id).groups.length);
console.log(`Field commands validated: RayRT ${counts.rayrt}, Pentest Book ${counts.pentestBook}, HackTricks ${counts.hacktricks} on ${mapped.length} of ${serviceIds.size} nodes; ${fieldCounters.length} AWS-sourced counters.`);
