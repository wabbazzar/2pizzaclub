"""Exercise the AWS request shapes, guard rails and publication order without credentials."""
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

from botocore.exceptions import ClientError
from botocore.session import get_session
from botocore.validate import validate_parameters

from provision import BLOCK, CANARY, Deployment, distribution, policy, rule
from publish import PACKS, publish


def missing(*args, **kwargs):
    raise ClientError({'Error': {'Code': '404'}, 'ResponseMetadata': {'HTTPStatusCode': 404}}, 'Head')


class Offline(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base = Path(tmp.name)
        self.root = base
        self.account = '0' * 12
        self.state = base / 'aws.json'
        self.clients = {name: Mock() for name in ['sts', 'cloudfront', 'wafv2', 'pricing-plan-manager', 's3']}
        session = Mock()
        session.client.side_effect = lambda name, **kw: self.clients[name]
        self.clients['sts'].get_caller_identity.return_value = dict(Account=self.account)
        with patch('provision.boto3.Session', return_value=session):
            with self.assertRaisesRegex(RuntimeError, 'account mismatch'):
                Deployment(self.state, '1' * 12, True)
            self.app = Deployment(self.state, self.account, True)
        s = self.app.state
        acl = 'arn:aws:wafv2:us-east-1:' + self.account + ':global/webacl/' + s['bucket'] + '/test'
        arn = 'arn:aws:cloudfront::' + self.account + ':distribution/TEST'
        dist = dict(Id='TEST', ARN=arn, DomainName='test.cloudfront.net', Status='Deployed')
        self.cf = self.app.cf
        self.cf.create_origin_access_control.return_value = dict(OriginAccessControl=dict(Id='OAC'))
        self.cf.create_distribution.return_value = dict(Distribution=dist)
        self.cf.get_distribution.return_value = dict(Distribution=dist)
        self.cf.get_origin_access_control.return_value = dict(OriginAccessControl=dict(
            OriginAccessControlConfig=dict(SigningBehavior='always', SigningProtocol='sigv4')))
        self.app.waf.create_web_acl.return_value = dict(Summary=dict(ARN=acl))
        self.app.waf.get_web_acl.return_value = dict(WebACL=dict(ARN=acl, Rules=[rule()]))
        config = distribution(dict(s, oac='OAC', waf=acl))
        self.cf.get_distribution_config.return_value = dict(DistributionConfig=config, ETag='A')
        self.plan = dict(arn='arn:aws:pricingplanmanager::' + self.account + ':subscription/test',
                         planFamily='CloudFront', planTier='FREE', status='ACTIVE', resourceArns=[arn, acl])
        self.app.ppm.create_subscription.return_value = dict(subscription=self.plan)
        self.app.ppm.get_subscription.return_value = dict(subscription=self.plan)
        self.s3 = self.app.s3
        self.s3.head_bucket.side_effect = missing
        self.s3.get_bucket_policy.return_value = dict(Policy=json.dumps(policy(dict(s, distArn=arn))))
        self.s3.get_public_access_block.return_value = dict(PublicAccessBlockConfiguration=BLOCK)
        self.objects = {}
        self.s3.head_object.side_effect = lambda **kw: self.objects.get(kw['Key']) or missing()
        self.s3.put_object.side_effect = self.store

    def store(self, **kw):
        self.assertEqual(kw['IfNoneMatch'], '*')
        self.assertNotIn(kw['Key'], self.objects)
        self.assertNotIn('ContentEncoding', kw)
        self.objects[kw['Key']] = kw

    def test_guards(self):
        self.plan['planTier'] = 'PRO'
        with self.assertRaisesRegex(RuntimeError, 'Free subscription'):
            self.app.provision()
        self.cf.update_distribution.assert_not_called()
        self.s3.put_object.assert_not_called()
        self.assertFalse(self.cf.create_distribution.call_args.kwargs['DistributionConfig']['Enabled'])

    def test_deployment(self):
        self.app.provision()
        self.app.provision()
        self.s3.create_bucket.assert_called_once()
        self.cf.create_distribution.assert_called_once()
        self.app.ppm.create_subscription.assert_called_once()
        self.assertEqual(self.objects['releases/probe.bin']['Body'].getvalue(), CANARY)
        self.assertEqual(self.s3.put_object.call_count, 1)
        self.assertTrue(self.app.verify())
        self.cf.get_distribution_config.return_value['ETag'] = 'B'
        self.app.enable(False)
        self.assertEqual(self.cf.update_distribution.call_args.kwargs['IfMatch'], 'B')
        self.assertFalse(self.app.verify())
        self.assertTrue(json.loads((self.root / 'TEST-B.json').read_bytes())['Enabled'])
        session = get_session()
        for service, client in self.clients.items():
            model = session.get_service_model(service)
            for method, _, params in client.method_calls:
                op = next(op for op in model.operation_names if op.lower() == method.replace('_', ''))
                shape = model.operation_model(op).input_shape
                if shape:
                    validate_parameters(params, shape)

    def test_publish(self):
        self.app.provision()
        files = {}
        for name in PACKS:
            data = name.encode()
            (self.root / name).write_bytes(data)
            files[name] = dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
        manifest = dict(schema=1, rows=1437923, release='20261220-v1', files=files)
        (self.root / 'manifest.json').write_text(json.dumps(manifest))
        publish(self.app, self.root)
        self.assertEqual(list(self.objects)[-1], 'releases/20261220-v1/manifest.json')
        self.assertEqual(len(self.objects), len(PACKS) + 2)
        self.objects['releases/20261220-v1/dir.gz']['ChecksumSHA256'] = 'corrupt'
        with self.assertRaisesRegex(RuntimeError, 'Immutable object mismatch'):
            publish(self.app, self.root)
        (self.root / 'dir.gz').write_bytes(b'xxxxxx')
        with self.assertRaisesRegex(RuntimeError, 'SHA256 mismatch'):
            publish(self.app, self.root)


if __name__ == '__main__':
    unittest.main()
