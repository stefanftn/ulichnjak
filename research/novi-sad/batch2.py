#!/usr/bin/env python3
"""Batch 2 for Novi Sad: former Hungarian/German street names from E. Andrić (2022), see andric2022.tsv.

Every former name is added as an older period without years (the paper does not date individual renamings;
most Hungarian names are from 1867–1918 or 1941–1944). Status is unconfirmed because the list was extracted
through a summarising tool and needs checking against the paper.

Run from the repo root: python3 research/novi-sad/batch2.py
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/novi-sad'
RESEARCH = ROOT / 'research/novi-sad'
BATCH = 2
SRC = 'andric-2022'
SOURCE = {SRC: {'title': 'Мађарски називи улица у Новом Саду', 'author': 'Едита Андрић, Годишњак Филозофског факултета у Новом Саду XLVII-2',
                'year': 2022, 'url': 'https://doi.org/10.19090/gff.2022.2.253-276', 'type': 'clanak'}}
NOTE_HU = 'Мађарски назив (из периода 1867–1918 или 1941–1944); тачне године нису наведене у извору.'
NOTE_DE = 'Назив из периода окупације 1941–1944 (према извору); тачне године нису наведене.'
GERMAN = {'Beethoven utca', 'Goethe utca', 'Schiller utca', 'Hitler Adolf utca', 'Göring utca', 'Mussolini utca'}


def key(s):
    s = s.lower().replace('улица ', '').replace('ул. ', '')
    return re.sub(r'[^0-9a-zа-шђјљњћџ]', '', s)


def main():
    names = json.loads((CITY / 'names.json').read_text())
    sources = json.loads((CITY / 'sources.json').read_text())
    sources.update(SOURCE)
    by_key = {key(f['properties']['osm_name']): f['properties']['street_id']
              for f in json.loads((CITY / 'streets.geojson').read_text())['features']}
    unmatched, added = set(), 0
    for line in (RESEARCH / 'andric2022.tsv').read_text().splitlines():
        if not line or line.startswith('#'):
            continue
        today, former = line.split('\t')
        sid = by_key.get(key(today))
        if not sid:
            unmatched.add(today)
            continue
        e = names[sid]
        if former in {p['name'] for p in e['periods']}:
            continue
        e['periods'].append({'name': former, 'from': None, 'to': None, 'named_after': [], 'sources': [SRC],
                             'status': 'nepotvrdjeno', 'note': NOTE_DE if former in GERMAN else NOTE_HU})
        e['batch'] = BATCH
        e['history_status'] = 'partial'
        added += 1
    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    (CITY / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    (RESEARCH / 'andric2022_unmatched.txt').write_text('\n'.join(sorted(unmatched)) + '\n')
    print(f'{added} former names added; {len(unmatched)} street names not found in OSM (andric2022_unmatched.txt)')


if __name__ == '__main__':
    main()
