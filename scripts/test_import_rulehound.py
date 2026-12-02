"""Unit tests for scripts/import_rulehound.py. No network access."""
import importlib.util
import sys
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('import_rulehound', Path(__file__).with_name('import_rulehound.py'))
rh = importlib.util.module_from_spec(spec)
sys.modules['import_rulehound'] = rh
spec.loader.exec_module(rh)

HEADER = ','.join(rh.HEADER)
SUMMARY = '''Rulehound MITRE ATT&CK Detection Rules Catalog,,,
Last Checked / Synced (UTC),2026-12-02 09:00:24 UTC,Total Unique Rules,3
,,,
Rule Source,Unique Rules,Latest Commit SHA,
Sigma Rules,1,635f1c3ae68b,
'''


def row(rid, title, url, platform='AWS.CloudTrail', severity='High', techniques='T1098'):
    return {'Rule ID': rid, 'Title': title, 'Source': 'x', 'Technique IDs': techniques, 'Technique Names': '',
            'Severity': severity, 'Platform / Log Source': platform, 'Created': '2024-01-01',
            'Source URL': url, 'Ingested At': '2026-11-29 01:16:46 UTC'}


PANTHER = 'https://github.com/panther-labs/panther-analysis/blob/develop/rules/aws_cloudtrail_rules/'
ELASTIC = 'https://github.com/elastic/detection-rules/blob/main/rules/integrations/aws/'


class FilterTests(unittest.TestCase):
    def test_keeps_aws_platform_and_paths(self):
        self.assertTrue(rh.is_aws(row('1', 'S3 Bucket Deleted', PANTHER + 'aws_s3_bucket_deleted.yml')))
        self.assertTrue(rh.is_aws(row('2', 'Something', ELASTIC + 'x.toml', platform='Cloud')))
        self.assertTrue(rh.is_aws(row('3', 'Pod exec', 'https://github.com/panther-labs/panther-analysis/blob/develop/rules/kubernetes_rules/k.yml', platform='Amazon.EKS.Audit, GCP.AuditLog')))

    def test_rejects_other_clouds_email_and_deprecated(self):
        self.assertFalse(rh.is_aws(row('4', 'GCP IAM role granted', 'https://github.com/SigmaHQ/sigma/blob/master/rules/cloud/gcp/g.yml', platform='gcp / gcp.audit')))
        self.assertFalse(rh.is_aws(row('5', 'Brand impersonation: AWS', 'https://github.com/sublime-security/sublime-rules/blob/main/detection-rules/a.yml', platform='Email')))
        self.assertFalse(rh.is_aws(row('6', 'AWS old rule', 'https://github.com/elastic/detection-rules/blob/main/rules/_deprecated/aws_old.toml')))
        self.assertFalse(rh.is_aws(row('7', 'AWS rule', 'https://example.com/elastic/detection-rules/blob/main/rules/aws/x.toml')))


class MappingTests(unittest.TestCase):
    def services(self, title, url, platform='AWS.CloudTrail'):
        return list(rh.map_services(row('x', title, url, platform)))

    def test_bucket_policy_is_s3_not_iam(self):
        self.assertEqual(self.services('AWS S3 Bucket Policy Modified', PANTHER + 'aws_s3_bucket_policy_modified.yml'), ['s3'])

    def test_cloudtrail_needs_trail_semantics(self):
        self.assertIn('cloudtrail', self.services('CloudTrail Stopped', PANTHER + 'aws_cloudtrail_stopped.yml'))
        self.assertNotIn('cloudtrail', self.services('AWS CloudTrail Account Discovery', PANTHER + 'aws_cloudtrail_account_discovery.yml'))
        self.assertNotIn('cloudtrail', self.services('S3 Bucket Deleted', PANTHER + 'aws_s3_bucket_deleted_cloudtrail.yml'))

    def test_elastic_tactic_prefix_is_ignored(self):
        self.assertNotIn('iam', self.services('AWS Bedrock Sandbox Exposed', ELASTIC + 'privilege_escalation_bedrock_sandbox.toml'))

    def test_iam_actions_and_sts(self):
        self.assertIn('iam', self.services('AWS IAM Backdoor Users Keys', ELASTIC + 'persistence_iam_backdoor_keys.toml'))
        self.assertIn('iam', self.services('AWS Add user to group', ELASTIC + 'x.toml'))
        self.assertIn('sts', self.services('AWS STS GetSessionToken Abuse', ELASTIC + 'x.toml'))
        self.assertNotIn('iam', self.services('AWS Bedrock Guardrails Policy Violations by a Single User', ELASTIC + 'x.toml'))

    def test_log_type_maps_service(self):
        self.assertIn('waf', self.services('Unusual blocks', 'https://github.com/panther-labs/panther-analysis/blob/develop/rules/aws_waf_rules/w.yml', 'AWS.WAFWebACL'))


class ParseTests(unittest.TestCase):
    def test_summary(self):
        summary = rh.parse_summary(SUMMARY)
        self.assertEqual(summary['catalogRules'], 3)
        self.assertEqual(summary['repositories']['Sigma Rules']['commit'], '635f1c3ae68b')

    def test_header_change_fails(self):
        with self.assertRaises(RuntimeError):
            list(rh.parse_tab('Rule ID,Title\n1,x\n', 'Discovery'))

    def test_collect_dedupes_and_merges_tactics(self):
        line = '1,CloudTrail Stopped,Panther Rules,T1562,Impair Defenses,High,AWS.CloudTrail,2024-01-01,' + PANTHER + 'aws_cloudtrail_stopped.yml,2026-11-29'
        gcp = '2,GCP thing,Sigma Rules,T1078,Valid,Low,gcp / audit,2024-01-01,https://github.com/SigmaHQ/sigma/blob/master/rules/cloud/gcp/g.yml,2026-11-29'
        tabs = {'Stealth': f'{HEADER}\n{line}\n', 'Defense Impairment': f'{HEADER}\n{line}\n{gcp}\n'}
        _, rules = rh.collect(SUMMARY, tabs)
        self.assertEqual(len(rules), 1)
        self.assertEqual(rules[0]['tactics'], ['Defense Impairment', 'Stealth'])
        self.assertEqual(rules[0]['services'], ['cloudtrail'])
        data = rh.snapshot(rh.parse_summary(SUMMARY), rules, 2)
        self.assertEqual(rh.validate(data), [])
        self.assertEqual(rh.json.loads(rh.render(data)), data)


if __name__ == '__main__':
    unittest.main(verbosity=1)
