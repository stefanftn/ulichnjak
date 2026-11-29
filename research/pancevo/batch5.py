#!/usr/bin/env python3
"""Batch 5 for Pančevo: archival mentions from staropancevo.rs (second part of the page, offset 100000).

The site quotes 19th/20th century news items and says which street they correspond to today.
Each mention becomes an older period without exact years; the date of the mention goes into the note.

Run from the repo root: python3 research/pancevo/batch5.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/pancevo'
BATCH = 5
SRC = ['staropancevo']


def P(name, note):
    return {'name': name, 'from': None, 'to': None, 'named_after': [], 'sources': SRC, 'status': 'potvrdjeno', 'note': note}


# osm_name -> periods to append (oldest last). For Trg slobode the new period is inserted before Kleiner Platz.
ADD = {
    'Максима Горког': [P('„Код пет шева“', 'Помиње се 13. априла 1851.')],
    'Моше Пијаде': [P('Паунова улица', 'Помиње се 29. јануара 1854.')],
    '6. октобра': [P('Frucht Gasse (Житна пијаца)', 'Помиње се 3. децембра 1861.')],
    'Браће Јовановића': [P('Црквена улица', 'Помиње се 11. новембра 1870.')],
    'Жарка Зрењанина': [P('Старчевачка улица', 'Помиње се 1871, 1872. и 1923.')],
    'Трг краља Петра I': [P('Велика пијаца / Главни трг', 'Као Велика пијаца помиње се од 1851. до 1927, као Главни трг 1890.')],
    'Ослобођења': [P('Новосељански пут', 'Помиње се 18. јуна 1922.')],
}
TRG_SLOBODE = P('Parade Platz / Coronini Platz', 'Помиње се 18. октобра 1857.')


def main():
    names = json.loads((CITY / 'names.json').read_text())
    by_name = {f['properties']['osm_name']: f['properties']['street_id']
               for f in json.loads((CITY / 'streets.geojson').read_text())['features']}
    missing = [n for n in list(ADD) + ['Трг слободе'] if n not in by_name]
    for name, periods in ADD.items():
        if name not in by_name:
            continue
        e = names[by_name[name]]
        have = {p['name'] for p in e['periods']}
        e['periods'] += [p for p in periods if p['name'] not in have]
        e['batch'] = BATCH
        e['history_status'] = 'partial'
    e = names[by_name['Трг слободе']]
    if TRG_SLOBODE['name'] not in {p['name'] for p in e['periods']}:
        i = next(i for i, p in enumerate(e['periods']) if p['name'] == 'Kleiner Platz')
        e['periods'].insert(i, TRG_SLOBODE)
    e['batch'] = BATCH
    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    print(f'{len(ADD) + 1 - len(missing)} streets updated; not found: {missing}')


if __name__ == '__main__':
    main()
