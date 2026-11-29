#!/usr/bin/env python3
"""Batch 4 for Novi Sad: namesakes without a Wikidata match, identified through sr.wikipedia full-text search
(research/novi-sad/wikipedia_search.json, produced by scripts/wikipedia-search.mjs from wikipedia_queries.tsv).

Only exact article matches are used. Biographies are written in our own words. The identification is
'nepotvrdjeno' unless the article itself says the Novi Sad street is named after the person.

Run from the repo root: python3 research/novi-sad/batch4.py
"""
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/novi-sad'
PEOPLE = ROOT / 'data/people'
SEARCH = json.loads((ROOT / 'research/novi-sad/wikipedia_search.json').read_text())
BATCH = 4

# street_id: (OSM name key in search json, article title, local id, person, confirmed?, note)
H = {
    'novi-sad/djordja-beslina': ('Ђорђа Бешлина', 'Ђорђе Бешлин', 'L-djordje-beslin', dict(
        name='Ђорђе Бешлин', born=1918, died=1941, gender='m', categories=['narodni_heroj'],
        short_bio='Комуниста из Титела и један од организатора устанка у јужној Бачкој 1941. Погинуо је исте године код Србобрана.'), False),
    'novi-sad/vase-jovanovica-cice': ('Васе Јовановића Чиче', 'Васа Јовановић Чича', 'L-vasa-jovanovic-cica', dict(
        name='Васа Јовановић Чича', born=1827, died=1900, gender='m', categories=['lokalna_licnost'],
        short_bio='Официр аустријске војске који је своју имовину завештао Српској православној великој гимназији у Новом Саду.'), False),
    'novi-sad/vere-pavlovic': ('Вере Павловић', 'Вера Павловић', 'L-vera-pavlovic', dict(
        name='Вера Павловић', born=1921, died=1945, gender='z', categories=['narodni_heroj'],
        short_bio='Студенткиња и скојевка, учесница отпора у Новом Саду. После година у мађарским затворима умрла је у логору Равензбрик пред крај рата.'), True),
    'novi-sad/veljka-radenovica': ('Вељка Раденовића', 'Вељко Раденовић', 'L-veljko-radenovic', dict(
        name='Вељко Раденовић', born=1955, died=2012, gender='m', categories=['vojskovodja'],
        short_bio='Потпуковник полиције, командант посебних јединица у Призрену током сукоба на Косову 1998–1999.'), False),
    'novi-sad/vojvode-prijezde': ('Војводе Пријезде', 'Војвода Пријезда', 'L-vojvoda-prijezda', dict(
        name='Војвода Пријезда', gender='m', categories=['vojskovodja'],
        short_bio='Српски великаш који је бранио град Сталаћ од Турака и погинуо при његовом паду 1413; јунак народне епике.'), False),
    'novi-sad/lilike-bem': ('Лилике Бем', 'Ливија Бем Лилика', 'L-lilika-bem', dict(
        name='Ливија (Лилика) Бем', born=1919, died=1941, gender='z', categories=['narodni_heroj'],
        short_bio='Новосадска комунисткиња и активисткиња омладинских покрета, међу њима јеврејског Хашомер Хацаира. Мађарске окупационе власти осудиле су је на смрт 1941.'), False),
    'novi-sad/milana-simina': ('Милана Симина', 'Милан Симин', 'L-milan-simin', dict(
        name='Милан Симин', born=1914, died=1941, gender='m', categories=['narodni_heroj'],
        short_bio='Подофицир и комуниста, борац првог Новосадског партизанског одреда. Погинуо је код Ченеја у јулу 1941.'), False),
    'novi-sad/miloja-ciplica': ('Милоја Чиплића', 'ОШ „Милоје Чиплић” Нови Бечеј', 'L-miloje-ciplic', dict(
        name='Милоје Чиплић', gender='m', categories=['knjizevnik'],
        short_bio='Писац и револуционар из Новог Бечеја.'), False),
    'novi-sad/petra-drezgica': ('Петра Дрезгића', 'Списак ректора Универзитета у Новом Саду', 'L-petar-drezgic', dict(
        name='Петар Дрезгић', gender='m', categories=['naucnik'],
        short_bio='Професор, ректор Универзитета у Новом Саду од 1971. до 1975.'), False),
    'novi-sad/slavka-borojevica': ('Славка Боројевића', 'Списак ректора Универзитета у Новом Саду', 'L-slavko-borojevic', dict(
        name='Славко Боројевић', gender='m', categories=['naucnik'],
        short_bio='Професор, ректор Универзитета у Новом Саду од 1975. до 1977.'), False),
    'novi-sad/stevana-calenica': ('Стевана Чаленића', 'Стеван Чаленић', 'L-stevan-calenic', dict(
        name='Стеван Чаленић Гица', born=1922, died=1943, gender='m', categories=['narodni_heroj'],
        short_bio='Графички радник из Чуруга и организатор омладинског отпора у Новом Саду. Ухапшен 1941, умро 1943. у логору на Источном фронту; брат глумице Даре Чаленић.'), False),
}


def main():
    names = json.loads((CITY / 'names.json').read_text())
    sources = json.loads((CITY / 'sources.json').read_text())
    for sid, (key, title, pid, person, confirmed) in H.items():
        hit = next(r for r in SEARCH[key]['results'] if r['title'] == title)
        src = 'wp-' + pid[2:]
        url = f'https://sr.wikipedia.org/w/index.php?title={quote(title.replace(" ", "_"))}&oldid={hit["revision"]}'
        sources[src] = {'title': title, 'author': 'Википедија (CC BY-SA 4.0)', 'type': 'wikipedia', 'revision': hit['revision'], 'url': url}
        p = {'id': pid, 'type': 'osoba', **person, 'wikipedia_sr': 'https://sr.wikipedia.org/wiki/' + quote(title.replace(' ', '_'))}
        if 'Списак' in title or 'ОШ' in title:
            del p['wikipedia_sr']
        (PEOPLE / f'{pid}.json').write_text(json.dumps(p, ensure_ascii=False, indent=2) + '\n')
        e = names[sid]
        cur = e['periods'][0]
        assert cur['name'] == key, (sid, cur['name'])
        cur['named_after'] = [pid]
        cur['sources'] = list(dict.fromkeys(cur['sources'] + [src]))
        cur['status'] = 'potvrdjeno' if confirmed else 'nepotvrdjeno'
        cur['note'] = ('Чланак наводи да улица у Новом Саду носи њено име.' if confirmed else
                       'Особа је одређена по поклапању имена са чланком на Википедији; да је улица названа баш по њој још није потврђено.')
        e['batch'] = BATCH
        e.setdefault('history_status', 'todo')
    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    (CITY / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(H)} namesakes identified')


if __name__ == '__main__':
    main()
