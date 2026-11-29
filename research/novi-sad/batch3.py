#!/usr/bin/env python3
"""Batch 3 for Novi Sad: naming history from sr.wikipedia articles about individual streets and squares
(texts in research/novi-sad/wikipedia/, downloaded by scripts/wikipedia-category.mjs).

For each street the dated Wikipedia periods replace the timeline; undated former names from batch 2
(Andrić 2022) that are not already covered are kept at the end.

Run from the repo root: python3 research/novi-sad/batch3.py
"""
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
CITY = ROOT / 'data/cities/novi-sad'
WIKI = ROOT / 'research/novi-sad/wikipedia'
BATCH = 3


def wp_source(title):
    head = (WIKI / (title + '.txt')).read_text().splitlines()
    rev = int(head[2].split(':')[1])
    return {'title': title, 'author': 'Википедија (CC BY-SA 4.0)', 'type': 'wikipedia', 'revision': rev,
            'url': f'https://sr.wikipedia.org/w/index.php?title={quote(title.replace(" ", "_"))}&oldid={rev}'}


def P(name, frm=None, to=None, after=None, note=None, status='potvrdjeno'):
    p = {'name': name, 'from': frm, 'to': to, 'named_after': after or [], 'status': status}
    if note:
        p['note'] = note
    return p


# street_id -> (wikipedia article, current period 'from' or None, current note or None, [former periods newest first])
H = {
    'novi-sad/bulevar-oslobodjenja': ('Булевар ослобођења (Нови Сад)', 1991, 'Булевар је грађен у фазама од 1962. до касних седамдесетих.', [
        P('Булевар 23. октобра', None, 1991, note='У част 23. октобра 1944, дана ослобођења Новог Сада.')]),
    'novi-sad/dunavska': ('Дунавска улица (Нови Сад)', None, 'Коначно име Дунавска добила је крајем XVIII века (нем. Donau-Gasse, мађ. Duna utca).', [
        P('Auf den Brucken (Улица на ћупријама)', note='Назив са карата с почетка XVIII века, по дрвеним мостићима преко бара.'),
        P('Петроварадинска улица', note='Најстарији назив на картама, јер је улица водила ка понтонском мосту и Петроварадину.')]),
    'novi-sad/svetozara-miletica': ('Милетићева улица (Нови Сад)', 1944, 'Име по Светозару Милетићу улица је први пут добила после Првог светског рата.', [
        P('Kossuth Lajos utca', 1941, 1944, note='За време мађарске окупације.'),
        P('Милетићева', None, 1941, note='Назив дат после Првог светског рата; тачна година није наведена.'),
        P('Лебарски сокак', note='Назив из средине XVIII века, по продавцима хлеба.')]),
    'novi-sad/trg-marije-trandafil': ('Трг Марије Трандафил (Нови Сад)', 2001, None, [
        P('Трг Светозара Марковића', 1944, 2001), P('Житни трг', 1941, 1944, note='За време окупације.'),
        P('Трг кнегиње Зорке', 1927, 1941), P('Житни трг', None, 1927, note='Од формирања трга крајем XVIII века.')]),
    'novi-sad/trg-mladenaca': ('Трг младенаца (Нови Сад)', None, 'Данашње име по матичарском уреду на тргу.', [
        P('Лењинов трг', note='Године нису наведене у извору.'), P('Вилсонов трг', note='Године нису наведене у извору.'),
        P('Јелисаветин трг', note='Године нису наведене у извору.'),
        P('Брашнарски трг (Трг брашнарске ваге)', note='Док је на тргу била житна пијаца.')]),
    'novi-sad/trg-slobode': ('Трг слободе (Нови Сад)', None, 'Данашње име трг је добио после Другог светског рата.', [
        P('Трг ослобођења', note='После Првог светског рата; тачне године нису наведене.'),
        P('Трг Фрање Јосифа (Ferencz József tér)', note='За време Аустроугарске.')]),
    'novi-sad/trifkovicev-trg': ('Трифковићев трг (Нови Сад)', 1944, None, [
        P('Деаков трг', 1941, 1944, note='За време окупације.'), P('Трг Косте Трифковића', None, 1941, note='После Првог светског рата; тачна година није наведена.'),
        P('Деаков трг', 1900, None, note='Назив дат око 1900. године.'), P('Позоришни трг', note='Док је ту било прво новосадско позориште.'),
        P('Улица Доброг пастира', note='Тако означено и на Сауеровом плану из 1889.'), P('Јарчев трг', note='Најстарије име; порекло није познато.')]),
    'novi-sad/njegoseva': ('Улица Његошева (Нови Сад)', 1944, 'Име Његошева први пут је добила после Првог светског рата.', [
        P('Андрашијева', 1941, 1944, note='За време окупације.'), P('Његошева', None, 1941, note='Назив дат после Првог светског рата; тачна година није наведена.'),
        P('Андрашијева', note='По грофу Ђули Андрашију; назив дат 90-их година XIX века.'),
        P('Фазанова', note='По гостионици „Код фазана“.')]),
    'novi-sad/zmaj-jovina': ('Улица Змај Јовина (Нови Сад)', 1949, None, [
        P('Улица маршала Тита', None, 1949), P('Улица краља Петра I', 1944, None, note='Кратко после ослобођења.'),
        P('Mussolini utca (Бенита Мусолинија)', 1941, 1944), P('Улица краља Петра I', 1918, 1941),
        P('Kossuth Lajos utca', None, 1918), P('Fő utca', 1867, None, note='Мађарски назив после Нагодбе 1867.'),
        P('Hauptgasse (Главна улица)', note='Немачки назив у XIX веку.'), P('Магазинска', note='Један од ранијих назива, по трговачким магазинима.'),
        P('Auf den Platz', note='Простор на плану из 1745.')]),
    'novi-sad/matice-srpske': ('Улица Матице српске', 1944, None, [
        P('Иринеја Јаноша', 1941, 1944, note='За време окупације.'), P('Соколска', None, 1941, note='После Првог светског рата.'),
        P('Хански плац', note='Друга половина XIX века, после рушења хана.'), P('Ханска', note='По „Турском хану“.')]),
    'novi-sad/rusinska': ('Rusinska ulica u Novom Sadu', None, 'Названа по Русинима гркокатолицима који су ту живели.', [
        P('Orosz utca / Руска улица / Russische Gasse', note='Тако уписана на Сауеровом плану из 1885.')]),
}


def main():
    names = json.loads((CITY / 'names.json').read_text())
    sources = json.loads((CITY / 'sources.json').read_text())
    for sid, (title, cur_from, cur_note, older) in H.items():
        key = 'wp-' + sid.split('/')[1]
        sources[key] = wp_source(title)
        e = names[sid]
        cur = e['periods'][0]
        cur['from'] = cur_from
        cur['sources'] = list(dict.fromkeys(cur['sources'] + [key]))
        if cur_note:
            cur['note'] = cur_note
        for p in older:
            p['sources'] = [key]
        have = {p['name'] for p in older}
        rest = [p for p in e['periods'][1:] if p['name'] not in have and not any(p['name'].split(' ')[0] in q for q in have)]
        e['periods'] = [cur] + older + rest
        e['batch'] = BATCH
        e['history_status'] = 'partial'
    (CITY / 'names.json').write_text(json.dumps(dict(sorted(names.items())), ensure_ascii=False, indent=1) + '\n')
    (CITY / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(H)} streets updated from Wikipedia articles')


if __name__ == '__main__':
    main()
