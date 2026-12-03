# Pančevo — research progress

Status: **batches 0–6 done** — current-name origin for all 393 streets; former names for 53 streets; local namesakes of the 2019 decision mostly identified. Next: batch 7 (see table).

## Sources found (usable)

| id (planned) | Source | What it gives | License / notes |
|---|---|---|---|
| `osm` | OpenStreetMap `name:etymology:wikidata` | namesake for 145 of 393 streets | ODbL, cite OSM |
| `osm-old` | OpenStreetMap `old_name` | 6 streets with a former name | ODbL |
| `wp-lista` | sr.wikipedia „Списак улица у Панчеву“ (revision 31603342) | namesake text for ~40 streets, **former names with years for 38 streets** | CC BY-SA, cite page + revision |
| `013info-2019` | 013info.rs, 23 Nov 2019, „Znate li gde će biti Ulica plavog čuperka…“ https://013info.rs/pancevo/drustvo/evo-gde-ce-se-nalaziti-nove-ulice-u-pancevu/ | ~95 streets newly named in 2019 → `from: 2019` | news; facts only |
| `021-2019` | 021.rs, 19 Apr 2019, „Pančevo briše Štrosmajerovu, dobija Lalošku ulicu“ | Štrosmajerova → Miloša Crnjanskog | news |
| `tportal-2019` | tportal.hr, 30 May 2019 | Štrosmajerova and Matije Gupca renamed after Crnjanski and Dragutin Ilkić Birta | news |
| `pancevocity-2017` | Pančevo.city, D. Mergel, Sep 2017 | Matije Gupca → Dragutina Ilkića Birte; Trg vojvođanskih brigada; Mučenička | opinion article, facts only |
| `021-margelov` | 021.rs, „Trg dobija naziv po generalu Vasiliju Filipoviču Margelovu“ | namesake of the Margelov square | news |
| `staropancevo` | staropancevo.rs „ArhiVesnik“ https://staropancevo.rs/a | archival first mentions: Kleiner Platz (Trg slobode, 1822), Rosmarin (Mite Topalovića, until 1891), Sieben Schwaben (Karađorđeva, 1818), Herrengasse (Vojvode Bojovića), Schiffgasse (Dr Kasapinovića), Kaiser Strasse (Vojvode Putnika) – all mentioned 1835 | page is long, only first 100k chars read so far → **read the rest (offset 100000)** |

## Sources NOT to use

- **Ulice istorije / Ulice Pančeva** (uliceistorije.rs, ulicepanceva.in.rs, udruženje „Pansej“): their terms forbid automated collection without written consent. Do not scrape or systematically read it. The user may contact them for cooperation.

## Wikidata matches for streets without OSM etymology

Done via `wbsearchentities` (sr) for 175 names. Confident matches (person/place → QID) to be written in batch 1.
Ambiguous or not found (need web research): Божидар Вујић, Бора Радић, Борислав Петров Браца, Борислав Шипош,
Витомир Сударски, Владимир Жестић, Борислав Јанкулов, Васа Богданов (historian 1902–1967 per wp-lista), Жарко Фогараш,
Драгутин Илкић Бирта, Ђура Николајевић, Зоран Душковић, Зоран Петровић (which one?), Иво Курјачки, Игњат Барајевац,
Јоан Флора, Јова Максин, Јовица Безуљевић, Коста Милутиновић, Марија и Лазар Драгичевић, Миливоје Ђорђевић, Мита Ранков,
Мита Петровић, Момчило Параушић, Светозар Шемић, Стојан Ристић Нерон, Феликс Милекер, „Мира Маре“, Плато Милана Младеновића (which Milan Mladenović?),
Стеван Милосављевић (doctor or painter?), Никола Ђурковић (musician 1812–1876?).

## Batches

| # | Scope | Status | Commit |
|---|---|---|---|
| 0 | source discovery | done | |
| 1 | current-name origin for all 393 streets (`batch1.py`); 87 streets get `from: 2019` from the 2019 decision | done | see git log |
| 2 | former names: wp-lista (38), OSM old_name (6), 2017–2019 renamings, staropancevo (`batch2.py`) | done | see git log |
| 3 | local personalities via sr.wikipedia (`batch3.py`): Браца Петров, Милекер, Ђурковић, Милосављевић, Жестић, Максин, Барајевац, Драгичевићи, Јанкулов, Фогараш, Параушић, Флора, Ранков?; Губец→Илкић 1946–2018 | done | see git log |
| 4 | 2019 namesakes via Espreso list of „Pančevci“ (19 Nov 2019) + obituaries (`batch4.py`): Витомир Сударски identified (potvrđeno), Зоран Петровић = painter from Sakule (probable); Јанкулов, Параушић, Флора upgraded to potvrđeno. Still no biography: Божидар Вујић, Стојан Ристић Нерон, Зоран Душковић, Миливоје Ђорђевић, Коста Милутиновић, Мита Петровић (all Pančevo locals per Espreso); also Бора Радић, Борислав Шипош, Ђура Николајевић, Иво Курјачки, Јовица Безуљевић, Светозар Шемић, „Мира Маре“, Крањчевићева | done (partially) | see git log |
| 6 | official 2019 decision, Sl. list grada Pančeva 34/2019 (https://www.pancevo.rs/?wpfb_dl=3597, adopted 25 Nov 2019): official source added to 87 streets; Штросмајерова→Милоша Црњанског confirmed; Бановић Страхиње, Добрих суседа, Зеленог рузмарина, Секеља из Буковине are new streets in the decision (OSM old_name probably unofficial). The decision has NO explanations of the names (`batch6.py`) | done | see git log |
| 7 | next ideas: Karađorđeva vs Cara Lazara conflict (web search 29 Nov 2026: nothing found — needs Rankov 1982 or the 1941 German street list); Pančevac archive / Narodni muzej publications for the remaining locals | todo | |
| 8 | short explanations of 62 former names (translations of German/Hungarian names, descriptive and temporary names, likely namesakes), `batch8.py`; person queries `СТАРИ: …` added to queries.tsv for linking (Mercy, Korvin, Gisela, Coronini, Petőfi…) | done | see git log |
| 9 | 12 former names linked to namesakes (Мерси, Матија Корвин, Гизела, Коронини, Петефи, Кумановска битка, Св. Флоријан), `batch8.py link` | done | see git log |
| 10 | still unexplained former names: Громонова, Симе Чабраје, Мите Богојевског, Georg Daxner Gasse, Anton Hauber Gasse, Almasi utca | todo | |
| 11 | 6 local namesakes still unknown (Бора Радић, Борислав Шипош, Ђура Николајевић, Иво Курјачки, Јовица Безуљевић, Светозар Шемић): web search 2 Dec 2026 found nothing usable (only a school „Бора Радић“ in Баваниште, not enough to identify him); needs Pančevac archive, city assembly decisions or Narodni muzej Pančevo | todo | |
| 5 | rest of staropancevo.rs (offset 100000): Код пет шева→Максима Горког, Паунова→Моше Пијаде, Frucht Gasse→6. октобра, Црквена→Браће Јовановића, Старчевачка→Жарка Зрењанина, Велика пијаца/Главни трг→Трг краља Петра I, Новосељански пут→Ослобођења, Parade/Coronini Platz→Трг слободе (`batch5.py`) | done | see git log |

## Notes for next batches

- Batch 2: wp-lista gives the same old names (Király utca, Floriani Gasse) for both Karađorđeva and Cara Lazara → marked unconfirmed, needs another source.
- staropancevo.rs: fully read (batch 2 + batch 5).

- Batch 1 notes: 2019 list names not found in OSM: „Banatskih vetrenjača“, „Đorđa Vlajića“ (maybe outside the boundary or not yet mapped).
- Kranjčevićeva: poet Silvije Strahimir Kranjčević or Pančevo violinist Dragomir Krančević? (2019 list, Pančevo-themed batch → probably the violinist; needs a source).

1. **Batch 1** – write current-name origin for all 393 streets (OSM + Wikidata matches + descriptive names), status `nepotvrdjeno` where only inferred.
2. **Batch 2** – former names from `wp-lista` (38 streets) + OSM old_name + 2019 decisions + staropancevo.
3. **Batch 3+** – local personalities without Wikidata (list above), 20 per batch.
4. Later – read remaining part of staropancevo, look for digitized „Gassen und Straßennamen der Stadt Pantschowa“ (1941) and Rankov „Ulice i trgovi Pančeva“ (1982) in public libraries/archives.
