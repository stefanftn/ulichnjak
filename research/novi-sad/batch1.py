#!/usr/bin/env python3
"""Batch 1 for Novi Sad: origin of the CURRENT name of every street.

- 737 streets already have an OSM name:etymology:wikidata tag -> confirmed.
- Remaining streets: Wikidata matches from research/novi-sad/wikidata_search.json (checked by hand, below),
  descriptive names with a short note, and people not yet identified.

Run from the repo root: python3 research/novi-sad/batch1.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/novi-sad'
RESEARCH = ROOT / 'research/novi-sad'
BATCH = 1

SOURCES = {
    'osm': {'title': 'OpenStreetMap - ознака name:etymology:wikidata', 'url': 'https://www.openstreetmap.org/copyright', 'type': 'osm'},
    'osm-naziv': {'title': 'OpenStreetMap - назив улице', 'url': 'https://www.openstreetmap.org/copyright', 'type': 'osm'},
    'wikidata': {'title': 'Wikidata - поклапање назива улице са особом/појмом (проверено ручно)', 'url': 'https://www.wikidata.org', 'type': 'wikidata'},
}

# Hand-checked Wikidata matches (street -> QID, optional note)
MATCH = {
    'Бранислава Црнчевића': 'Q521540', 'Бранка Жежеља': 'Q12749316', 'Нови Жежељев мост': 'Q12749316',
    'Браће Јовандић': 'Q12747777', 'Војислава Марића': 'Q22212145', 'Гери Кароља': 'Q1010006',
    'Др Лазе Станојевића': 'Q55388863', 'Ђорђа Табаковића': 'Q10543977', 'Ивана Болдижара': 'Q135673147',
    'Илије Нешина': 'Q142272209', 'Јана Хуса': 'Q43977', 'Карела Чапека': 'Q155855', 'Карас Пала': 'Q1729038',
    'Кароља Селеша': 'Q47516220', 'Косте Хаџи млађег': 'Q138296381', 'Коче Васиљевића': 'Q131552820',
    'Николе Милутиновића': 'Q138303806', 'Павице Мразовић': 'Q110089788', 'Пауле Шосбергер': 'Q134160818',
    'Плато Захарија Орфелина': 'Q2983199', 'Плато Мојсија Путника': 'Q217083', 'Рудолфа Бручија': 'Q2383926',
    'Саве Вла': 'Q2992525', 'Софије Пасковић': 'Q134431234', 'Берислава Берића': 'Q131575768',
    'Бошка Новаковића': 'Q110212734', 'Трг Дортмунда': 'Q1295', 'Хоповска': 'Q1280178', 'Митровачка': 'Q242733',
}
NOTES = {
    'Нови Жежељев мост': 'Мост носи име инжењера Бранка Жежеља, по коме је назван и стари Жежељев мост.',
    'Саве Вла': 'Вероватно по Сави Владиславићу Рагузинском; назив у OpenStreetMap-у изгледа скраћено.',
    'Трг Дортмунда': 'По Дортмунду, побратимском граду Новог Сада.',
    'Хоповска': 'По манастиру Хопово на Фрушкој гори.',
    'Митровачка': 'По Сремској Митровици.',
}

DESC = {
    'Авијатичарска': 'По авијатичарима.', 'Аласка': 'По аласима (речним рибарима).', 'Алмашки плато': 'По Алмашком крају.',
    'Атар': 'По атару (сеоском пољу).', 'Беле њиве': 'Описни назив.', 'Варадински Мост': 'По Петроварадину (Варадину).',
    'Ветерничке битке': 'По бици код Ветерника; догађај још није истражен.', 'Грчкошколска': 'По некадашњој грчкој школи.',
    'Железничка колонија': 'По насељу железничких радника.', 'Земљане ћуприје': 'Стари назив краја: „земљана ћуприја“ (мост).',
    'Златне греде': 'Описни назив.', 'Камендинска': 'Вероватно по Камендину; није утврђено.', 'Католичка порта': 'По порти католичке цркве.',
    'Ложионичка': 'По железничкој ложионици.', 'Лончарска': 'По лончарима.', 'Мајке Југовића': 'Мајка Југовића, лик из српске епске поезије.',
    'Наше сокаче': 'Описни назив.', 'Неимарова': 'По неимарима (градитељима).', 'Омладинског покрета': 'По омладинском покрету.',
    'Плато четири крајцаре': 'По старом новосадском називу „Четири крајцаре“.', 'Приморска': 'По приморју.',
    'Три добра јунака': 'По јунацима из народне песме.', 'Трг 23. октобра': 'Датум ослобођења Новог Сада у Другом светском рату (23. октобар 1944).',
    'Трг галерија': 'По галеријама на тргу.', 'Трг незнаног јунака': 'Посвећен незнаном јунаку.', 'Трг републике': 'Посвећен републици.',
    'Устаничка': 'По устаницима.', 'Хероја са Кошара': 'По браниоцима карауле Кошаре 1999.',
}
for n in ['Нова 21', 'Нова 31', 'Нова 32', 'Нова 4', 'Нова 6', 'Нова 67', 'Нова 78', 'Улица I', 'Улица II', 'Улица III', 'Улица IV',
          'Улица V', 'Улица VI', 'Улица VII', 'Улица VIII', 'Камењар 2', 'Камењар 3', 'Камењар 4', 'Камењар 5']:
    DESC[n] = 'Привремени (бројчани) назив.'


def main():
    streets = json.loads((CITY / 'streets.geojson').read_text())['features']
    names = json.loads((CITY / 'names.json').read_text() or '{}')
    sources = json.loads((CITY / 'sources.json').read_text() or '{}')
    sources.update(SOURCES)
    queries = {l.split('\t')[0]: l.split('\t')[1] for l in (RESEARCH / 'queries.tsv').read_text().splitlines()
               if l and not l.startswith('#')}
    unknown = []
    for f in streets:
        p = f['properties']
        sid, name = p['street_id'], p['osm_name']
        if names.get(sid, {}).get('batch', 0) > BATCH:
            continue
        per = {'name': name, 'from': None, 'to': None}
        if p.get('osm_etymology_wikidata'):
            per.update(named_after=p['osm_etymology_wikidata'].split(';'), sources=['osm'], status='potvrdjeno')
        elif name in MATCH:
            per.update(named_after=[MATCH[name]], sources=['wikidata'], status='nepotvrdjeno')
            if name in NOTES:
                per['note'] = NOTES[name]
        elif name in DESC:
            per.update(named_after=[], sources=['osm-naziv'], status='nepotvrdjeno', note=DESC[name])
        elif name in queries:
            per.update(named_after=[], sources=['osm-naziv'], status='nepotvrdjeno',
                       note=f'Улица носи име особе: {queries[name]}. Више података о овој особи још немамо.')
            unknown.append(name)
        else:
            print('NO DECISION:', name)
            continue
        names[sid] = {'batch': BATCH, 'history_status': 'todo', 'periods': [per]}
    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    (CITY / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    (RESEARCH / 'unknown_people.txt').write_text('\n'.join(sorted(unknown)) + '\n')
    print(f'{len(names)} streets written; {len(unknown)} people still unknown (research/novi-sad/unknown_people.txt)')


if __name__ == '__main__':
    main()
