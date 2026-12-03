# Нови Сад — research progress

Status: **batch 4 done.** Next: batch 4b / 3b. Streets fetched: 914 (OSM relation 9273976, naselje Novi Sad, admin_level 9); 737 already have an OSM etymology tag; 36 have OSM old_name (mostly temporary names „Сајлово N“, „Нова N“).

## Sources found

| id | Source | What it gives | License / notes |
|---|---|---|---|
| `osm` | OpenStreetMap name:etymology:wikidata | namesake for 737 of 914 streets | ODbL |
| (todo) | Јован Миросављевић, „Бревијар улица Новог Сада 1745–2001“ (2002) | THE reference book for current and former names | book, not online — facts only if quoted elsewhere |
| (todo) | Годишњак Филозофског факултета, „Мађарски називи улица у Новом Саду“ (godisnjak.ff.uns.ac.rs, article 2335) | former Hungarian names with today's equivalents | open-access paper, cite |
| (todo) | Гласник Етнографског института САНУ 2020, Т. Јаковљевић Шевић, „Ког је рода град? Одоними…“ | streets named after women in Novi Sad | open-access paper |
| (todo) | „Нови Сад некад и сад“ (Студио Бечкерек), excerpt PDF on knjizare-vulkan.rs | history of central streets (Змај Јовина: Краља Петра I → Маршала Тита → 1949 today) | book excerpt, facts only |
| (todo) | 021.rs news about the city's street-naming commission | recent namings (e.g. 2023 Adice: Милунка Савић, Веља Рибар, Мира Ступица …) | news |

## Sources NOT to use

## Batches

| # | Scope | Status | Commit |
|---|---|---|---|
| 1 | current-name origin for all 914 streets (`batch1.py`): 737 from OSM etymology (confirmed), 29 Wikidata matches, 47 descriptive/temporary, 101 people still unknown (`unknown_people.txt`) | done | see git log |
| 2 | former Hungarian/German names from Е. Андрић 2022 (Годишњак ФФ XLVII-2, DOI 10.19090/gff.2022.2.253-276), `andric2022.tsv` + `batch2.py`: ~260 former names on ~190 streets, all unconfirmed (no years; extraction via summarising tool — check against the PDF); 6 streets not found in OSM (`andric2022_unmatched.txt`) | done | see git log |
| 3 | dated histories from 11 sr.wikipedia articles (`wikipedia/`, `batch3.py`): Булевар ослобођења, Дунавска, Светозара Милетића, Трг Марије Трандафил, Трг младенаца, Трг слободе, Трифковићев трг, Његошева, Змај Јовина, Матице српске, Русинска | done | see git log |
| 3b | more Serbian/Yugoslav-era names (1918–1941, 1944–1990s) — sources: Mirosavljević „Бревијар“ (offline), „Нови Сад некад и сад“, 021.rs news; women: Јаковљевић Шевић 2020 | todo | |
| 4 | 101 unknown people: sr.wikipedia full-text search (`wikipedia_queries.tsv` → `wikipedia_search.json`, `batch4.py`); 11 identified by exact article match (only Вера Павловић confirmed by the article; others `nepotvrdjeno`), local person files `data/people/L-*.json` | done | see git log |
| 4b | remaining 90 unknown people (no exact Wikipedia article): local news (021.rs, novisad.rs city assembly decisions), Службени лист Града Новог Сада | todo | |
| 5 | explanations for 191 former names (translations of Hungarian/German names, places, inns), `batch5.py`; 80 namesake queries `СТАРИ: …` added to queries.tsv | done | see git log |
| 6 | former names linked to 76 namesakes (`batch5.py --link`); left out: Báthory utca (which Báthory?), Szinnyei Merse utca, Szenteleki Kornél utca (no Wikidata match) + unexplained local names (Alekszai, Bogdán, Dr. Wilt Vilmos, Flat Endre, Fáth Ferenc, Müller Gyula, Parchetich Félix, Peics, Pümer Sándor, Riviczai, Tóth Bagi István, Иринеја Јаноша) | done | see git log |
| 3+ | local personalities and remaining streets, ~20–40 per batch | todo | |

## Open questions
