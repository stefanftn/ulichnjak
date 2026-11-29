# Нови Сад — research progress

Status: **batch 1 done.** Next: batch 2. Streets fetched: 914 (OSM relation 9273976, naselje Novi Sad, admin_level 9); 737 already have an OSM etymology tag; 36 have OSM old_name (mostly temporary names „Сајлово N“, „Нова N“).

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
| 2 | former Hungarian/German names from Е. Андрић 2022 (Годишњак ФФ XLVII-2, DOI 10.19090/gff.2022.2.253-276) — extraction saved in `andric2022.tsv` | todo | |
| 3+ | local personalities and remaining streets, ~20–40 per batch | todo | |

## Open questions
