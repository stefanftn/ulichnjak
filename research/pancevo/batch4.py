#!/usr/bin/env python3
"""Batch 4 for Pančevo: remaining local namesakes of the 2019 naming decision.

Espreso (19 Nov 2019) lists the people from Pančevo who got streets in 2019; an obituary on 013info
identifies Vitomir Sudarski and a Pančevo MOJKraj article the painter Zoran Petrović.

Run from the repo root: python3 research/pancevo/batch4.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/pancevo'
BATCH = 4

SOURCES = {
    'espreso-2019': {'title': 'Pored Plavog čuperka i Starih fenjera, Pančevo će dobiti i ulicu Tošeta Proeskog', 'author': 'Espreso',
                     'year': 2019, 'url': 'https://www.espreso.co.rs/vesti/drustvo/469503/pored-plavog-cuperka-i-starih-fenjera-pancevo-ce-dobiti-i-ulicu-toseta-proeskog',
                     'type': 'clanak'},
    '013info-sudarski': {'title': 'Preminuo Vitomir Sudarski', 'author': '013info',
                         'url': 'https://013info.rs/pancevo/drustvo/preminuo-vitomir-sudarski/', 'type': 'clanak'},
    'mojkraj-zpetrovic': {'title': 'Istorija: Slikar, vajar i pisac Zoran Petrović', 'author': 'Pančevo MOJKraj', 'year': 2022,
                          'url': 'https://pancevomojkraj.rs/kultura/17/07/2022/istorija-slikar-vajar-i-pisac-zoran-petrovic/', 'type': 'clanak'},
}

UNKNOWN = 'Према вестима из 2019, улица носи име Панчевца {}; биографски подаци још нису пронађени.'

# osm_name -> (status or None to keep, sources to add, note or None to keep)
U = {
    'Витомира Сударског': ('potvrdjeno', ['espreso-2019', '013info-sudarski'],
                           'Витомир Сударски (рођен 1932), новинар и публициста из Панчева, дугогодишњи главни уредник и директор '
                           'недељника „Панчевац“, некадашњи председник општине Панчево и аутор збирке вицева „Виц о Лали“.'),
    'Зорана Петровића': (None, ['espreso-2019', 'mojkraj-zpetrovic'],
                         'Вероватно по сликару, вајару и писцу Зорану Петровићу (1921–1996) из Сакула, професору Факултета '
                         'ликовних уметности, чија дела чува и Народни музеј Панчево.'),
    'Божидара Вујића': (None, ['espreso-2019'], UNKNOWN.format('Божидара Вујића')),
    'Стојана Ристића': (None, ['espreso-2019'], UNKNOWN.format('Стојана Ристића (Нерона)')),
    'Зорана Душковића': (None, ['espreso-2019'], UNKNOWN.format('Зорана Душковића')),
    'Миливоја Ђорђевића': (None, ['espreso-2019'], UNKNOWN.format('Миливоја Ђорђевића')),
    'Косте Милутиновића': (None, ['espreso-2019'], UNKNOWN.format('Косте Милутиновића')),
    'Мите Петровића': (None, ['espreso-2019'], UNKNOWN.format('Мите Петровића')),
    # identified in batch 3; the 2019 list confirms they are Pančevo people who got streets that year
    'Др Борислава Јанкулова': ('potvrdjeno', ['espreso-2019'], 'Историчар Борислав Јанкулов, некадашњи директор Народног музеја у Панчеву.'),
    'Момчила Параушића': ('potvrdjeno', ['espreso-2019'], 'Песник Момчило Параушић, добитник Награде Градске библиотеке Панчево (1994).'),
    'Јоана Флоре': ('potvrdjeno', ['espreso-2019'], 'Песник Јоан Флора, добитник Нолитове награде (1989).'),
}


def main():
    names = json.loads((CITY / 'names.json').read_text())
    sources = json.loads((CITY / 'sources.json').read_text())
    sources.update(SOURCES)
    by_name = {f['properties']['osm_name']: f['properties']['street_id']
               for f in json.loads((CITY / 'streets.geojson').read_text())['features']}
    for name, (status, src, note) in U.items():
        e = names[by_name[name]]
        cur = e['periods'][0]
        cur['sources'] = [s for s in dict.fromkeys(cur['sources'] + src) if s != 'osm-naziv']
        if status:
            cur['status'] = status
        if note:
            cur['note'] = note
        e['batch'] = BATCH
    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    (CITY / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(U)} streets updated')


if __name__ == '__main__':
    main()
