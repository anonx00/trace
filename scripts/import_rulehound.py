#!/usr/bin/env python3
"""Import AWS detection rules from the Rulehound MITRE ATT&CK detection catalog.

The catalog is a public Google Sheet that Rulehound syncs daily from Sigma,
Elastic, Splunk, Panther, Anvilogic, and Sublime rule repositories. This script
exports every tactic tab as CSV, keeps rules that target AWS telemetry, maps each
one to TRACE service nodes by keyword, and writes generated/rulehound-aws.json.

The file is rewritten only when the AWS rule set changes, so a scheduled run
with nothing new produces no commit. A shrinking catalog (for example a broken
export) aborts instead of erasing rules.

Usage:
  python scripts/import_rulehound.py            # fetch, compare, write if changed
  python scripts/import_rulehound.py --check    # validate the checked-in file only
  python scripts/import_rulehound.py --force    # accept a large drop in rule count
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'generated' / 'rulehound-aws.json'

SHEET_ID = '1P47cptGeHkjCbmeWXQ7wiQavjTa6DgeZxRW9H6hC4sY'
SHEET_URL = f'https://docs.google.com/spreadsheets/d/{SHEET_ID}/htmlview'
EXPORT_URL = f'https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid={{gid}}'
USER_AGENT = 'TRACE-rulehound-importer/1.0'
MAX_DROP = 0.2  # abort when the AWS rule count falls by more than 20%

SUMMARY_GID = '0'
# Tactic tabs as of 2 December 2026. New tabs found on the sheet are imported too.
KNOWN_TABS = {
    '10516803': 'Reconnaissance', '457923572': 'Resource Development', '9831728': 'Initial Access',
    '810426169': 'Execution', '1086838642': 'Persistence', '934885095': 'Privilege Escalation',
    '1283159271': 'Stealth', '945408554': 'Defense Impairment', '45684962': 'Credential Access',
    '302447098': 'Discovery', '277302657': 'Lateral Movement', '716531833': 'Collection',
    '918729630': 'Command and Control', '1392556665': 'Exfiltration', '1838645842': 'Impact',
    '1590375513': 'Unmapped',
}
HEADER = ['Rule ID', 'Title', 'Source', 'Technique IDs', 'Technique Names', 'Severity',
          'Platform / Log Source', 'Created', 'Source URL', 'Ingested At']

# Repositories whose rules describe AWS telemetry. Sublime rules are email
# detections (AWS brand impersonation), not AWS service telemetry.
REPOS = {
    'SigmaHQ/sigma': 'Sigma',
    'elastic/detection-rules': 'Elastic',
    'splunk/security_content': 'Splunk',
    'panther-labs/panther-analysis': 'Panther',
    'anvilogic-forge/armory': 'Anvilogic',
}
SEVERITIES = {'informational', 'info', 'low', 'medium', 'high', 'critical'}
TECHNIQUE = re.compile(r'^T\d{4}(?:\.\d{3})?$')

# Service keywords. Each pattern runs against the rule title, its file name,
# and AWS log types named in the platform field. Order does not matter; a rule
# can map to several services.
SERVICE_PATTERNS: list[tuple[str, str]] = [
    ('sts', r'\bsts\b|assume ?role|getsessiontoken|get ?session ?token|getfederationtoken|caller ?identity|temporary (?:security )?credential|role chaining|role assumed|assumed role'),
    ('s3', r'\bs3\b|bucket|s3serveraccess|\b(?:get|put|delete)objects?\b'),
    ('ec2', r'\bec2\b|\bebs\b|\bami\b|\bimds\b|instance metadata|metadata service|user ?data|key ?pair|serial console|password ?data|run ?instances|instance profile|instance.attribute|sendsshpublickey|instance connect|describe ?images|(?<!database )(?<!db )\bsnapshot(?!.*\b(?:rds|db|database)\b)'),
    ('vpc', r'\bvpc\b|flow ?log|vpcflow|network acl|\bnacl\b|route table|internet gateway|nat gateway|transit gateway|\bpeering\b|\bsubnet|direct ?connect|\bvpn\b|traffic mirror|security group|network access control list|network route|elastic ip|disassociate ?address|address ?transfer'),
    ('lambda', r'lambda'),
    ('ecs', r'\becs\b|elastic container service|task definition'),
    ('fargate', r'\bfargate\b'),
    ('eks', r'\beks\b|kubernetes|\bk8s\b|kubectl'),
    ('ecr', r'\becr\b|container registry|container image'),
    ('rds', r'\brds\b|db instance|database instance|db snapshot|database snapshot|db cluster|\baurora\b'),
    ('dynamodb', r'dynamo ?db'),
    ('efs', r'\befs\b|elastic file system'),
    ('secretsmanager', r'secrets ?manager|getsecretvalue|secret value'),
    ('kms', r'\bkms\b|key management|customer managed key|disablekey|schedulekeydeletion|key deletion'),
    ('organizations', r'\borganizations?\b|organizational units?|\bscp\b|service control polic|leave ?org|member account|new aws account|create ?account'),
    ('cognito', r'\bcognito\b|identity pool|user pool'),
    ('identity-center', r'identity center|\bsso\b|single sign.?on'),
    ('route53', r'route ?53|hosted zone|dns record|domain transfer|route53 resolver'),
    ('cloudfront', r'cloudfront'),
    ('waf', r'\bwaf\b|web ?acl'),
    ('elb', r'load ?balancer|\belbv?2?\b|\balb\b|target group'),
    ('apigateway', r'api ?gateway|execute.api'),
    ('appsync', r'appsync'),
    ('guardduty', r'guard ?duty'),
    ('cloudtrail', r'\b(?:stop ?logging|delete ?trail|update ?trail|create ?trail|put ?event ?selectors|event selectors)\b|cloudtrail (?:logs?|logging|trails?) (?:deleted|disabled|stopped|suspended|updated|created|evasion|modified)|(?:delete|stop|update|disable)[sd]? (?:the )?cloudtrail\b|\bcloudtrail (?:was )?(?:created|updated|deleted|stopped|disabled)|cloudtrail .{0,20}(?:retention|lifecycle)|cloudtrail important change|cloudtrail management events'),
    ('securityhub', r'security ?hub|securityfindingformat'),
    ('cloudwatch', r'cloudwatch(?! events)|log group|metric filter|\balarm'),
    ('config', r'aws config|config(?:uration)? (?:rule|recorder|service)|configservice|deleteconfigrule|stopconfigurationrecorder'),
    ('systemsmanager', r'\bssm\b|systems manager|session manager|run command|parameter store|sendcommand|startsession'),
    ('eventbridge', r'eventbridge|event bridge|cloudwatch events|\bputrule\b|\bputtargets\b'),
    ('sns', r'\bsns\b|simple notification'),
    ('sqs', r'\bsqs\b|simple queue'),
    ('stepfunctions', r'step ?functions?|state machine'),
    ('codepipeline', r'code ?pipeline'),
    ('cloudformation', r'cloud ?formation|stack ?set'),
    ('athena', r'\bathena\b'),
    ('kinesis', r'\bkinesis\b'),
    ('opensearch', r'opensearch|elasticsearch service'),
    ('backup', r'aws backup|backup (?:vault|plan|job)|recovery point'),
]
# IAM matches only when no more specific service did, so "bucket policy" stays S3.
IAM_SPECIFIC = r'\biam\b|access ?key|login ?profile|\bmfa\b|multi.?factor|single.?factor|password (?:policy|spray|recovery|changed)|root (?:account|user|password)|console ?(?:login|authentication)|createuser|create ?user|create ?group|setdefaultpolicyversion|signin ?token|\bsign.?in\b|\blogin\b|brute.?forc|failed (?:login|authentication)|failing to authenticate|saml|oidc provider|permissions? boundar'
# IAM entity actions named explicitly, so 'bucket policy' or a Bedrock guardrail "policy" never maps here.
IAM_GENERIC = r'(?:add|remove)[sd]? user|user (?:creation|deletion|created|deleted)|new user|backdoor user|(?:attach|put|detach)\w* (?:or put )?(?:role |user |group )?polic|policy version|(?:role|user|group) polic|privilege escalation'
COMPILED = [(service, re.compile(pattern, re.I)) for service, pattern in SERVICE_PATTERNS]
IAM_SPECIFIC_RE = re.compile(IAM_SPECIFIC, re.I)
IAM_GENERIC_RE = re.compile(IAM_GENERIC, re.I)


def fetch(url: str, attempts: int = 3) -> str:
    last: Exception | None = None
    for attempt in range(attempts):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
            with urllib.request.urlopen(req, timeout=60) as resp:
                if resp.status != 200:
                    raise RuntimeError(f'{url}: HTTP {resp.status}')
                return resp.read().decode('utf-8-sig')
        except Exception as exc:  # network errors are retried, then raised
            last = exc
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f'Could not fetch {url}: {last}')


def discover_tabs(html: str) -> dict[str, str]:
    found = {gid: name for name, gid in re.findall(r'\{name:\s*"([^"]+)"[^}]*?gid:\s*"?(\d+)', html)}
    found.pop(SUMMARY_GID, None)
    tabs = dict(KNOWN_TABS)
    tabs.update(found)
    return tabs


def parse_summary(text: str) -> dict:
    rows = list(csv.reader(io.StringIO(text)))
    summary = {'title': rows[0][0] if rows and rows[0] else '', 'syncedAt': '', 'catalogRules': 0, 'repositories': {}}
    in_sources = False
    for row in rows:
        cells = [cell.strip() for cell in row] + ['', '', '', '']
        if cells[0].startswith('Last Checked'):
            summary['syncedAt'] = cells[1]
            if cells[2] == 'Total Unique Rules' and cells[3].isdigit():
                summary['catalogRules'] = int(cells[3])
        elif cells[0] == 'Rule Source':
            in_sources = True
        elif in_sources and cells[0]:
            if re.fullmatch(r'[0-9a-f]{7,40}', cells[2]):
                summary['repositories'][cells[0]] = {'rules': int(cells[1]) if cells[1].isdigit() else None, 'commit': cells[2]}
    if not summary['syncedAt'] or not summary['catalogRules']:
        raise RuntimeError('Summary tab no longer has the expected sync time and rule total')
    return summary


def parse_tab(text: str, tab: str):
    reader = csv.reader(io.StringIO(text))
    header = next(reader, [])
    if [cell.strip() for cell in header] != HEADER:
        raise RuntimeError(f'Tab "{tab}" header changed: {header}')
    for row in reader:
        if len(row) >= len(HEADER) and row[0].strip():
            yield dict(zip(HEADER, (cell.strip() for cell in row)))


def repo_and_path(url: str) -> tuple[str, str]:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != 'https' or parsed.netloc != 'github.com':
        return '', ''
    parts = parsed.path.strip('/').split('/')
    if len(parts) < 5 or parts[2] != 'blob':
        return '', ''
    return f'{parts[0]}/{parts[1]}', '/'.join(parts[4:])


def is_aws(row: dict) -> bool:
    repo, path = repo_and_path(row['Source URL'])
    if repo not in REPOS or '/_deprecated/' in f'/{path}':
        return False
    return bool(
        re.search(r'\b(aws|amazon)\b', row['Platform / Log Source'], re.I)
        or re.search(r'(^|[/_.-])aws([/_.-]|$)', path, re.I)
        or re.search(r'\bAWS\b', row['Title'])
    )


def match_text(row: dict) -> str:
    _, path = repo_and_path(row['Source URL'])
    stem = re.sub(r'\.(ya?ml|toml|py|json)$', '', path.rsplit('/', 1)[-1])
    # Log-source names (CloudTrail, splunk, snowflake) describe where a rule runs, not what it watches.
    stem = re.sub(r'(?:^|[_-])(?:aws ?cloudtrail|awscloudtrail|splunk|snowflake)(?=[_-]|$)', ' ', stem)
    stem = re.sub(r'^aws_cloudtrail_', 'aws_', stem)
    stem = re.sub(r'_cloudtrail$', '', stem)
    # Elastic file names start with the ATT&CK tactic, which is not a service signal.
    stem = re.sub(r'^(?:reconnaissance|resource_development|initial_access|execution|persistence|privilege_escalation|defense_evasion|credential_access|discovery|lateral_movement|collection|command_and_control|exfiltration|impact|genai)_', '', stem)
    platform_types = ' '.join(t for t in re.findall(r'(?:AWS|Amazon)\.(\w+)', row['Platform / Log Source']) if t != 'CloudTrail')
    return ' '.join([row['Title'], re.sub(r'[_-]+', ' ', stem), platform_types])


def map_services(row: dict) -> dict[str, str]:
    text = match_text(row)
    matched: dict[str, str] = {}
    for service, pattern in COMPILED:
        hit = pattern.search(text)
        if hit:
            matched[service] = hit.group(0).strip().lower()
    hit = IAM_SPECIFIC_RE.search(text) or IAM_GENERIC_RE.search(text)
    if hit:
        matched['iam'] = hit.group(0).strip().lower()
    return dict(sorted(matched.items()))


def split_list(value: str) -> list[str]:
    return [item.strip() for item in value.split(',') if item.strip()]


def build_rule(row: dict, tactics: set[str]) -> dict:
    repo, _ = repo_and_path(row['Source URL'])
    techniques = [item for item in split_list(row['Technique IDs']) if TECHNIQUE.match(item)]
    severity = row['Severity'].strip().lower()
    matched = map_services(row)
    return {
        'id': row['Rule ID'],
        'title': row['Title'],
        'vendor': REPOS[repo],
        'url': row['Source URL'],
        'severity': severity if severity in SEVERITIES else '',
        'techniques': techniques,
        'tactics': sorted(tactics - {'Unmapped'}),
        'services': list(matched),
        'matched': matched,
    }


def collect(summary_text: str, tab_texts: dict[str, str]) -> tuple[dict, list[dict]]:
    summary = parse_summary(summary_text)
    rows: dict[str, dict] = {}
    tactics: dict[str, set[str]] = {}
    for tab, text in tab_texts.items():
        for row in parse_tab(text, tab):
            rows.setdefault(row['Rule ID'], row)
            tactics.setdefault(row['Rule ID'], set()).add(tab)
    rules = [build_rule(row, tactics[rid]) for rid, row in rows.items() if is_aws(row)]
    rules.sort(key=lambda rule: (rule['title'].lower(), rule['vendor'], rule['id']))
    return summary, rules


def snapshot(summary: dict, rules: list[dict], tabs: int) -> dict:
    services: dict[str, int] = {}
    for rule in rules:
        for service in rule['services']:
            services[service] = services.get(service, 0) + 1
    vendors: dict[str, int] = {}
    for rule in rules:
        vendors[rule['vendor']] = vendors.get(rule['vendor'], 0) + 1
    return {
        'schema': 1,
        'source': {
            'name': summary['title'] or 'Rulehound MITRE ATT&CK Detection Rules Catalog',
            'sheet': SHEET_URL,
            'catalogSyncedAt': summary['syncedAt'],
            'catalogRules': summary['catalogRules'],
            'tabs': tabs,
            'repositories': summary['repositories'],
        },
        'importedAt': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'stats': {
            'awsRules': len(rules),
            'mapped': sum(1 for rule in rules if rule['services']),
            'unmapped': sum(1 for rule in rules if not rule['services']),
            'vendors': dict(sorted(vendors.items())),
            'services': dict(sorted(services.items())),
        },
        'rules': rules,
    }


def render(data: dict) -> str:
    """One rule per line, so a daily diff shows exactly which rules changed."""
    head = {key: value for key, value in data.items() if key != 'rules'}
    compact = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    lines = ',\n'.join(compact(rule) for rule in data['rules'])
    return compact(head)[:-1] + ',"rules":[\n' + lines + '\n]}\n'


def validate(data: dict) -> list[str]:
    errors: list[str] = []
    if data.get('schema') != 1:
        errors.append('schema must be 1')
    rules = data.get('rules')
    if not isinstance(rules, list) or not rules:
        return errors + ['rules must be a non-empty list']
    seen: set[str] = set()
    for rule in rules:
        rid = rule.get('id', '')
        if not rid or rid in seen:
            errors.append(f'missing or duplicate id: {rid!r}')
        seen.add(rid)
        repo, _ = repo_and_path(rule.get('url', ''))
        if repo not in REPOS or rule.get('vendor') != REPOS[repo]:
            errors.append(f'{rid}: url must point to an allowed GitHub repository')
        if not rule.get('title'):
            errors.append(f'{rid}: missing title')
        if any(not TECHNIQUE.match(t) for t in rule.get('techniques', [])):
            errors.append(f'{rid}: malformed technique id')
        if set(rule.get('services', [])) != set(rule.get('matched', {})):
            errors.append(f'{rid}: services and matched keywords disagree')
    if data.get('stats', {}).get('awsRules') != len(rules):
        errors.append('stats.awsRules does not match the rule list')
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--check', action='store_true', help='validate the checked-in snapshot and exit')
    parser.add_argument('--force', action='store_true', help='write even if the AWS rule count drops sharply')
    args = parser.parse_args()

    previous = json.loads(OUT.read_text(encoding='utf-8')) if OUT.exists() else None
    if args.check:
        if previous is None:
            print(f'{OUT} is missing', file=sys.stderr)
            return 1
        errors = validate(previous)
        for error in errors:
            print(error, file=sys.stderr)
        print(f'{OUT.name}: {len(previous["rules"])} AWS rules, {"invalid" if errors else "valid"}')
        return 1 if errors else 0

    tabs = discover_tabs(fetch(SHEET_URL))
    summary_text = fetch(EXPORT_URL.format(gid=SUMMARY_GID))
    tab_texts = {name: fetch(EXPORT_URL.format(gid=gid)) for gid, name in sorted(tabs.items(), key=lambda item: item[1])}
    summary, rules = collect(summary_text, tab_texts)
    data = snapshot(summary, rules, len(tab_texts))
    errors = validate(data)
    if errors:
        for error in errors[:20]:
            print(error, file=sys.stderr)
        return 1

    if previous:
        before = len(previous.get('rules', []))
        if before and len(rules) < before * (1 - MAX_DROP) and not args.force:
            print(f'AWS rules fell from {before} to {len(rules)}; refusing to publish. Re-run with --force if this is real.', file=sys.stderr)
            return 1
        if previous.get('rules') == rules:
            print(f'No change: {len(rules)} AWS rules (catalog synced {summary["syncedAt"]}).')
            return 0
        old_ids = {rule['id'] for rule in previous.get('rules', [])}
        new_ids = {rule['id'] for rule in rules}
        print(f'Changed: {len(new_ids - old_ids)} added, {len(old_ids - new_ids)} removed, {len(rules)} AWS rules total.')
    else:
        print(f'Created: {len(rules)} AWS rules.')

    OUT.write_text(render(data), encoding='utf-8', newline='\n')
    print(f'Wrote {OUT.relative_to(ROOT)} ({data["stats"]["mapped"]} mapped to TRACE services, {data["stats"]["unmapped"]} unmapped).')
    return 0


if __name__ == '__main__':
    sys.exit(main())
