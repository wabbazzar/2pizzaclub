"""Publish reviewed archive packs by digest and write a candidate pointer outside Git."""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
import re

from provision import Deployment, require, save, upload

PACKS = {'positions.gz', 'and.gz', 'hot.gz', 'dir.gz', 'hotdir.gz', 'ids.gz', 'textdir.gz', 'text.gz'}


def validated(release):
    manifest = (release / 'manifest.json').read_bytes()
    data = json.loads(manifest)
    require(data['schema'] == 1 and data['rows'] == 1437923 and set(data['files']) == PACKS,
            'Unexpected manifest schema, coverage or pack names')
    require(re.fullmatch(r'\d{8}-v[1-9]\d*', data['release']), 'Invalid release name')
    files = []
    for name, info in data['files'].items():
        path = release / name
        length = path.stat().st_size
        require(path.is_file() and not path.is_symlink() and 0 < length == info['bytes'] <= 5_000_000_000,
                f'Invalid pack {name}')
        with path.open('rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256')
        require(digest.hexdigest() == info['sha256'], f'SHA256 mismatch {name}')
        files.append((path, length, digest.digest()))
    return 'releases/' + data['release'] + '/', files, manifest


def publish(app, release):
    prefix, files, manifest = validated(release)
    require(app.verify(), 'Distribution disabled')
    dist = app.cf.get_distribution(Id=app.state['dist'])['Distribution']
    require(dist['Status'] == 'Deployed' and dist['DomainName'] == app.state['domain'], 'Distribution not deployed')
    for path, length, digest in files:
        with path.open('rb') as stream:
            upload(app, prefix + path.name, stream, length, digest)
    key = prefix + 'manifest.json'
    digest = hashlib.sha256(manifest)
    upload(app, key, BytesIO(manifest), len(manifest), digest.digest())
    pointer = dict(manifest=f"https://{dist['DomainName']}/{key}", sha256=digest.hexdigest())
    candidate = app.path.with_name('candidate-' + prefix.split('/')[1] + '.json')
    save(candidate, pointer)
    print('Candidate pointer', candidate)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('state', type=Path)
    cli.add_argument('release', type=Path)
    cli.add_argument('--account', required=True)
    cli.add_argument('--reviewed', required=True, action='store_true',
                     help='confirm release review, round trip, and live canary passed')
    args = cli.parse_args()
    publish(Deployment(args.state, args.account), args.release)
