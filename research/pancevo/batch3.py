#!/usr/bin/env python3
"""Batch 3 for Pančevo: local personalities (first part).

Identified through sr.wikipedia articles that mention the person in a Pančevo context.
The street itself is usually not mentioned there, so the link street -> person stays unconfirmed
unless stated otherwise.

Run from the repo root after batch2.py: python3 research/pancevo/batch3.py
"""
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/pancevo'
BATCH = 3


def wp(title, note=None):
    return {'title': title, 'author': 'Википедија (CC BY-SA 4.0)', 'url': 'https://sr.wikipedia.org/wiki/' + quote(title.replace(' ', '_')),
            'type': 'wikipedia', **({'note': note} if note else {})}


SOURCES = {
    'wp-gubec': wp('Матија Губец'),
    'wp-pokolj': wp('Покољ у Панчеву 1941.'),
    'wp-gimnazija': wp('Гимназија „Урош Предић” Панчево'),
    'wp-kapela': wp('Капела Св. Георгија на православном гробљу у Панчеву'),
    'wp-okovano': wp('Оковано стабло'),
    'wp-banjica': wp('Логор Бањица'),
    'wp-nagrada-gbp': wp('Награда Градске библиотеке Панчево'),
    'wp-nolit': wp('Нолитова награда'),
    'wp-braca': wp('Браца Петров'),
    'wp-mileker': wp('Feliks Mileker'),
    'wp-rado-ide': wp('Радо иде Србин у војнике'),
    'wp-milosavljevic': wp('Стеван Милосављевић (сликар)'),
}

# osm_name -> (named_after, sources, status, note)
U = {
    'Борислава Петрова Браце': (['Q12749349'], ['wp-braca'], 'nepotvrdjeno',
                                'По његовом имену названа је и основна школа у Панчеву.'),
    'Феликса Милекера': (['Q12745243'], ['wp-mileker'], 'nepotvrdjeno', None),
    'Николе Ђурковића': (['Q16085440'], ['wp-rado-ide'], 'nepotvrdjeno',
                          'Никола Ђурковић је предводио панчевачко Дилетантско позоришно друштво.'),
    'Стевана Милосављевића': (['Q94911365'], ['wp-milosavljevic'], 'nepotvrdjeno',
                              'Вероватно по сликару Стевану Милосављевићу, коме је Народни музеј Панчево посветио изложбе.'),
    'Владимира Жестића': ([], ['wp-pokolj'], 'nepotvrdjeno',
                          'Вероватно по Владимиру Жестићу, једној од жртава немачког покоља у Панчеву у априлу 1941.'),
    'Јове Максина': ([], ['wp-pokolj'], 'nepotvrdjeno',
                     'Вероватно по Јовану Максину, једној од жртава немачког покоља у Панчеву у априлу 1941.'),
    'Игњата Барајевца': ([], ['wp-gimnazija'], 'nepotvrdjeno',
                         'Вероватно по Игњату Барајевцу, панчевачком трговцу житом који је завештао имање за оснивање гимназије.'),
    'Марије и Лазара Драгичевића': ([], ['wp-kapela'], 'potvrdjeno',
                                    'Марија и Лазар Драгичевић, угледни панчевачки добротвори и мецене из 19. века.'),
    'Др Борислава Јанкулова': ([], ['wp-okovano'], 'nepotvrdjeno',
                               'Вероватно по историчару Бориславу Јанкулову, некадашњем директору Народног музеја у Панчеву.'),
    'Др Жарка Фогараша': ([], ['wp-banjica'], 'nepotvrdjeno',
                          'Вероватно по лекару др Жарку Фогарашу, присталици НОП-а и логорашу Бањице у Другом светском рату.'),
    'Момчила Параушића': ([], ['wp-nagrada-gbp'], 'nepotvrdjeno',
                          'Вероватно по песнику Момчилу Параушићу, добитнику Награде Градске библиотеке Панчево (1994).'),
    'Јоана Флоре': ([], ['wp-nolit'], 'nepotvrdjeno',
                    'Вероватно по песнику Јоану Флори, добитнику Нолитове награде (1989).'),
    'Мите Ранкова': ([], ['osm-naziv'], 'nepotvrdjeno',
                     'Можда по Димитрију Ранкову, аутору књиге „Улице и тргови Панчева“ (1982); треба потврдити.'),
}


def main():
    names = json.loads((CITY / 'names.json').read_text())
    sources = json.loads((CITY / 'sources.json').read_text())
    sources.update(SOURCES)
    by_name = {f['properties']['osm_name']: f['properties']['street_id']
               for f in json.loads((CITY / 'streets.geojson').read_text())['features']}
    for name, (after, src, status, note) in U.items():
        entry = names[by_name[name]]
        cur = entry['periods'][0]
        keep = [s for s in cur['sources'] if s not in ('wikidata', 'osm-naziv')]
        cur.update(named_after=after, sources=keep + src, status=status)
        if note:
            cur['note'] = note
        else:
            cur.pop('note', None)
        entry['batch'] = BATCH

    # Matija Gubec -> Dragutin Ilkić Birta: the Wikipedia article gives exact years
    e = names[by_name['Драгутина Илкића Бирте']]
    e['periods'][0].update(**{'from': 2018})
    e['periods'][0]['sources'] = list(dict.fromkeys(e['periods'][0]['sources'] + ['wp-gubec']))
    e['periods'][0]['note'] = 'Улица је 2018. преименована из Улице Матије Гупца.'
    e['periods'][1].update(**{'from': 1946, 'to': 2018})
    e['periods'][1]['sources'] = ['wp-gubec', 'pancevocity-2017', 'tportal-2019']
    e['periods'][1].pop('note', None)
    e['batch'] = BATCH

    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    (CITY / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(U) + 1} streets updated')


if __name__ == '__main__':
    main()
