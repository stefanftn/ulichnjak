#!/usr/bin/env python3
"""Batch 8 for Pančevo: short explanations of former names (what the name means / after whom it was named).

Descriptive names get a translation of the name (a fact about the word itself). Names after people only get
a namesake when it is unambiguous; the person is linked later via Wikidata search (queries.tsv, keys 'СТАРИ: ...').
Everything inferred from the name alone stays 'nepotvrdjeno' (the period status is not changed here).

Run from the repo root: python3 research/pancevo/batch8.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
F = ROOT / 'data/cities/pancevo/names.json'
BATCH = 8

# old name -> explanation (Cyrillic, shown in the app)
MEANING = {
    'Frucht Gasse (Житна пијаца)': 'Немачки: Житна улица, по житној пијаци.',
    'Јесења': 'Један од назива по годишњим добима.',
    'Herbst Gasse': 'Немачки: Јесења улица.',
    'Утвин аеродром': 'Привремени назив по оближњем аеродрому фабрике авиона Утва.',
    'Стрелиште до пруге': 'Привремени назив по насељу Стрелиште и положају уз пругу.',
    'Црквена улица': 'Назив по цркви у улици.',
    'Спољна Петефијева': 'Наставак Петефијеве улице, назване по мађарском песнику Шандору Петефију.',
    'Mercy Gasse': 'Немачки: Мерцијева улица, по грофу Клаудију Флоримунду Мерсију, управнику Баната у XVIII веку.',
    'Мерцијева': 'По грофу Клаудију Флоримунду Мерсију, првом управнику Тамишког Баната (XVIII век).',
    'Merczy utcza / Mercy Gasse / Мерцијева улица': 'По грофу Клаудију Флоримунду Мерсију, првом управнику Тамишког Баната.',
    'Drei Jäger Gasse': 'Немачки: Улица три ловца, вероватно по називу гостионице.',
    'Király utcza': 'Мађарски: Краљева улица.',
    'Király utca': 'Мађарски: Краљева улица.',
    'Floriani Gasse': 'Немачки: Флоријанова улица, по Светом Флоријану, заштитнику од пожара.',
    'Стари насип': 'Назив по старом насипу.',
    'Зимска': 'Један од назива по годишњим добима.',
    'Winter Gasse': 'Немачки: Зимска улица.',
    'Tél utcza / Winter Gasse / Зимска улица': 'Мађарски и немачки: Зимска улица.',
    'Стрелиште V ред': 'Привремени назив: пети ред (улица) у насељу Стрелиште.',
    'Стрелиште III ред': 'Привремени назив: трећи ред (улица) у насељу Стрелиште.',
    'Стрелиште II ред': 'Привремени назив: други ред (улица) у насељу Стрелиште.',
    'Стрелиште I ред до пруге': 'Привремени назив: први ред у насељу Стрелиште, уз пругу.',
    'Улица између I и VII реда': 'Привремени назив у насељу Стрелиште, по положају између првог и седмог реда.',
    'Ружин просек': 'Просек је пролаз између улица; назив по ружи.',
    'Корвинска': 'По Матији Корвину, угарском краљу из XV века.',
    'Schiffgasse': 'Немачки: Бродска улица, по бродовима и пристаништу на Тамишу.',
    'Вардарска': 'По реци Вардар.',
    'Sieben Schwaben Gasse': 'Немачки: Улица седам Шваба, вероватно по гостионици; „Седам Шваба“ су ликови из познате немачке народне приче.',
    '„Код пет шева“': 'Назив по гостионици „Код пет шева“.',
    'Engel Gasse': 'Немачки: Анђеоска улица, вероватно по гостионици или кући „Код анђела“.',
    'Türken Gasse': 'Немачки: Турска улица.',
    'Кумановска': 'По граду Куманову и Кумановској бици 1912.',
    'Баторијева': 'Вероватно по угарској племићкој породици Батори.',
    'Báthory utcza / Bathori Gasse / Баторијева улица': 'Вероватно по угарској племићкој породици Батори.',
    'Паунова улица': 'Назив по пауну, вероватно по гостионици.',
    'Stockhaus Gasse': 'Немачки: Улица код затвора (Stockhaus је стари назив за затвор).',
    'Новосељански пут': 'Пут који је водио ка Новом Селу.',
    'Зрењанинска': 'По граду Зрењанину.',
    'Црвена': 'Описни назив (Црвена улица).',
    'Enges Gasse': 'Немачки: Уска улица.',
    'Гизелина': 'По надвојвоткињи Гизели, ћерки цара Фрање Јосифа.',
    'Gizela utcza / Gizella Gasse / Гизелина улица': 'По надвојвоткињи Гизели, ћерки цара Фрање Јосифа.',
    'Jungfer Gasse': 'Немачки: Девојачка улица.',
    'Велика пијаца / Главни трг': 'Главни градски трг, на коме је била велика пијаца.',
    'Parade Platz / Coronini Platz': 'Немачки: Парадни трг (за војне смотре); касније по генералу Јохану Баптисту Коронинију.',
    'Kleiner Platz': 'Немачки: Мали трг.',
    'Herrengasse': 'Немачки: Господска улица.',
    'Kaiser Strasse': 'Немачки: Царска улица.',
    'Народног фронта': 'По Народном фронту Југославије, политичкој организацији после Другог светског рата.',
    'Krebs Gasse': 'Немачки: Рачја улица (по раку), вероватно по гостионици.',
    'Старчевачка улица': 'Улица која води ка Старчеву.',
    'Други просек братства-јединства': 'Привремени назив: други пролаз из Улице братства и јединства.',
}


def main():
    d = json.loads(F.read_text())
    n = 0
    for sid, e in d.items():
        touched = False
        for p in e['periods'][1:]:
            m = MEANING.get(p['name'])
            if not m or p.get('named_after'):
                continue
            note = p.get('note') or ''
            if m in note:
                continue
            p['note'] = (m + (' ' + note if note else '')).strip()
            touched = True
            n += 1
        if touched:
            e['batch'] = BATCH
    F.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print(f'{n} former names explained')


if __name__ == '__main__':
    main()


# Batch 9: former-name namesakes linked from wikidata_search.json ('СТАРИ: ...' queries), checked by hand
LINKS = {
    'Mercy Gasse': 'Q111993', 'Мерцијева': 'Q111993', 'Merczy utcza / Mercy Gasse / Мерцијева улица': 'Q111993',
    'Корвинска': 'Q188634', 'Гизелина': 'Q231871', 'Gizela utcza / Gizella Gasse / Гизелина улица': 'Q231871',
    'Parade Platz / Coronini Platz': 'Q112400', 'Спољна Петефијева': 'Q81219', 'Кумановска': 'Q2346983',
    'Floriani Gasse': 'Q298845',
}


def link():
    d = json.loads(F.read_text())
    n = 0
    for e in d.values():
        for p in e['periods'][1:]:
            q = LINKS.get(p['name'])
            if q and q not in p['named_after']:
                p['named_after'].append(q)
                e['batch'] = 9
                n += 1
    F.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print(f'{n} former names linked to their namesake')


if __name__ == '__main__' and 'link' in __import__('sys').argv:
    link()
