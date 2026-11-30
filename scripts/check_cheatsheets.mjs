import assert from 'node:assert/strict';
import {services} from '../catalog.js';
import {researchSources} from '../scenario-data.js';
import {rayrt,pentestBook,pentestBookCommit,pentestBookAnchors,rayrtServiceCommands,rayrtAccountWide,pentestBookServiceCommands,pentestBookAccountWide,pentestBookSections,cheatsheetsForService,cheatsheetCommandCount,cheatsheetSearchText} from '../cheatsheet-data.js';

const serviceIds=new Set(services.map(service=>service.id));

// RayRT is CC BY 4.0: copying is allowed with attribution and a list of changes.
assert.equal(rayrt.license,'CC BY 4.0');
assert.equal(rayrt.licenseUrl,'https://creativecommons.org/licenses/by/4.0/');
assert.ok(rayrt.author&&rayrt.title&&rayrt.url.startsWith('https://'),'RayRT attribution is incomplete');
assert.ok(rayrt.changes.length>=1,'CC BY requires TRACE to state its changes');

// Pentest Book publishes no license: commands only, attributed, commit-pinned.
assert.match(pentestBookCommit,/^[0-9a-f]{40}$/);
assert.ok(pentestBook.reviewedSource.includes(`/blob/${pentestBookCommit}/enumeration/cloud/aws.md`),'Pentest Book source must stay commit-pinned');
assert.ok(pentestBook.author&&pentestBook.title&&pentestBook.license&&pentestBook.notCopied,'Pentest Book attribution is incomplete');
assert.ok(pentestBook.changes.length>=1,'State how TRACE changed the Pentest Book commands');

const checkGroups=(groups,where)=>{
  assert.ok(groups.length>=1,where+': expected at least one command group');
  for(const item of groups){
    assert.ok(item.title,where+': command group without a title');
    assert.ok(item.commands.length>=1,where+': empty command group '+item.title);
    for(const entry of item.commands)assert.ok(entry.label&&entry.code,where+': incomplete command in '+item.title);
  }
};
for(const [label,mapping] of [['RayRT',rayrtServiceCommands],['Pentest Book',pentestBookServiceCommands]]){
  for(const [id,groups] of Object.entries(mapping)){
    assert.ok(serviceIds.has(id),`${label} commands mapped to unknown service ${id}`);
    checkGroups(groups,`${label} ${id}`);
  }
}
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
    assert.ok(item.heading&&item.focus,id+': incomplete section summary');
    assert.equal(item.url,`${pentestBook.url}#${item.anchor}`);
    assert.equal(item.reviewedSource,`${pentestBook.reviewedSource}#${item.anchor}`);
  }
}

// Both sources appear in the Sources page research index.
assert.equal(researchSources.rayrtCheatsheet.url,rayrt.url);
assert.equal(researchSources.pentestBookAws.url,pentestBook.reviewedSource);

const total=mapping=>Object.values(mapping).reduce((sum,groups)=>sum+cheatsheetCommandCount(groups),0);
const rayrtTotal=total(rayrtServiceCommands),bookTotal=total(pentestBookServiceCommands);
assert.equal(Object.keys(rayrtServiceCommands).length,9,'RayRT service mapping changed; review it and update this invariant');
assert.equal(rayrtTotal,71,'RayRT command set changed; review it and update this invariant');
assert.equal(Object.keys(pentestBookServiceCommands).length,16,'Pentest Book command mapping changed; review it and update this invariant');
assert.equal(bookTotal,102,'Pentest Book command set changed; review it and update this invariant');
assert.equal(Object.keys(pentestBookSections).length,13,'Pentest Book section mapping changed; review it and update this invariant');

for(const id of serviceIds){
  const {commands,bookCommands,sections}=cheatsheetsForService(id);
  assert.equal(Boolean(cheatsheetSearchText(id)),Boolean(commands.length||bookCommands.length||sections.length),id+': search text does not match mapping');
}
assert.match(cheatsheetSearchText('iam'),/list-users/);
assert.match(cheatsheetSearchText('ec2'),/X-aws-ec2-metadata-token/);

const mapped=[...serviceIds].filter(id=>rayrtServiceCommands[id]||pentestBookServiceCommands[id]||pentestBookSections[id]);
console.log(`Field cheatsheets validated: ${rayrtTotal} RayRT commands on ${Object.keys(rayrtServiceCommands).length} nodes, ${bookTotal} Pentest Book commands on ${Object.keys(pentestBookServiceCommands).length} nodes, ${mapped.length} of ${serviceIds.size} nodes covered.`);
