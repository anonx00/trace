import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {services} from '../catalog.js';

// Validates the published Rulehound snapshot the site loads.
const data=JSON.parse(await readFile(new URL('../generated/rulehound-aws.json',import.meta.url),'utf8'));
const serviceIds=new Set(services.map(service=>service.id));
const repos={'SigmaHQ/sigma':'Sigma','elastic/detection-rules':'Elastic','splunk/security_content':'Splunk','panther-labs/panther-analysis':'Panther','anvilogic-forge/armory':'Anvilogic'};

assert.equal(data.schema,1);
assert.match(data.source.sheet,/^https:\/\/docs\.google\.com\/spreadsheets\/d\/1P47cptGeHkjCbmeWXQ7wiQavjTa6DgeZxRW9H6hC4sY\//);
assert.ok(data.source.catalogRules>data.rules.length,'catalog total must exceed the AWS subset');
assert.ok(data.rules.length>=500,'AWS rule count is implausibly low; check the importer before publishing');
assert.equal(data.stats.awsRules,data.rules.length);
assert.equal(data.stats.mapped+data.stats.unmapped,data.rules.length);

const ids=new Set();
for(const rule of data.rules){
  assert.ok(rule.id&&!ids.has(rule.id),'missing or duplicate rule id '+rule.id);ids.add(rule.id);
  assert.ok(rule.title,rule.id+': missing title');
  const url=new URL(rule.url);
  const [owner,repo,kind]=url.pathname.split('/').filter(Boolean);
  assert.equal(url.protocol,'https:',rule.id);
  assert.equal(url.hostname,'github.com',rule.id+': rules must link to GitHub');
  assert.equal(kind,'blob',rule.id);
  assert.equal(repos[`${owner}/${repo}`],rule.vendor,rule.id+': vendor and repository disagree');
  for(const id of rule.services)assert.ok(serviceIds.has(id),rule.id+': unknown service '+id);
  assert.deepEqual(Object.keys(rule.matched).sort(),[...rule.services].sort(),rule.id+': every service needs its matched keyword');
  for(const keyword of Object.values(rule.matched))assert.ok(keyword,rule.id+': empty matched keyword');
  for(const technique of rule.techniques)assert.match(technique,/^T\d{4}(?:\.\d{3})?$/,rule.id);
}
const perService={};
for(const rule of data.rules)for(const id of rule.services)perService[id]=(perService[id]||0)+1;
assert.deepEqual(perService,Object.fromEntries(Object.entries(data.stats.services)),'stats.services is stale');

console.log(`Rulehound snapshot: ${data.rules.length} AWS rules (${data.stats.mapped} mapped to ${Object.keys(perService).length} services) from a ${data.source.catalogRules}-rule catalog.`);
