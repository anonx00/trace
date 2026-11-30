import assert from 'node:assert/strict';
import {services} from '../catalog.js';
import {researchSources} from '../scenario-data.js';
import {rayrt,pentestBook,pentestBookCommit,pentestBookAnchors,rayrtServiceCommands,rayrtAccountWide,pentestBookSections,cheatsheetsForService,cheatsheetCommandCount,cheatsheetSearchText} from '../cheatsheet-data.js';

const serviceIds=new Set(services.map(service=>service.id));

// RayRT is CC BY 4.0: copying is allowed only with attribution and a list of changes.
assert.equal(rayrt.license,'CC BY 4.0');
assert.equal(rayrt.licenseUrl,'https://creativecommons.org/licenses/by/4.0/');
assert.ok(rayrt.author&&rayrt.title&&rayrt.url.startsWith('https://'),'RayRT attribution is incomplete');
assert.ok(rayrt.changes.length>=1,'CC BY requires TRACE to state its changes');

const checkGroups=(groups,where)=>{
  assert.ok(groups.length>=1,where+': expected at least one command group');
  for(const item of groups){
    assert.ok(item.title,where+': command group without a title');
    assert.ok(item.commands.length>=1,where+': empty command group '+item.title);
    for(const entry of item.commands)assert.ok(entry.label&&entry.code,where+': incomplete command in '+item.title);
  }
};
for(const [id,groups] of Object.entries(rayrtServiceCommands)){
  assert.ok(serviceIds.has(id),'RayRT commands mapped to unknown service '+id);
  checkGroups(groups,id);
}
checkGroups(rayrtAccountWide,'account-wide');
// Commands that query no TRACE node must not be attached to a neighbouring one.
const accountWideText=rayrtAccountWide.flatMap(item=>item.commands.map(entry=>entry.code)).join('\n');
assert.match(accountWideText,/aws deploy list-applications/);
for(const groups of Object.values(rayrtServiceCommands))
  for(const item of groups)for(const entry of item.commands)assert.ok(!entry.code.includes('aws deploy '),'CodeDeploy command attached to a service node');

// Pentest Book has no license: link-only, commit-pinned, verified headings.
assert.match(pentestBookCommit,/^[0-9a-f]{40}$/);
assert.ok(pentestBook.reviewedSource.includes(`/blob/${pentestBookCommit}/enumeration/cloud/aws.md`),'Pentest Book source must stay commit-pinned');
assert.ok(!('commands' in pentestBook),'Pentest Book content must not be copied');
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

const commandTotal=Object.values(rayrtServiceCommands).reduce((total,groups)=>total+cheatsheetCommandCount(groups),0);
assert.equal(Object.keys(rayrtServiceCommands).length,9,'RayRT service mapping changed; review it and update this invariant');
assert.equal(Object.keys(pentestBookSections).length,13,'Pentest Book section mapping changed; review it and update this invariant');
assert.equal(commandTotal,71,'RayRT command set changed; review it and update this invariant');

for(const id of serviceIds){
  const {commands,sections}=cheatsheetsForService(id);
  assert.equal(Boolean(cheatsheetSearchText(id)),Boolean(commands.length||sections.length),id+': search text does not match mapping');
}
assert.match(cheatsheetSearchText('iam'),/list-users/);

const mapped=[...serviceIds].filter(id=>rayrtServiceCommands[id]||pentestBookSections[id]);
console.log(`Field cheatsheets validated: ${commandTotal} RayRT commands on ${Object.keys(rayrtServiceCommands).length} nodes, ${Object.keys(pentestBookSections).length} link-only Pentest Book mappings, ${mapped.length} of ${serviceIds.size} nodes covered.`);
