// Defensive counters to the copied field commands in cheatsheet-data.js.
//
// Rules for this file:
// - Each card cites exactly one AWS page, and every factual sentence in the card
//   is stated on that page. Checks and fixes are AWS CLI commands.
// - A `limit` is the only exception: it names its own source.
// Verified against the cited pages on 2 December 2026.
export const counterReviewDate='2 December 2026';

const aws='https://docs.aws.amazon.com/';
const counter=(id,services,against,title,body,source,extra={})=>({id,services,against,title,body,source,...extra});

export const fieldCounters=[
  counter('ec2-imdsv2',['ec2'],'Instance metadata credential theft','Require IMDSv2 session tokens',
    'IMDSv2 uses token-backed sessions; IMDSv1 does not. The MetadataNoToken CloudWatch metric counts calls that still use IMDSv1, so watch it before you require tokens. Require IMDSv2 on each running instance and as the account default for new launches.',
    {label:'Transition to using IMDSv2',url:aws+'AWSEC2/latest/UserGuide/instance-metadata-transition-to-version-2.html'},
    {check:`aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,MetadataOptions.HttpTokens]' --output text`,
     fix:'aws ec2 modify-instance-metadata-options --instance-id <instance-id> --http-tokens required --http-endpoint enabled\naws ec2 modify-instance-metadata-defaults --http-tokens required --http-put-response-hop-limit 2'}),

  counter('ec2-userdata',['ec2'],'Reading or replacing instance user data','Keep secrets out of user data',
    'Instance metadata and user data are not protected by authentication or cryptographic methods. Anyone with direct access to the instance, and potentially any software running on it, can read them. AWS says not to store passwords or long-lived encryption keys as user data.',
    {label:'Instance metadata and user data',url:aws+'AWSEC2/latest/UserGuide/ec2-instance-metadata.html'},
    {check:'aws ec2 describe-instance-attribute --instance-id <instance-id> --attribute userData --query UserData.Value --output text | base64 --decode'}),

  counter('ebs-snapshot-bpa',['ec2'],'Public EBS snapshot discovery and mounting','Block public sharing of EBS snapshots',
    'Block public access for snapshots is set per Region. block-all-sharing also treats snapshots that are already public as private; block-new-sharing stops only new public sharing.',
    {label:'enable-snapshot-block-public-access',url:aws+'cli/latest/reference/ec2/enable-snapshot-block-public-access.html'},
    {check:'aws ec2 get-snapshot-block-public-access-state --region <region>',
     fix:'aws ec2 enable-snapshot-block-public-access --state block-all-sharing --region <region>'}),

  counter('s3-bpa',['s3'],'Public bucket listings, ACLs, and policies','Block Public Access at the account level',
    'BlockPublicAcls makes PutBucketAcl and PutObjectAcl fail for public ACLs. IgnorePublicAcls ignores public ACLs already in place. BlockPublicPolicy rejects public bucket policies. RestrictPublicBuckets limits a bucket with a public policy to AWS service principals and authorized users in the owner\'s account.',
    {label:'Blocking public access to your Amazon S3 storage',url:aws+'AmazonS3/latest/userguide/access-control-block-public-access.html'},
    {check:'aws s3control get-public-access-block --account-id <account-id>',
     fix:'aws s3control put-public-access-block --account-id <account-id> --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true'}),

  counter('s3-data-events',['s3'],'Object listing and downloads','Log object reads before you need them',
    'GetObject and other object-level calls are CloudTrail data events. CloudTrail does not log data events by default, and Event history never records them. Without a trail that selects S3 data events, CloudTrail has no record of a cp or sync download.',
    {label:'Logging Amazon S3 API calls using CloudTrail',url:aws+'AmazonS3/latest/userguide/cloudtrail-logging-s3-info.html'},
    {check:'aws cloudtrail get-event-selectors --trail-name <trail>'}),

  counter('iam-credential-report',['iam'],'Leaked access keys and new console users','Review every password and access key',
    'The credential report lists every user with the status of their password and access keys, including when each key was last used. You can generate one at most once every four hours.',
    {label:'Generate credential reports',url:aws+'IAM/latest/UserGuide/id_credentials_getting-report.html'},
    {check:'aws iam generate-credential-report\naws iam get-credential-report --query Content --output text | base64 --decode'}),

  counter('iam-validate-policy',['iam'],'Privilege-escalation path discovery','Validate policies before someone maps them',
    'IAM Access Analyzer validates a policy against IAM policy grammar and AWS best practices. It returns security warnings, errors, general warnings, and suggestions.',
    {label:'IAM Access Analyzer policy validation',url:aws+'IAM/latest/UserGuide/access-analyzer-policy-validation.html'},
    {check:'aws accessanalyzer validate-policy --policy-type IDENTITY_POLICY --policy-document file://policy.json'}),

  counter('guardduty-iam',['guardduty','sts','ec2'],'Stolen instance credentials and pentest distributions','Know which GuardDuty findings these commands raise',
    'InstanceCredentialExfiltration.OutsideAWS (high severity) fires when credentials created for an EC2 instance through its launch role are used from an external IP address. InstanceCredentialExfiltration.InsideAWS fires when they are used from another AWS account. PenTest:IAMUser/KaliLinux, ParrotLinux, and PentooLinux (medium) report API calls from those distributions.',
    {label:'GuardDuty IAM finding types',url:aws+'guardduty/latest/ug/guardduty_finding-types-iam.html'},
    {limit:'HackTricks notes that the PenTest findings come from the AWS CLI User-Agent, which a caller can override. A missing PenTest finding is not evidence of absence.',
     limitSource:{label:'HackTricks Cloud',url:'https://cloud.hacktricks.wiki/en/pentesting-cloud/aws-security/index.html'}}),

  counter('sts-revoke',['sts','ec2','ecs','fargate'],'Temporary credentials taken from metadata or containers','Revoke role sessions issued before now',
    'Attaching the AWSRevokeOlderSessions inline policy to a role denies all permissions to sessions whose aws:TokenIssueTime is earlier than the time you set. Users must then get new temporary credentials. Revoking requires PutRolePolicy on the role.',
    {label:'Revoke IAM role temporary security credentials',url:aws+'IAM/latest/UserGuide/id_roles_use_revoke-sessions.html'},
    {fix:`aws iam put-role-policy --role-name <role> --policy-name AWSRevokeOlderSessions --policy-document '{"Version":"2012-10-17","Statement":{"Effect":"Deny","Action":"*","Resource":"*","Condition":{"DateLessThan":{"aws:TokenIssueTime":"<UTC time, e.g. 2026-12-02T10:00:00Z>"}}}}'`}),

  counter('ecs-task-role',['ecs','fargate'],'Credentials from the container credentials endpoint','Scope the task role, and block tasks from IMDS',
    'Keep the task role narrow. On EC2 container instances, setting the ECS_AWSVPC_BLOCK_IMDS agent variable to true stops containers in awsvpc-mode tasks from reaching the credentials supplied to the EC2 instance profile, while the task role\'s permissions keep working.',
    {label:'Amazon ECS task IAM role',url:aws+'AmazonECS/latest/developerguide/task-iam-roles.html'},
    {check:'aws ecs describe-task-definition --task-definition <family> --query taskDefinition.taskRoleArn'}),

  counter('eks-access-entries',['eks'],'kubeconfig, then kubectl get secrets','Review which IAM identities map into the cluster',
    'An EKS access entry associates a set of Kubernetes permissions with an IAM identity such as a role. Clusters can also carry legacy aws-auth ConfigMap entries, so review both.',
    {label:'Grant IAM users access to Kubernetes with EKS access entries',url:aws+'eks/latest/userguide/access-entries.html'},
    {check:'aws eks list-access-entries --cluster-name <cluster>'}),

  counter('rds-public-snapshot',['rds'],'Restoring a public DB snapshot','Keep manual DB snapshots private',
    'An unencrypted manual snapshot can be set to Public, which lets all AWS accounts restore a DB instance from it. List the accounts that can restore a snapshot with describe-db-snapshot-attributes.',
    {label:'Sharing a DB snapshot for Amazon RDS',url:aws+'AmazonRDS/latest/UserGuide/USER_ShareSnapshot.html'},
    {check:'aws rds describe-db-snapshot-attributes --db-snapshot-identifier <snapshot>'}),

  counter('lambda-env',['lambda'],'/proc/self/environ reads and function code downloads','Treat the function environment as exposed',
    'Lambda puts the execution role\'s access keys (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_SESSION_TOKEN) in the environment, so a file read becomes role credentials. AWS recommends Secrets Manager instead of environment variables for database credentials, API keys, and tokens.',
    {label:'Working with Lambda environment variables',url:aws+'lambda/latest/dg/configuration-envvars.html'},
    {check:'aws lambda get-function-configuration --function-name <function> --query Environment'}),

  counter('ssm-tag-scope',['systemsmanager'],'Run Command and remote-script execution','Scope Run Command to tagged nodes',
    'An IAM policy can allow SendCommand only on nodes with a given tag through the ssm:resourceTag condition. A command sent to a node without that tag returns AccessDenied.',
    {label:'Setting up Run Command',url:aws+'systems-manager/latest/userguide/run-command-setting-up.html'},
    {fix:'"Action": ["ssm:SendCommand"],\n"Resource": ["arn:aws:ec2:*:*:instance/*"],\n"Condition": {"StringLike": {"ssm:resourceTag/Finance": ["WebServer"]}}'}),

  counter('secrets-cloudtrail',['secretsmanager'],'Listing and reading every secret','Watch for bulk secret reads',
    'CloudTrail records ListSecrets, GetSecretValue, and BatchGetSecretValue, so a loop over every secret is visible per identity.',
    {label:'AWS Secrets Manager events in CloudTrail',url:aws+'secretsmanager/latest/userguide/cloudtrail_log_entries.html'},
    {check:'aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=GetSecretValue'}),

  counter('cloudfront-cert',['cloudfront'],'Alternate-domain (CNAME) hijacking','A certificate must cover every alternate domain',
    'To add an alternate domain name, you must attach a trusted, valid TLS certificate that covers it. Only people with access to your domain\'s certificate can associate it with a distribution. A self-signed certificate can validate an existing CNAME but not a new one.',
    {label:'Use custom URLs by adding alternate domain names',url:aws+'AmazonCloudFront/latest/DeveloperGuide/CNAMEs.html'}),

  counter('cognito-guest',['cognito'],'GetCredentialsForIdentity for guests','Turn off guest access you do not use',
    'Identity pools provide temporary AWS credentials to guests (unauthenticated users) as well as authenticated users. Guest access can be activated or deactivated per pool, and it uses its own IAM role.',
    {label:'Amazon Cognito identity pools',url:aws+'cognito/latest/developerguide/identity-pools.html'},
    {check:'aws cognito-identity describe-identity-pool --identity-pool-id <pool-id> --query AllowUnauthenticatedIdentities'}),

  counter('org-access-role',['organizations'],'Management account to member account','Guard OrganizationAccountAccessRole',
    'When you create a member account, Organizations creates OrganizationAccountAccessRole in it. The role lets users and roles in the management account exercise full administrative control over the member account.',
    {label:'Creating a member account in an organization',url:aws+'organizations/latest/userguide/orgs_manage_accounts_create.html'},
    {check:'aws iam get-role --role-name OrganizationAccountAccessRole --query Role.AssumeRolePolicyDocument'}),
];

export const counterById=id=>fieldCounters.find(item=>item.id===id);
export const countersForService=id=>fieldCounters.filter(item=>item.services.includes(id));
export const counterSearchText=id=>countersForService(id).map(item=>`${item.title} ${item.against} ${item.body}`).join(' ');
