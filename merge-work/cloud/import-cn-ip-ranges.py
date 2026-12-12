from argparse import ArgumentParser
import csv
import gzip
from hashlib import file_digest
from ipaddress import ip_address
import json
from pathlib import Path


def import_ranges(source, output, release, sha1):
    with gzip.open(source, 'rb') as stream:
        if file_digest(stream, 'sha1').hexdigest().lower() != sha1.lower():
            raise ValueError('The uncompressed CSV checksum does not match DB-IP')

    address_ranges = {4: [], 6: []}
    with gzip.open(source, 'rt', encoding='utf-8', newline='') as stream:
        for start, end, country in csv.reader(stream):
            if country != 'CN':
                continue
            first, last = ip_address(start), ip_address(end)
            if first.version != last.version or int(first) > int(last):
                raise ValueError('Invalid IP range in DB-IP CSV')
            address_ranges[first.version].append((int(first), int(last)))

    packed = {}
    for family, ranges in address_ranges.items():
        if not ranges:
            raise ValueError(f'The source has no CN ranges for IPv{family}')
        merged = []
        for first, last in sorted(ranges):
            if merged and first <= merged[-1][1] + 1:
                merged[-1][1] = max(merged[-1][1], last)
            else:
                merged.append([first, last])
        packed[str(family)] = [[format(endpoint, 'x') for endpoint in row] for row in merged]

    output.write_text(json.dumps({
        'source': 'DB-IP Country Lite, CC BY 4.0, https://db-ip.com/db/download/ip-to-country-lite',
        'release': release,
        'country': 'CN',
        'csvSha1': sha1,
        'ranges': packed,
    }, separators=(',', ':')) + '\n', encoding='utf-8')


if __name__ == '__main__':
    parser = ArgumentParser(description='Generate mainland China IPv4 and IPv6 ranges from DB-IP Country Lite CSV')
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--release', required=True)
    parser.add_argument('--sha1', required=True, help='SHA1 published by DB-IP for the uncompressed CSV')
    args = parser.parse_args()
    import_ranges(args.source, args.output, args.release, args.sha1)
