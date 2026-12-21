# Private origin for public archive search

Use a dedicated AWS deployment in us-east-1. Keep the state, config backups, release record and build tree outside the site. Securely retain the state file for retries, rollbacks and later releases. A new state filename starts a separate deployment. Never run concurrent provisioners against one state.

## Verify locally

```sh
A=tools/efta-search/aws
uv run --offline --no-project --with boto3==1.45.5 python -B "$A/test_offline.py"
```

The mocks exercise SDK request validation, account and plan guards, retries, disabling, publication order and corrupt objects. Live verification is separate.

## Create or resume the canary

Select the intended personal profile with `AWS_PROFILE`. Obtain the expected account ID independently and set `ACCOUNT` in the private operator shell. Confirm the STS result and the account's [Free plan eligibility and usage](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html) before creating resources. A WAF ACL can incur charges before enrollment or if enrollment fails. S3 requests and storage beyond available credits can incur charges even with a Free subscription.

```sh
set -eu
umask 077
export AWS_DEFAULT_REGION=us-east-1
: "${AWS_PROFILE:?select the deployment profile}" "${ACCOUNT:?set the expected account ID}"
test "$(aws sts get-caller-identity --query Account --output text)" = "$ACCOUNT"
OUT=/tmp/efta-raw-20261220-v4
STATE="$HOME/data/epstein-files/work/efta-004/aws.json"
mkdir -p "$OUT" "$(dirname "$STATE")"
archive_aws() { uv run --offline --no-project --with boto3==1.45.5 python -B "$@"; }
archive_aws "$A/provision.py" provision "$STATE" --account "$ACCOUNT"
DIST=$(jq -r .dist "$STATE")
BUCKET=$(jq -r .bucket "$STATE")
CANARY="https://$(jq -r .domain "$STATE")/releases/probe.bin"
aws cloudfront wait distribution-deployed --id "$DIST"
aws cloudfront get-distribution --id "$DIST" > "$OUT/distribution.json"
archive_aws "$A/provision.py" status "$STATE" --account "$ACCOUNT"
```

Provisioning creates a random bucket with Block Public Access, an always-signing SigV4 origin access control, an IP rate rule, and a disabled distribution. It immediately requests a [CloudFront Free subscription](https://docs.aws.amazon.com/cli/latest/reference/pricing-plan-manager/create-subscription.html) for that distribution and ACL. It verifies both resource ARNs, Free status, bucket policy and settings before uploading a 16-byte canary and enabling delivery. It never requests a paid subscription. If eligibility or propagation blocks creation, leave the distribution disabled, resolve the error and rerun the same command with the same state. Stop and reconcile any resources created during an interrupted API call before retrying. Review unassociated WAF charges immediately.

Only HTTPS GET and HEAD are served. The bucket grants CloudFront GetObject solely for `releases/*` from this distribution. The managed [uncompressed cache policy](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/using-managed-cache-policies.html) excludes cookies and query strings. No origin request policy forwards the Origin header. The managed [CORS-With-Preflight response policy](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/using-managed-response-headers-policies.html) allows anonymous requests. The client uses a single byte range and omits credentials. Test header exposure in real browsers.

```sh
curl -sS -o /dev/null -w '%{http_code}\n' "https://$BUCKET.s3.us-east-1.amazonaws.com/releases/probe.bin"
for pass in cold warm; do
    curl -sSi -H 'Origin: https://2pizzaclub.com' -r 2-5 "$CANARY"
    printf '\n'
done
```

Require S3 403, two 206 replies with `Content-Range: bytes 2-5/16`, body `2345`, no content encoding and browser-accessible Content-Range in Chromium and WebKit. Inspect X-Cache, Age and edge location for cache reuse. Check a path outside the prefix and an unsupported method for denial. On failure, leave the site pointer unchanged and disable this distribution.

## Publish a reviewed release

Verify the snapshot checksum, exact text of both extractions, posting lists and local browser results before publication. Public packs can be reconstructed even before a pointer is deployed.

```sh
archive_aws "$A/publish.py" "$STATE" "$OUT/release" --account "$ACCOUNT" --reviewed
```

The publisher checks the allowlisted files against the manifest before sending any bytes. It uses conditional single PUTs, native SHA-256 and HEAD verification of size, checksum, immutable caching and encoding. Rerun unchanged after an interrupted transfer. A conflict requires a new release name. Only the manifest follows the verified packs. The candidate pointer stays next to the private state.

Run the hosted range and browser checks against the candidate before updating `efta/search-manifest.json`. Save the prior pointer, use repository CI to land the change, then verify the public route. Keep the previous release accessible throughout the rollback window and test a cached client against it. For ordinary rollback, restore the last verified pointer through CI. For the first release, remove the pointer to return to curated browsing. Retire old objects only after the rollback window closes and stale clients have been checked.

## Monitor and contain

Record the account, region, resource IDs, plan status, UTC time, manifest hash, release size, canary and browser evidence, rollback deadline and cost estimate privately. Check CloudFront requests, bytes, 4xx and 5xx, WAF blocked requests, and S3 usage and billing daily during launch. The 2,000 requests per IP over 300 seconds rule allows bursts of parallel range reads. Watch for shared-network false positives. On Free, WAF uses its default block response. A browser can report an opaque network error when WAF blocks cross-origin traffic. Do not promise a 429 response.

Free includes monthly allowances of 1 million requests and 100 GB transfer. Review at 50%, investigate cache misses and abusive traffic at 80%, and disable delivery if needed to contain usage. Track overlapping versions against the 5 GB S3 storage credit. At [S3 Standard example rates](https://aws.amazon.com/s3/pricing/), 800,000 origin reads cost about $0.32 at $0.0004 per thousand. Ten PUTs cost about $0.00005 at $0.005 per thousand. Recheck current regional rates, include retries and verification reads, and measure actual origin traffic.

For abuse, suspected disclosure or failed launch, disable this distribution using the current ETag. The command saves its prior configuration next to the state. Confirm propagation, roll back the pointer, review cached copies and preserve evidence. Disabling cannot retract downloaded files. Resolve the incident before rerunning provisioning.

```sh
archive_aws "$A/provision.py" disable "$STATE" --account "$ACCOUNT"
aws cloudfront wait distribution-deployed --id "$DIST"
aws cloudfront get-distribution --id "$DIST" --query Distribution.DistributionConfig.Enabled
```
