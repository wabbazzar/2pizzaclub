"""Operate a dedicated EFTA distribution. Use an external, private state file."""
import argparse
from base64 import b64encode
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import secrets
import time

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

REGION = 'us-east-1'
BLOCK = dict(BlockPublicAcls=True, IgnorePublicAcls=True, BlockPublicPolicy=True, RestrictPublicBuckets=True)
CACHE = 'b2884449-e4de-46a7-ac36-70bc7f1ddd6d'
CORS = '5cc3b908-e619-4b99-88e5-2cf7f45965bd'
CANARY = b'0123456789abcdef'


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def save(path, value):
    tmp = path.with_name(path.name + '.part')
    with tmp.open('x') as output:
        json.dump(value, output, indent=2)
        output.write('\n')
    tmp.replace(path)


def visibility(metric):
    return dict(SampledRequestsEnabled=False, CloudWatchMetricsEnabled=True, MetricName=metric)


def rule():
    # Custom WAF status codes are not available on the Free plan.
    return dict(Name='PerIP', Priority=0, VisibilityConfig=visibility('EftaPerIP'),
                Statement=dict(RateBasedStatement=dict(Limit=2000, AggregateKeyType='IP', EvaluationWindowSec=300)),
                Action=dict(Block={}))


def distribution(state):
    origin = dict(Id='releases', DomainName=f"{state['bucket']}.s3.{REGION}.amazonaws.com",
                  OriginAccessControlId=state['oac'], S3OriginConfig=dict(OriginAccessIdentity=''))
    methods = dict(Quantity=2, Items=['GET', 'HEAD'])
    behavior = dict(TargetOriginId='releases', ViewerProtocolPolicy='https-only', Compress=False,
                    AllowedMethods=dict(**methods, CachedMethods=methods),
                    CachePolicyId=CACHE, ResponseHeadersPolicyId=CORS)
    return dict(CallerReference=state['bucket'], Comment=state['bucket'], Enabled=False, IsIPV6Enabled=True,
                HttpVersion='http2', WebACLId=state['waf'], Origins=dict(Quantity=1, Items=[origin]),
                DefaultCacheBehavior=behavior)


def policy(state):
    # Deny by omission. No listing and no access to any other prefix.
    return dict(Version='2012-10-17', Statement=[dict(
        Effect='Allow', Principal=dict(Service='cloudfront.amazonaws.com'), Action='s3:GetObject',
        Resource=f"arn:aws:s3:::{state['bucket']}/releases/*",
        Condition=dict(StringEquals={'AWS:SourceArn': state['distArn']}))])


def free(plan, state):
    require(plan['planTier'] == 'FREE' and plan['planFamily'] == 'CloudFront'
            and set(plan['resourceArns']) == {state['distArn'], state['waf']}
            and not plan.get('scheduledChange'), 'Expected dedicated CloudFront Free subscription')
    require(plan['status'] == 'ACTIVE', f"Subscription {plan['status']} {plan.get('statusReason', '')}")


CACHE_CONTROL = 'public, max-age=31536000, immutable, no-transform'


def upload(app, key, body, length, digest):
    checksum = b64encode(digest).decode('ascii')
    target = dict(**app.bucket, Key=key)
    meta = dict(ContentLength=length, ChecksumSHA256=checksum, CacheControl=CACHE_CONTROL,
                ContentType='application/json' if key.endswith('.json') else 'application/octet-stream')

    def head():
        return app.s3.head_object(**target, ChecksumMode='ENABLED')

    try:
        remote = head()
    except ClientError as exc:
        if exc.response['ResponseMetadata']['HTTPStatusCode'] != 404:
            raise
        app.s3.put_object(**target, **meta, Body=body, IfNoneMatch='*', ChecksumAlgorithm='SHA256')
        remote = head()
    require(not remote.get('ContentEncoding') and all(remote.get(k) == v for k, v in meta.items()),
            f'Immutable object mismatch {key}')
    print(f'verified {key} {length} bytes', flush=True)


class Deployment:
    def __init__(self, path, account, create=False):
        os.umask(0o077)
        self.path = path.resolve()
        require(not any((p / '.git').exists() for p in self.path.parents), 'Keep state outside Git')
        session = boto3.Session(region_name=REGION)
        config = Config(retries={'mode': 'standard', 'total_max_attempts': 6})
        require(session.client('sts').get_caller_identity()['Account'] == account, 'AWS account mismatch')
        self.s3 = session.client('s3', config=config)
        self.cf = session.client('cloudfront', config=config)
        self.waf = session.client('wafv2', config=config)
        self.ppm = session.client('pricing-plan-manager', config=config)
        if create and not path.exists():
            name = 'efta-search-' + secrets.token_hex(12)
            save(path, dict(account=account, bucket=name, region=REGION))
        self.state = json.loads(path.read_bytes())
        s = self.state
        require((account, REGION) == (s['account'], s['region']) and s['bucket'].startswith('efta-search-'),
                'Wrong state file')
        self.bucket = dict(Bucket=s['bucket'], ExpectedBucketOwner=account)

    def record(self, **values):
        self.state.update(values)
        save(self.path, self.state)

    def current(self):
        s = self.state
        result = self.cf.get_distribution_config(Id=s['dist'])
        config = result['DistributionConfig']
        require(config['CallerReference'] == s['bucket'], 'Unexpected distribution identity')
        return config, result['ETag']

    def enable(self, enabled):
        config, etag = self.current()
        if config['Enabled'] != enabled:
            backup = self.path.with_name(f"{self.state['dist']}-{etag}.json")
            save(backup, config)
            config['Enabled'] = enabled
            self.cf.update_distribution(Id=self.state['dist'], IfMatch=etag, DistributionConfig=config)
        print(f'Enabled={enabled} requested. Check deployment status.')

    def subscribe(self):
        s = self.state
        if not s.get('subscription'):
            plan = self.ppm.create_subscription(planFamily='CloudFront', planTier='FREE',
                resourceArns=[s['distArn'], s['waf']], clientToken=s['bucket'])['subscription']
            self.record(subscription=plan['arn'])
        for _ in range(30):
            plan = self.ppm.get_subscription(arn=s['subscription'])['subscription']
            if plan['status'] != 'SYNC_IN_PROGRESS':
                break
            time.sleep(5)
        free(plan, s)

    def verify(self):
        s = self.state
        config, _ = self.current()
        expected = distribution(s)
        behavior = config['DefaultCacheBehavior']
        origin = config['Origins']['Items'][0]
        require(config['WebACLId'] == s['waf'] and config['Origins']['Quantity'] == 1
                and origin['DomainName'] == expected['Origins']['Items'][0]['DomainName']
                and origin['OriginAccessControlId'] == s['oac'] and not origin.get('OriginPath')
                and not config.get('CacheBehaviors', {}).get('Quantity')
                and not behavior.get('OriginRequestPolicyId')
                and set(behavior['AllowedMethods']['Items']) == {'GET', 'HEAD'}
                and all(behavior.get(k) == v for k, v in expected['DefaultCacheBehavior'].items()
                        if k != 'AllowedMethods'), 'Distribution drift')
        oac = self.cf.get_origin_access_control(Id=s['oac'])['OriginAccessControl']['OriginAccessControlConfig']
        require(oac['SigningBehavior'] == 'always' and oac['SigningProtocol'] == 'sigv4', 'Signing drift')
        acl = self.waf.get_web_acl(Name=s['bucket'], Scope='CLOUDFRONT', Id=s['waf'].split('/')[-1])['WebACL']
        require(acl['ARN'] == s['waf'] and acl['Rules'] == [rule()], 'WAF rule drift')
        require(self.s3.get_public_access_block(**self.bucket)['PublicAccessBlockConfiguration'] == BLOCK,
                'Missing Block Public Access')
        require(json.loads(self.s3.get_bucket_policy(**self.bucket)['Policy']) == policy(s), 'Bucket policy drift')
        free(self.ppm.get_subscription(arn=s['subscription'])['subscription'], s)
        return config['Enabled']

    def provision(self):
        s = self.state
        name = s['bucket']
        if not s.get('created'):
            # us-east-1 CreateBucket on an already owned bucket can reset ACLs.
            try:
                self.s3.head_bucket(Bucket=name)
            except ClientError as exc:
                if exc.response['ResponseMetadata']['HTTPStatusCode'] != 404:
                    raise
            else:
                raise RuntimeError('Refusing to adopt an existing bucket')
            self.s3.create_bucket(Bucket=name, ObjectOwnership='BucketOwnerEnforced')
            self.record(created=True)
        if not s.get('private'):
            self.s3.put_public_access_block(**self.bucket, PublicAccessBlockConfiguration=BLOCK)
            self.record(private=True)
        if 'oac' not in s:
            control = self.cf.create_origin_access_control(OriginAccessControlConfig=dict(
                Name=name, OriginAccessControlOriginType='s3', SigningProtocol='sigv4', SigningBehavior='always'))
            self.record(oac=control['OriginAccessControl']['Id'])
        if 'waf' not in s:
            acl = self.waf.create_web_acl(Name=name, Scope='CLOUDFRONT', DefaultAction=dict(Allow={}),
                Rules=[rule()], VisibilityConfig=visibility('EftaArchive'))
            self.record(waf=acl['Summary']['ARN'])
        if 'dist' not in s:
            dist = self.cf.create_distribution(DistributionConfig=distribution(s))['Distribution']
            self.record(dist=dist['Id'], distArn=dist['ARN'], domain=dist['DomainName'])
        self.subscribe()
        if not s.get('policy'):
            self.s3.put_bucket_policy(**self.bucket, Policy=json.dumps(policy(s)))
            self.record(policy=True)
        self.verify()
        upload(self, 'releases/probe.bin', BytesIO(CANARY), len(CANARY), hashlib.sha256(CANARY).digest())
        self.enable(True)
        print(f"https://{s['domain']}/releases/probe.bin")


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('action', choices=['provision', 'status', 'disable'])
    cli.add_argument('state', type=Path)
    cli.add_argument('--account', required=True)
    args = cli.parse_args()
    app = Deployment(args.state, args.account, args.action == 'provision')
    if args.action == 'provision':
        app.provision()
    elif args.action == 'disable':
        app.enable(False)
    else:
        enabled = app.verify()
        status = app.cf.get_distribution(Id=app.state['dist'])['Distribution']['Status']
        print(f"Free ACTIVE, WAF 2000/300s, S3 private, signed reads, Enabled={enabled}, {status}")
