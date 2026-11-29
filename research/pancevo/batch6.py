#!/usr/bin/env python3
"""Batch 6 for Pančevo: the official 2019 naming decision.

„Одлука о утврђивању назива улица и засеока на територији града Панчева и насељених места“ and
„Одлука о промени назива улице на подручју МЗ Центар“ (Штросмајерова -> Милоша Црњанског),
both adopted on 25 Nov 2019 and published in Službeni list grada Pančeva 34/2019.
The decision has no explanation of the names, so it confirms names and the year, not the namesakes.

Run from the repo root: python3 research/pancevo/batch6.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/pancevo'
BATCH = 6
SRC = 'sl-34-2019'
SOURCE = {SRC: {'title': 'Службени лист града Панчева, бр. 34/2019 (одлуке Скупштине града од 25. 11. 2019)',
                'author': 'Град Панчево', 'year': 2019, 'url': 'https://www.pancevo.rs/?wpfb_dl=3597', 'type': 'odluka'}}
NEW_STREET_NOTE = 'Одлуком из 2019. ова улица је добила назив као нова улица; ранији назив из OpenStreetMap-а вероватно је био незваничан.'


def main():
    names = json.loads((CITY / 'names.json').read_text())
    sources = json.loads((CITY / 'sources.json').read_text())
    sources.update(SOURCE)
    by_name = {f['properties']['osm_name']: f['properties']['street_id']
               for f in json.loads((CITY / 'streets.geojson').read_text())['features']}
    n = 0
    for e in names.values():
        cur = e['periods'][0]
        if cur.get('from') == 2019 and '013info-2019' in cur['sources']:
            cur['sources'] = list(dict.fromkeys(cur['sources'] + [SRC]))
            e['batch'] = BATCH
            n += 1
    # Official renaming
    e = names[by_name['Милоша Црњанског']]
    e['periods'][0]['sources'] = list(dict.fromkeys(e['periods'][0]['sources'] + [SRC]))
    e['periods'][0]['status'] = 'potvrdjeno'
    e['periods'][1]['sources'] = list(dict.fromkeys(e['periods'][1]['sources'] + [SRC]))
    e['periods'][1]['note'] = 'Скупштина града је 25. 11. 2019. донела одлуку о промени назива.'
    e['batch'] = BATCH
    # OSM old_name entries that the decision treats as new streets, not renamings
    for name in ['Бановић Страхиње', 'Добрих суседа', 'Зеленог рузмарина', 'Секеља из Буковине']:
        e = names[by_name[name]]
        for p in e['periods'][1:]:
            p['note'] = NEW_STREET_NOTE
        e['batch'] = BATCH
    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    (CITY / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print(f'{n} streets from the 2019 decision got the official source')


if __name__ == '__main__':
    main()
