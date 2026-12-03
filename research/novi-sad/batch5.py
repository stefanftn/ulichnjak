#!/usr/bin/env python3
"""Batch 5 for Novi Sad: short explanations of former names (mostly Hungarian names from 1867-1918 / 1941-1944).

- MEANING: descriptive and place names get a translation of the name (a fact about the word itself).
- PERSON: names after people/events are searched on Wikidata (queries.tsv, keys 'СТАРИ: <old name>')
  and linked in batch 6 after checking the candidates by hand.
Names after people we could not identify are left as they are.

Run from the repo root: python3 research/novi-sad/batch5.py [--queries]
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
F = ROOT / 'data/cities/novi-sad/names.json'
BATCH = 5

U = 'Мађарски: '
MEANING = {
    'Akácfa utca': U + 'Багремова улица.', 'Alföldi utca': U + 'Улица Алфелда (Велике мађарске равнице).',
    'Alkotmány utca': U + 'Улица Устава.', 'Anna utca': U + 'Анина улица.', 'Aradi utca': U + 'Арадска улица, по граду Араду.',
    'Aranydomb utca': U + 'Улица Златног брега.', 'Auf den Platz': 'Немачки: На тргу.', 'Avar utca': U + 'Аварска улица.',
    'Badacsony utca': U + 'Улица Бадачоња, винског брда код Балатона.', 'Balaton utca': U + 'Балатонска улица.',
    'Bodza utca': U + 'Улица зове (биљке).', 'Bolgár utca': U + 'Бугарска улица.', 'Borz utca': U + 'Јазавчева улица.',
    'Bécsi utca': U + 'Бечка улица.', 'Béka utca': U + 'Жабља улица.', 'Cegléd utca': U + 'Улица по граду Цегледу.',
    'Cethal utca': U + 'Улица кита.', 'Csalán utca': U + 'Улица коприве.', 'Cseresznye utca': U + 'Улица трешње.',
    'Csikós utca': U + 'Улица коњушара (чикоша).', 'Csillag utca': U + 'Звездана улица.', 'Csuka utca': U + 'Улица штуке.',
    'Dobos utca': U + 'Добошарска улица.', 'Duna part utca': U + 'Улица Дунавске обале.', 'Délibáb utca': U + 'Улица фатаморгане.',
    'Délvidék utca': U + 'Улица Делвидека (мађарски назив за Јужне крајеве, Војводину).', 'Egér utca': U + 'Мишја улица.',
    'Eper utca': U + 'Улица дуда (јагоде).', 'Erdélyi utca': U + 'Ердељска (трансилванијска) улица.',
    'Fa piac / Fa tér': U + 'Пијаца дрва / Трг дрва.', 'Farkas utca': U + 'Вучја улица.', 'Fecske utca': U + 'Улица ластавице.',
    'Fehérhajó utca': U + 'Улица Белог брода, по гостионици.', 'Fehérvári utca': U + 'Улица по граду Секешфехервару.',
    'Fekete kakas utca': U + 'Улица Црног петла, по гостионици.', 'Felvidéki utca': U + 'Улица Фелвидека (Горње Угарске, данашње Словачке).',
    'Fő utca': U + 'Главна улица.', 'Fűtőház utca': U + 'Улица ложионице (железничке).', 'Fűzfa utca': U + 'Улица врбе.',
    'Gabona utca': U + 'Житна улица.', 'Galamb utca': U + 'Голубља улица.', 'Gulyás utca': U + 'Улица говедара.',
    'Gyár utca': U + 'Фабричка улица.', 'Győri utca': U + 'Улица по граду Ђеру.', 'Gólya utca': U + 'Улица рода.',
    'Görög iskola utca': U + 'Улица грчке школе.', 'Gőzmalom utca': U + 'Улица парног млина.', 'Hadnagy utca': U + 'Поручничка улица.',
    'Hal piac / Hal tér': U + 'Рибља пијаца / Рибљи трг.', 'Halász utca': U + 'Рибарска улица.', 'Hold utca': U + 'Месечева улица.',
    'Holló utca': U + 'Улица гаврана.', 'Honvéd köz': U + 'Хонведски пролаз (хонведи су били мађарска војска).',
    'Honvéd utca': U + 'Хонведска улица (хонведи су били мађарска војска).', 'Hortobágyi utca': U + 'Улица Хортобађа, пустаре у Мађарској.',
    'Huszár utca': U + 'Хусарска улица.', 'Hámor utca': U + 'Улица ковачнице (хамора).', 'Három hegedű utca': U + 'Улица Три виолине, по гостионици.',
    'Három kalapács utca': U + 'Улица Три чекића, по гостионици или радионици.', 'Hársfa utca': U + 'Улица липе.',
    'Hét vezér utca': U + 'Улица седам вођа (седам мађарских племенских поглавица из IX века).', 'Híd utca': U + 'Мостовска улица.',
    'Hősök tere': U + 'Трг хероја.', 'Iskola utca': U + 'Школска улица.', 'Juhász utca': U + 'Овчарска улица.', 'János tér': U + 'Јованов трг.',
    'József utca': U + 'Јосифова улица.', 'Kacsa utca': U + 'Пачја улица.', 'Kakas utca': U + 'Улица петла.',
    'Kamenicai utca': U + 'Каменичка улица, ка Сремској Каменици.', 'Kanál utca': U + 'Улица кашике (или канала).',
    'Kassai utca': U + 'Улица по граду Кошицама (мађ. Kassa).', 'Kecske utca': U + 'Козја улица.', 'Kecskeméti utca': U + 'Улица по граду Кечкемету.',
    'Kenyér utca': U + 'Улица хлеба.', 'Kert utca': U + 'Баштенска улица.', 'Kertész utca': U + 'Баштованска улица.',
    'Királyhágó utca': U + 'Улица Краљевог превоја (у Ердељу).', 'Kis zsidó utca': U + 'Мала јеврејска улица.', 'Kocsis utca': U + 'Кочијашка улица.',
    'Kárpát utca': U + 'Карпатска улица.', 'Kézsmarki utca': U + 'Улица по граду Кежмароку (Словачка).', 'Kígyó utca': U + 'Змијска улица.',
    'Kórház utca': U + 'Болничка улица.', 'Könyök utca': U + 'Улица лакта (кривудава улица).', 'Körös utca': U + 'Улица по реци Кереш.',
    'Lajta utca': U + 'Улица по реци Лајти.', 'Laktanya utca': U + 'Касарнска улица.', 'Legelő utca': U + 'Улица пашњака.',
    'Levente utca': U + 'Улица „Левенте“ (мађарска предвојничка омладинска организација).', 'Liliom utca': U + 'Улица љиљана.',
    'Lisztmérő tér': U + 'Трг брашнарске ваге.', 'Lövész utca': U + 'Стрељачка улица.', 'Magyar utca': U + 'Мађарска улица.',
    'Meggy utca': U + 'Улица вишње.', 'Mester utca': U + 'Мајсторска улица.', 'Miskolci utca': U + 'Улица по граду Мишколцу.',
    'Mohácsi utca': U + 'Улица по граду Мохачу (и Мохачкој бици).', 'Munkás utca': U + 'Радничка улица.', 'Muskátli utca': U + 'Улица мушкатле.',
    'Mária utca': U + 'Маријина улица.', 'Mészárszék utca': U + 'Улица кланице (месаре).', 'Méz utca': U + 'Медна улица.',
    'Mézeskalácsos utca': U + 'Медичарска улица.', 'Nyitra utca': U + 'Улица по граду Њитри (Словачка).', 'Nyúl utca': U + 'Зечја улица.',
    'Nádor utca': U + 'Палатинова улица (палатин је био намесник угарског краља).', 'Négy krajcár utca': U + 'Улица Четири крајцаре, по гостионици.',
    'Oláh utca': U + 'Влашка улица.', 'Orgona utca': U + 'Улица јоргована.', 'Orosz utca': U + 'Руска (русинска) улица.',
    'Oroszlán utca': U + 'Лавља улица, по гостионици „Код лава“.', 'Országzászló tér': U + 'Трг државне заставе.', 'Pacsirta utca': U + 'Улица шеве.',
    'Paradicsomi utca': U + 'Рајска улица.', 'Pesti utca': U + 'Пештанска улица.', 'Posta utca': U + 'Поштанска улица.',
    'Pozsonyi utca': U + 'Улица по граду Пожуну (Братислави).', 'Pásztor utca': U + 'Пастирска улица.', 'Páva utca': U + 'Паунова улица.',
    'Püspök utca': U + 'Епископска улица.', 'Retek utca': U + 'Улица ротквице.', 'Rigó utca': U + 'Улица коса (птице).', 'Rozmaring utca': U + 'Улица рузмарина.',
    'Rutén utca': U + 'Русинска улица.', 'Régi árok utca': U + 'Улица старог јарка.', 'Rét utca': U + 'Улица ливаде.', 'Rézműves utca': U + 'Казанџијска улица.',
    'Róka utca': U + 'Лисичја улица.', 'Rózsa utca': U + 'Улица руже.', 'Sas utca': U + 'Орлова улица.', 'Soproni utca': U + 'Улица по граду Шопрону.',
    'Strand utca': U + 'Улица штранда (плаже).', 'Szabadkai utca': U + 'Суботичка улица.', 'Szalonka utca': U + 'Улица шљуке.', 'Szarvas utca': U + 'Јеленска улица.',
    'Szederfa utca': U + 'Улица дуда.', 'Szegfű utca': U + 'Улица каранфила.', 'Szerb utca': U + 'Српска улица.', 'Székely utca': U + 'Секељска улица (по Секељима из Ердеља).',
    'Szűcs utca': U + 'Ћурчијска улица.', 'Sánc utca': U + 'Шанчевска улица.', 'Sólyom utca': U + 'Улица сокола.', 'Tatár utca': U + 'Татарска улица.',
    'Tavasz utca': U + 'Пролећна улица.', 'Telecski utca': U + 'Улица Телечке (пешчаре у Бачкој).', 'Temesi utca': U + 'Тамишка улица.',
    'Temető utca': U + 'Гробљанска улица.', 'Templom utca': U + 'Црквена улица.', 'Tengeri nyúl utca': U + 'Улица заморчета.',
    'Topolyai utca': U + 'Улица по Бачкој Тополи.', 'Torony utca': U + 'Улица торња.', 'Tulipán utca': U + 'Улица лале.',
    'Turul utca': U + 'Улица турула (митске птице, симбола Мађара).', 'Tátra utca': U + 'Улица Татре (планине).', 'Tégla utca': U + 'Улица цигле.',
    'Tó utca': U + 'Улица језера.', 'Török utca': U + 'Турска улица.', 'Uzsoki utca': U + 'Улица Ужочког превоја (бојиште у Првом светском рату).',
    'Vasút utca': U + 'Железничка улица.', 'Velencei utca': U + 'Венецијанска улица.', 'Vereckei utca': U + 'Улица Верецког превоја (кроз који су Мађари ушли у Панонију).',
    'Vitéz utca': U + 'Витешка улица.', 'Vám utca': U + 'Царинска улица.', 'Vörös szív utca': U + 'Улица Црвеног срца, по гостионици.',
    'Vöröskapu utca': U + 'Улица Црвене капије.', 'Vöröskereszt utca': U + 'Улица Црвеног крста.', 'Zentai utca': U + 'Сенћанска улица.',
    'Zsidó utca': U + 'Јеврејска улица.', 'Zászlós utca': U + 'Заставничка улица.', 'Zöld vadász utca': U + 'Улица Зеленог ловца, по гостионици.',
    'Ágyú utca': U + 'Топовска улица.', 'Örmény utca': U + 'Јерменска улица.', 'Úri utca': U + 'Господска улица.',
    'Житни трг': 'По житној пијаци на тргу.', 'Магазинска': 'По трговачким магацинима.', 'Петроварадинска улица': 'Водила је ка мосту и Петроварадину.',
    'Хански плац': 'Простор где је био хан (свратиште).', 'Ханска': 'По „Турском хану“, свратишту.', 'Фазанова': 'По гостионици „Код фазана“.',
    'Лебарски сокак': 'По продавцима хлеба (лебарима).', 'Позоришни трг': 'По првом новосадском позоришту.', 'Соколска': 'По соколском покрету (гимнастичко друштво Соко).',
    'Улица Доброг пастира': 'По гостионици или кући „Код доброг пастира“.', 'Трг ослобођења': 'У част ослобођења 1918.',
    'Булевар 23. октобра': 'По 23. октобру 1944, дану ослобођења Новог Сада.',
}

# old name -> (search text, language) for Wikidata
PERSON = {
    'Arany János utca': ('Arany János', 'hu'), 'Bajza József utca': ('Bajza József', 'hu'), 'Balassy Bálint utca': ('Balassi Bálint', 'hu'),
    'Batthyányi utca': ('Batthyány Lajos', 'hu'), 'Beethoven utca': ('Ludwig van Beethoven', 'en'), 'Benczúr utca': ('Benczúr Gyula', 'hu'),
    'Berzsenyi Dániel utca': ('Berzsenyi Dániel', 'hu'), 'Bethlen utca': ('Bethlen Gábor', 'hu'), 'Bocskay utca': ('Bocskai István', 'hu'),
    'Boldog Margit utca': ('Margaret of Hungary', 'en'), 'Bólyai Farkas utca': ('Bolyai Farkas', 'hu'), 'Báthory utca': ('Báthory István', 'hu'),
    'Csarnojevics utca': ('Арсеније III Чарнојевић', 'sr'), 'Doszitej Obrádovics utca': ('Доситеј Обрадовић', 'sr'), 'Erkel Ferenc utca': ('Erkel Ferenc', 'hu'),
    'Eötvös tér': ('Eötvös József', 'hu'), 'Fadrusz János utca': ('Fadrusz János', 'hu'), 'Ferenc József utca': ('Franz Joseph I of Austria', 'en'),
    'Ferencz József út': ('Franz Joseph I of Austria', 'en'), 'Трг Фрање Јосифа (Ferencz József tér)': ('Franz Joseph I of Austria', 'en'),
    'Goethe utca': ('Johann Wolfgang von Goethe', 'en'), 'Gróf Teleki Pál utca': ('Teleki Pál', 'hu'), 'Gróf Tisza István utca': ('Tisza István', 'hu'),
    'Gárdonyi Géza utca': ('Gárdonyi Géza', 'hu'), 'Géza fejedelem utca': ('Géza, Grand Prince of the Hungarians', 'en'), 'Göring utca': ('Hermann Göring', 'en'),
    'Hadzits-Szvetics utca': ('Јован Хаџић', 'sr'), 'Hitler Adolf utca': ('Adolf Hitler', 'en'), 'Horthy Miklós sugárút': ('Horthy Miklós', 'hu'),
    'Irinyi János utca': ('Irinyi János', 'hu'), 'Jenő főherceg utca': ('Archduke Eugen of Austria', 'en'), 'Jókai Mór utca': ('Jókai Mór', 'hu'),
    'József főherceg utca': ('Archduke Joseph August of Austria', 'en'), 'Katona József utca': ('Katona József', 'hu'), 'Kazinczy utca': ('Kazinczy Ferenc', 'hu'),
    'Kisfaludy utca': ('Kisfaludy Károly', 'hu'), 'Kossuth Lajos utca': ('Kossuth Lajos', 'hu'), 'Kosztolányi Dezső utca': ('Kosztolányi Dezső', 'hu'),
    'Kölcsey utca': ('Kölcsey Ferenc', 'hu'), 'Könyves Kálmán utca': ('Coloman, King of Hungary', 'en'), 'Liszt Ferenc utca': ('Liszt Ferenc', 'hu'),
    'Madách Imre utca': ('Madách Imre', 'hu'), 'Mikes Kelemen utca': ('Mikes Kelemen', 'hu'), 'Mikszáth Kálmán utca': ('Mikszáth Kálmán', 'hu'),
    'Munkácsy Mihály utca': ('Munkácsy Mihály', 'hu'), 'Mussolini utca (Бенита Мусолинија)': ('Benito Mussolini', 'en'), 'Móra Ferenc utca': ('Móra Ferenc', 'hu'),
    'Nagy Lajos utca': ('Louis I of Hungary', 'en'), 'Petőfi utca': ('Шандор Петефи', 'sr'), 'Radicsevics utca': ('Бранко Радичевић', 'sr'),
    'Rákóczy köz': ('II. Rákóczi Ferenc', 'hu'), 'Rákóczy utca': ('II. Rákóczi Ferenc', 'hu'), 'Schiller utca': ('Friedrich Schiller', 'en'),
    'Szigligeti Ede utca': ('Szigligeti Ede', 'hu'), 'Szinnyei Merse utca': ('Szinnyei Merse Pál', 'hu'), 'Szécsényi utca': ('Széchenyi István', 'hu'),
    'Tisza Kálmán utca': ('Tisza Kálmán', 'hu'), 'Vitkovics utca': ('Vitkovics Mihály', 'hu'), 'Vörösmarty Mihály utca': ('Vörösmarty Mihály', 'hu'),
    'Vukovics utca': ('Vukovics Sebő', 'hu'), 'Zmaj Jovánovics utca': ('Јован Јовановић Змај', 'sr'), 'Zsigmond király utca': ('Sigismund, Holy Roman Emperor', 'en'),
    'Zápolyai utca': ('John Zápolya', 'en'), 'Szenteleki Kornél utca': ('Szenteleki Kornél', 'hu'),
    'Улица маршала Тита': ('Јосип Броз Тито', 'sr'), 'Улица краља Петра I': ('Петар I Карађорђевић', 'sr'), 'Трг кнегиње Зорке': ('Зорка Карађорђевић', 'sr'),
    'Трг Светозара Марковића': ('Светозар Марковић', 'sr'), 'Милетићева': ('Светозар Милетић', 'sr'), 'Трг Косте Трифковића': ('Коста Трифковић', 'sr'),
    'Андрашијева': ('Gyula Andrássy', 'en'), 'Деаков трг': ('Deák Ferenc', 'hu'), 'Вилсонов трг': ('Woodrow Wilson', 'en'), 'Лењинов трг': ('Владимир Лењин', 'sr'),
    'Јелисаветин трг': ('Empress Elisabeth of Austria', 'en'), 'Његошева': ('Петар II Петровић Његош', 'sr'),
}


def main():
    d = json.loads(F.read_text())
    n = 0
    for e in d.values():
        for p in e['periods'][1:]:
            m = MEANING.get(p['name'])
            if not m or p.get('named_after') or m in (p.get('note') or ''):
                continue
            p['note'] = (m + ' ' + (p.get('note') or '')).strip()
            e['batch'] = BATCH
            n += 1
    F.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print(f'{n} former names explained')


def queries():
    path = ROOT / 'research/novi-sad/queries.tsv'
    have = path.read_text()
    with path.open('a') as f:
        for name, (q, lang) in PERSON.items():
            key = f'СТАРИ: {name}'
            if key not in have:
                f.write(f'{key}\t{q}\t{lang}\n')


if __name__ == '__main__':
    if '--queries' in sys.argv:
        queries()
    elif '--link' not in sys.argv:
        main()


# Batch 6: link former names to namesakes. Picks checked by hand in wikidata_search.json; ambiguous ones left out
# (Báthory utca - which Báthory is unknown; Szinnyei Merse, Szenteleki Kornél - no Wikidata match).
SKIP = {'Báthory utca'}
CHOICE = {'Милетићева': 'Q1255113', 'Андрашијева': 'Q313557'}


def link():
    import json as _j
    found = _j.loads((ROOT / 'research/novi-sad/wikidata_search.json').read_text())
    pick = {}
    for name in PERSON:
        if name in SKIP:
            continue
        res = found.get(f'СТАРИ: {name}', {}).get('results', [])
        q = CHOICE.get(name) or (res[0]['id'] if res else None)
        if q:
            pick[name] = q
    d = json.loads(F.read_text())
    n = 0
    for e in d.values():
        for p in e['periods'][1:]:
            q = pick.get(p['name'])
            if q and q not in p['named_after']:
                p['named_after'].append(q)
                e['batch'] = 6
                n += 1
    F.write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print(f'{n} former names linked ({len(pick)} namesakes)')


if __name__ == '__main__' and '--link' in sys.argv:
    link()
