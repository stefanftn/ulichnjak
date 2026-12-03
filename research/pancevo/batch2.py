#!/usr/bin/env python3
"""Batch 2 for Pančevo: FORMER names.

Sources: sr.wikipedia „Списак улица у Панчеву“ (revision 31603342, CC BY-SA), OSM old_name tags,
news about the 2017-2019 renamings, and staropancevo.rs (archival first mentions).
Periods from the Wikipedia list with explicit years are marked confirmed; undated ones unconfirmed.

Run from the repo root after batch1.py: python3 research/pancevo/batch2.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/pancevo'
BATCH = 2

SOURCES = {
    'osm-old': {'title': 'OpenStreetMap - ознака old_name', 'url': 'https://www.openstreetmap.org/copyright', 'type': 'osm'},
    '021-2019': {'title': 'Pančevo briše Štrosmajerovu, dobija Lalošku ulicu', 'author': '021.rs / 013info', 'year': 2019,
                 'url': 'https://www.021.rs/info/vojvodina/212645/pancevo-brise-strosmajerovu-dobija-lalosku-ulicu', 'type': 'clanak'},
    'tportal-2019': {'title': 'Banatski Hrvati prosvjeduju zbog promjene naziva ulica u Pančevu', 'author': 'tportal.hr', 'year': 2019,
                     'url': 'https://www.tportal.hr/vijesti/clanak/banatski-hrvati-prosvjeduju-zbog-promjene-naziva-ulica-u-pancevu-20190530', 'type': 'clanak'},
    'staropancevo': {'title': 'ArhiVesnik - pančevačke vesti iz daleke prošlosti', 'author': 'Staro Pančevo',
                     'url': 'https://staropancevo.rs/a', 'type': 'web'},
}

W = ['wp-lista']
BEFORE_1980 = 'Према извору, назив је коришћен пре 1980.'


def P(name, frm=None, to=None, after=None, note=None, src=None, status=None):
    """A former-name period. Dated Wikipedia periods are confirmed, undated ones are not."""
    src = src or W
    if status is None:
        status = 'potvrdjeno' if (frm or to) else 'nepotvrdjeno'
    p = {'name': name, 'from': frm, 'to': to, 'named_after': after or [], 'sources': src, 'status': status}
    if note:
        p['note'] = note
    return p


# osm_name -> (current_from, current_note, extra sources for the current period, [former periods newest first])
H = {
    'Аксентија Максимовића': (1951, None, W, [
        P('Јесења', 1944, 1951), P('Herbst Gasse', 1941, 1944), P('Јесења', 1918, 1941)]),
    'Аугустинчићева': (None, None, W, [P('Утвин аеродром', note=BEFORE_1980)]),
    'Боре Станковића': (None, None, W, [P('Стрелиште до пруге', note=BEFORE_1980)]),
    'Братства јединства': (None, None, W, [P('Спољна Петефијева', note='Према извору, назив је коришћен пре 1968.')]),
    'Др Васе Богданова': (None, None, W, [P('Стрелиште III ред', note=BEFORE_1980)]),
    'Вељка Петровића': (None, None, W, [P('Стрелиште II ред', note=BEFORE_1980)]),
    'Војводе Живојина Мишића': (None, 'Година враћања назива по војводи Мишићу није наведена у извору.', W, [
        P('Народног фронта', 1946, None, note='Крај периода није наведен у извору.'),
        P('Војводе Мишића', 1944, 1946, ['Q1138038']),
        P('Franz List Gasse', 1941, 1944, ['Q41309']),
        P('Деакова', 1918, 1921, ['Q508823'], note='Период 1921-1941 није наведен у извору.'),
        P('Deák utcza / Deak Gasse / Деакова улица', 1891, 1918, ['Q508823']),
        P('Krebs Gasse', 1855, 1891)]),
    'Војводе Радомира Путника': (None, None, None, [
        P('ЈНА', after=['Q272110'], note='Период није наведен у извору.'),
        P('Kaiser Strasse', src=['staropancevo'], status='potvrdjeno', note='Помиње се у предрачуну за калдрмисање из 1835.')]),
    'Војводе Петра Бојовића': (None, None, None, [
        P('Herrengasse', src=['staropancevo'], status='potvrdjeno', note='Помиње се у предрачуну за калдрмисање из 1835.')]),
    'Генерала Петра Арачића': (2013, None, W, [P('Петра Драпшина', None, 2013, ['Q35892'])]),
    'Горана Ковачића': (None, None, W, [P('Утвин аеродром', note=BEFORE_1980)]),
    'Гундулићева': (None, None, W, [P('Стрелиште III ред', note=BEFORE_1980)]),
    'Димитрија Туцовића': (1951, None, W, [
        P('Генералисимуса Стаљина', 1946, 1951, ['Q855']), P('Јабучки пут', 1944, 1946, ['Q630429']),
        P('Apfeldorf Strasse', 1941, 1944, ['Q630429']), P('Јабучки пут', 1918, 1941, ['Q630429']),
        P('Almasi utca', 1891, 1918), P('Jabukaer Strasse', 1855, 1891, ['Q630429'])]),
    'Др Светислава Касапиновића': (None, None, W, [
        P('Корвинска', note='Период није наведен у извору.'),
        P('Schiffgasse', src=['staropancevo'], status='potvrdjeno', note='Помиње се у предрачуну за калдрмисање из 1835.')]),
    'Др Синише Станковића': (None, None, W, [P('Стрелиште III ред', note=BEFORE_1980)]),
    'Драгомира Крањчевића': (None, None, W, [P('Стрелиште V ред', note=BEFORE_1980)]),
    'Ибарска': (None, None, None, [P('Вардарска', note='Период није наведен у извору.')]),
    'Ивана Цанкара': (None, None, W, [P('Стрелиште I ред до пруге', note='Период није наведен у извору.')]),
    'Иве Андрића': (None, None, W, [P('Улица између I и VII реда', note=BEFORE_1980)]),
    'Илариона Руварца': (None, None, W, [P('Рифата Бурџевића Трше', after=['Q11158833'], note='Период није наведен у извору.')]),
    'Илије Гарашанина': (None, None, W, [P('Слободана Пенезића', after=['Q14702636'], note='Период није наведен у извору.')]),
    'Исидоре Секулић': (None, None, W, [P('Улица између I и VII реда', note=BEFORE_1980)]),
    'Јосифа Панчића': (None, None, W, [P('Стрелиште III ред', note=BEFORE_1980)]),
    'Карађорђева': (1921, None, W, [
        P('Király utca', 1891, 1921, note='Википедија исти стари назив наводи и за Улицу цара Лазара; треба проверити.', status='nepotvrdjeno'),
        P('Floriani Gasse', 1855, 1891, status='nepotvrdjeno', note='Википедија исти стари назив наводи и за Улицу цара Лазара; треба проверити.'),
        P('Sieben Schwaben Gasse', 1822, 1855, src=['wp-lista', 'staropancevo'],
          note='„Седам Шваба“; улица се помиње већ у вези са пожаром из 1818.')]),
    'Кнеза Михаила Обреновића': (None, None, None, [P('Пролетерских бригада', after=['Q12757918'], note='Период није наведен у извору.')]),
    'Косовска': (1944, 'Исти назив улица је носила и 1921-1941.', W, [
        P('Georg Daxner Gasse', 1941, 1944), P('Косовска', 1921, 1941, ['Q1231']),
        P('Валеријина', 1918, 1921, ['Q234002']),
        P('Valerija utcza / Valerija Gasse / Валеријина улица', 1891, 1918, ['Q234002'])]),
    'Љубомира Ковачевића': (None, None, None, [P('Мите Богојевског', note='Период није наведен у извору.')]),
    'Милорада Бате Михаиловића': (2011, None, W, [
        P('Георги Димитрова', 1946, 2011, ['Q155074']),
        P('Капетана Арачића', 1944, 1946, ['Q12757177'], note='Вероватно по Петру Арачићу, који је као капетан 1918. ослободио Панчево.'),
        P('Edmund Steinacker Gasse', 1941, 1944, ['Q1286870']),
        P('Капетана Арачића', 1921, 1941, ['Q12757177']),
        P('Ракоцијева', 1918, 1921, ['Q181333']),
        P('Rákóczy utcza / Rakoczy Gasse / Ракоцијева улица', 1891, 1918, ['Q181333']),
        P('Engel Gasse', None, 1891), P('Türken Gasse', note='Помиње се 1855.')]),
    'Мите Топаловића': (1946, None, W, [
        P('Кумановска', 1944, 1946), P('Anton Hauber Gasse', 1941, 1944), P('Кумановска', 1921, 1941),
        P('Баторијева', 1918, 1921), P('Báthory utcza / Bathori Gasse / Баторијева улица', 1891, 1918),
        P('Rosmarin Gasse', 1855, 1891, src=['wp-lista', 'staropancevo'],
          note='Ружмаринска улица, по трговачкој радњи „Код три рузмарина“ (помиње се 1809).')]),
    'Његошева': (1921, None, W, [P('Széchenyi utca', 1891, 1921, ['Q279397']), P('Stockhaus Gasse', 1855, 1891)]),
    'Сокаче': (1953, None, W, [
        P('Лењинградска', 1944, 1953, ['Q656']), P('Enges Gasse', 1941, 1944), P('Вилзонова', 1921, 1941, ['Q34296']),
        P('Гизелина', 1918, 1921), P('Gizela utcza / Gizella Gasse / Гизелина улица', 1891, 1918), P('Jungfer Gasse', None, 1891)]),
    'Трг слободе': (None, 'Година добијања данашњег назива није наведена у извору.', W, [
        P('Трг маршала Тита', 1946, None, ['Q9161'], note='Крај периода није наведен у извору.'),
        P('Трг краља Александра', 1944, 1946, ['Q207384']),
        P('Prinz Eugen Platz', 1941, 1944, ['Q152428']),
        P('Трг краља Александра (Житни трг)', 1921, 1941, ['Q207384']),
        P('Трг престолонаследника Александра', 1920, 1921, ['Q207384']),
        P('Мала пијаца (Јелисаветин трг)', 1918, 1920, ['Q150782']),
        P('Elizabeth Platz / Erzsébet tér / Јелисаветин трг', 1891, 1918, ['Q150782']),
        P('Kleiner Platz', None, None, src=['staropancevo'], status='potvrdjeno', note='Мали трг; у званичним документима први пут се помиње 1822.')]),
    'Хаџи Проданова': (None, None, None, [P('Лава Толстоја', after=['Q7243'], note='Период није наведен у извору.')]),
    'Цара Душана': (1946, None, W, [
        P('Цара Душана - доња', 1944, 1946, ['Q207303']), P('Mercy Gasse', 1941, 1944), P('Цара Душана - доња', 1921, 1941, ['Q207303']),
        P('Мерцијева', 1918, 1921), P('Merczy utcza / Mercy Gasse / Мерцијева улица', 1891, 1918), P('Drei Jäger Gasse', 1855, 1891)]),
    'Цара Лазара': (1944, None, W, [
        P('Adam Müller Gutenbrunn Gasse', 1941, 1944, ['Q79061']), P('Цара Лазара', 1921, 1941, ['Q310197']),
        P('Громонова', 1918, 1921),
        P('Király utcza', 1891, 1918, status='nepotvrdjeno', note='Википедија исти стари назив наводи и за Карађорђеву улицу; треба проверити.'),
        P('Floriani Gasse', status='nepotvrdjeno', note='Помиње се 1855. Википедија исти назив наводи и за Карађорђеву улицу.')]),
    'Цвијићева': (None, None, W, [P('Стрелиште V ред', note=BEFORE_1980)]),
    'Црногорска': (None, None, W, [P('Стари насип', note='Према извору, назив је коришћен пре 1969.')]),
    'Чумићева': (None, 'Година добијања данашњег назива није наведена у извору.', W, [
        P('Симе Чабраје', 1946, None, note='Крај периода није наведен у извору.'), P('Зимска', 1944, 1946),
        P('Winter Gasse', 1941, 1944), P('Зимска', 1918, 1941),
        P('Tél utcza / Winter Gasse / Зимска улица', 1891, 1918)]),
    'Шабачка': (None, None, W, [
        P('Зрењанинска', 1971, None, note='Крај периода није наведен у извору.'),
        P('Црвена', None, 1971)]),
    # OSM old_name tags and news
    'Бановић Страхиње': (None, None, None, [P('Македонска', src=['osm-old'], status='nepotvrdjeno', after=['Q103251'],
                                              note='Према OpenStreetMap-у; период није познат.')]),
    'Делфе Иванић': (None, None, None, [P('Ружин просек', src=['osm-old'], status='nepotvrdjeno', note='Према OpenStreetMap-у; период није познат.')]),
    'Добрих суседа': (None, None, None, [P('Јоакима Вујића', None, 2019, ['Q1269140'], src=['osm-old'], status='nepotvrdjeno',
                                           note='Према OpenStreetMap-у; вероватно део улице који је 2019. добио нови назив.')]),
    'Зеленог рузмарина': (None, None, None, [P('Јоакима Вујића', None, 2019, ['Q1269140'], src=['osm-old'], status='nepotvrdjeno',
                                               note='Према OpenStreetMap-у; вероватно део улице који је 2019. добио нови назив.')]),
    'Секеља из Буковине': (None, None, None, [P('Други просек братства-јединства', None, 2019, src=['osm-old'], status='nepotvrdjeno',
                                                note='Према OpenStreetMap-у.')]),
    'Милоша Црњанског': (2019, None, ['021-2019', 'tportal-2019'], [
        P('Штросмајерова', None, 2019, ['Q434257'], src=['osm-old', '021-2019', 'tportal-2019'], status='potvrdjeno',
          note='Градско веће је 2019. усвојило промену назива.')]),
    'Драгутина Илкића Бирте': (None, 'Према изворима, улица је добила ово име уместо Улице Матије Гупца (одлука комисије из 2017, у поступку 2019).',
                               ['pancevocity-2017', 'tportal-2019'], [
        P('Матије Гупца', None, None, ['Q715968'], src=['pancevocity-2017', 'tportal-2019'], status='potvrdjeno',
          note='Година промене није сигурна (2017-2019).')]),
}


def main():
    names = json.loads((CITY / 'names.json').read_text())
    sources = json.loads((CITY / 'sources.json').read_text())
    sources.update(SOURCES)
    by_name = {}
    for f in json.loads((CITY / 'streets.geojson').read_text())['features']:
        by_name[f['properties']['osm_name']] = f['properties']['street_id']
    missing = [n for n in H if n not in by_name]
    for name, (cur_from, cur_note, cur_src, older) in H.items():
        sid = by_name.get(name)
        if not sid:
            continue
        entry = names[sid]
        cur = entry['periods'][0]
        if cur_from:
            cur['from'] = cur_from
        if cur_note:
            cur['note'] = (cur.get('note', '') + ' ' + cur_note).strip()
        if cur_src:
            cur['sources'] = list(dict.fromkeys(cur['sources'] + cur_src))
        entry['periods'] = [cur] + older
        entry['batch'] = BATCH
        entry['history_status'] = 'partial'
    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    (CITY / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(H) - len(missing)} streets got former names; not found: {missing}')


if __name__ == '__main__':
    main()
