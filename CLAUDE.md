# Uličnjak — vodič za rad na projektu

Ovaj fajl je namenjen svakom Claude chatu (ili čoveku) koji nastavlja rad na projektu.
**Pročitaj ga ceo pre bilo kakve izmene.** Ako promeniš strukturu, šemu ili postupak, ažuriraj i ovaj fajl u istom commitu.

## Obavezna pravila

### Commitovi
- Autor commita je Claude (`git config user.name "Claude"`, `user.email "noreply@anthropic.com"`).
- **Svaki commit mora imati Stefana kao koautora** — poslednji red poruke:
  ```
  Co-Authored-By: Stefan <stefanilic3001@gmail.com>
  ```
- **Bez linka ka sesiji** (`Claude-Session: ...`) i bez drugih trailera.
- Commit poruke su **na engleskom**, u obliku `type: summary` (`feat`, `fix`, `data`, `docs`, `test`, `ci`, `refactor`).
  Za istraživanje: `data(<grad>): batch N – <opis>`.

### Jezik
- **Kod, komentari u kodu, poruke skripti, commit poruke: engleski.**
- Podaci (`names.json`, `people/`) i UI stringovi u kodu: srpski, **čuvaju se na ćirilici**.
- **Aplikacija prikazuje sve samo na latinici** (automatsko preslovljavanje, `t()` u `app.js`). Nema prekidača pisma.
- Ovaj fajl i `research/*/PROGRESS.md`: srpski (uputstva za rad).

### Grane
- **`main` je samo stabilna verzija** i jedina ide na pravi sajt. Na `main` se ne commituje direktno.
- Svaki grad, funkcionalnost ili batch istraživanja radi se na posebnoj grani:
  `city/<id>` (novi grad i njegovo istraživanje), `feature/<ime>` (nova funkcionalnost), `fix/<ime>`.
- **Stefan ručno merguje** granu u `main` kada vidi da sve radi. Claude ne merguje u `main` i ne pravi PR osim ako to traži.
- Pre nego što kažeš da je grana spremna: CI mora biti zelen i preview mora da radi (vidi „Provera“).

## O projektu

Web aplikacija (PWA, radi i na telefonu) sa mapom grada. Klikom na ulicu korisnik vidi:
- po kome ili čemu se ulica danas zove,
- kako se ranije zvala (sa periodima od–do),
- ko su bile osobe po kojima je nosila ranija imena.

- Sajt: https://stefanftn.github.io/ulichnjak/ (grana `main`)
- Preview grana: https://stefanftn.github.io/ulichnjak/preview/ (spisak), npr. `/preview/city-zrenjanin/`
- Mapa: MapLibre GL JS + OpenStreetMap; podloga OpenFreeMap (positron)
- Nema servera: sve je u statičkim fajlovima u `data/`
- Pismo: podaci se čuvaju na **ćirilici** (preslovljavanje ćirilica → latinica je jednoznačno, obrnuto nije), a aplikacija sve prikazuje **na latinici** (`app/js/translit.js`). Prekidača nema; test proverava da nijedno ćirilično slovo ne stigne do ekrana.
- Više gradova: izbor grada u gornjoj traci (prikazuje se kad ima više od jednog grada). URL: `#city=<id>&street=<street_id>`.

## Faze (svaka sledeća tek kada prethodna radi)

| # | Funkcionalnost | Status |
|---|----------------|--------|
| 1 | Mapa grada + klik na ulicu → kartica sa poreklom i istorijom naziva | tehnička osnova gotova, istraživanje Pančeva u toku |
| 2 | Kartica osobe (biografija, slika, sve ulice po toj osobi u svim gradovima) | — |
| 3 | Vremenski klizač (mapa prikazuje nazive važeće u izabranoj godini) | — |
| 4 | Filteri po kategorijama + statistika (npr. žene/muškarci) | grana `feature/stats`: posebna stranica „Ulice u brojkama“ (dugme sa grafikonom u traci, `#view=stats`) sa dva taba: „Statistike“ (pretraga, blokovi; ispod svakog bloka sklopljen „Filter za mapu“) i „Kviz“ (`&tab=kviz`; prvo pogađaš, pa vidiš tačan odgovor), filteri koji se prikazuju na mapi (`#filter=<id>`, ostale ulice sive, čip sa brojem i ×) |
| 5 | Tematske šetnje (ruta na mapi + tekst) | — |
| 6 | „Oko mene“ (GPS: u kojoj si ulici i zašto se tako zove) | gotovo (u `main`): dugme „Oko mene“, plava tačka, najbliža ulica do 60 m otvara karticu sa oznakom „Ovde si sada“, praćenje dok hodaš (provera na ~15 m), sam prelazi u drugi grad (bbox iz build-ovanog `cities.json`) |

## Gradovi

| Grad | Grana | Ulica | Istraženo | Napredak |
|------|-------|-------|-----------|----------|
| Novi Sad (samo gradsko naselje, pmtiles) | `city/novi-sad` | 914 | 914 (poreklo današnjeg naziva), ~190 sa starim (mađarskim/nemačkim) nazivima | `research/novi-sad/PROGRESS.md` |
| Pančevo (samo gradsko naselje) | `main` / `city/pancevo` | 393 | 393 (poreklo današnjeg naziva), 53 sa starim nazivima | `research/pancevo/PROGRESS.md` |

## Struktura repoa

```
index.html, manifest.webmanifest, sw.js   aplikacija (PWA)
app/js/app.js, app/js/translit.js         logika aplikacije
app/css/app.css                           izgled
app/vendor/                               MapLibre GL, pmtiles (vendorovano, bez CDN-a)
scripts/fetch-city.mjs                    OSM + Wikidata → data/ (pokreće GitHub Actions)
scripts/build.mjs                         sastavlja sajt u _site/ + izvedeni fajlovi
scripts/validate.mjs                      provera podataka
scripts/add-city.mjs                      novi grad (kostur fajlova)
scripts/wikidata-search.mjs               pretraga Wikidata za research/<grad>/queries.tsv (radi u Actions)
scripts/wikipedia-category.mjs            preuzima tekstove članaka iz kategorije sr.wikipedia (research/<grad>/wikipedia_category.txt → research/<grad>/wikipedia/)
scripts/wikipedia-search.mjs              pretraga celog teksta sr.wikipedia (research/<grad>/wikipedia_queries.tsv → wikipedia_search.json)
scripts/wikipedia-extracts.mjs            uvodni pasus sa sr.wikipedia za svaku osobu/pojam (→ data/extracts/, poziva ga fetch-city)
tests/smoke.mjs                           test u pravom browseru (Playwright)
research/<grad>/PROGRESS.md               dokle se stiglo sa istraživanjem
.github/workflows/                        ci.yml, deploy.yml, fetch-city.yml
```

## Struktura podataka

```
data/
  cities.json                 spisak gradova [{id, name}]
  people/<id>.json            osobe i pojmovi, ZAJEDNIČKI za sve gradove
  categories.json             zatvoren spisak kategorija (ne izmišljaj nove bez potrebe)
  wikidata_cache.json         GENERISANO — Wikidata podaci za sve pomenute Q-ID-jeve
  wikidata_labels.json        GENERISANO — nazivi zanimanja, nagrada, mesta rođenja, država (za statistiku)
  extracts/<id>.json          GENERISANO — uvodni pasus članka sa sr.wikipedia (CC BY-SA, prikazuje se uz navod izvora)
  cities/<grad>/
    city.json                 podešavanja grada
    streets.geojson           GENERISANO iz OSM-a — ne menjaj ručno
    boundary.geojson          GENERISANO — granica grada
    streets_list.tsv          GENERISANO — čitljiv spisak ulica za istraživanje
    street_overrides.json     ručne ispravke grupisanja OSM segmenata u ulice
    names.json                ISTRAŽIVANJE — istorija naziva svake ulice
    sources.json              izvori korišćeni za ovaj grad
```

Pri build-u (ne commituje se) nastaju i `streets_index.json` (nazivi + bbox za pretragu i zum) i, za `pmtiles` gradove, `streets.pmtiles`.

**Osnovno pravilo:** generisani fajlovi i istraživanje (`names.json`, `people/`, `sources.json`) su odvojeni.
Ponovno povlačenje OSM-a nikada ne sme da pregazi istraživanje.

### Format geometrije: zavisi od grada

`city.json` → `geometry_format`: `"geojson"` ili `"pmtiles"`. Aplikacija podržava oba.
- `geojson`: manji gradovi (otprilike do ~3000 ulica / ~10 MB). Aplikacija učitava ceo fajl.
- `pmtiles`: veliki gradovi (Beograd, Novi Sad). `streets.geojson` se i dalje commituje (izvor),
  a build ga pretvara u vektorske pločice pomoću `tippecanoe`. Istraživanje je isto.
- CI testira **svaki grad u oba formata** (`FORCE_PMTILES`), pa promena formata ne sme ništa da pokvari.

### `city.json`
```json
{ "id": "pancevo", "name": "Панчево", "osm_relation_id": 9797238, "center": [20.64, 44.87], "zoom": 13.5,
  "geometry_format": "geojson", "scope_note": "Само градско подручје, без околних насеља" }
```
Ako `osm_relation_id` je `null`, fetch skripta sama traži granicu po imenu (najviši `admin_level` = samo naselje) i upisuje je.

### `streets.geojson` (generisano)
Svaki feature je jedna **logička ulica** (više OSM segmenata spojenih u MultiLineString).
Svojstva: `street_id`, `osm_name`, `osm_name_latn`, `osm_way_ids`, `highway`, `osm_etymology_wikidata`, `osm_etymology`, `osm_old_names`.
`street_id` = `<grad>/<slug današnjeg naziva latinicom>`. **Kad se jednom dodeli, ne menja se**, čak ni kad se ulica preimenuje.

### `names.json` (istraživanje)
Primer ispod je izmišljen i služi samo da pokaže format.
```json
{
  "pancevo/primer-ulice": {
    "batch": 2,
    "history_status": "partial",
    "periods": [
      { "name": "Пример Улице", "from": 1997, "to": null,
        "named_after": ["Q000"], "sources": ["s3"], "status": "potvrdjeno" },
      { "name": "Пример Старог Назива", "from": 1946, "to": 1997,
        "named_after": [], "sources": ["s1", "s2"], "status": "nepotvrdjeno",
        "note": "Година промене није сигурна." }
    ]
  }
}
```
- `periods` idu od najnovijeg ka najstarijem. `to: null` znači da je naziv i danas važeći.
- `from`/`to` su godine. Ako je godina nepoznata, `null` i objašnjenje u `note`.
- `named_after`: Wikidata ID (`Q...`) ili lokalni ID (`L-<grad>-<slug>`) za ono što nema Wikidata stavku. Prazan niz za opisne nazive.
- `status`: `potvrdjeno` (bar jedan pouzdan izvor) ili `nepotvrdjeno` (indicija, slab izvor, zaključak iz naziva).
- `batch`: u kom batch-u je ulica obrađena (za praćenje napretka).
- `history_status`: `todo` (stara imena još nisu traženа), `partial`, `complete`, `none_found` (traženo, ništa nađeno).

### `people/<id>.json`
```json
{ "id": "Q312345", "type": "osoba", "name": "Име Презиме", "born": 1847, "died": 1917, "gender": "m",
  "categories": ["vojskovodja"], "short_bio": "Кратак опис СВОЈИМ РЕЧИМА, 1–3 реченице.",
  "wikipedia_sr": "https://sr.wikipedia.org/wiki/...", "image": { "commons_file": "...", "license": "...", "author": "..." } }
```
`type`: `osoba`, `mesto`, `dogadjaj`, `pojam`. `gender` samo za osobe (`m`/`z`).
Ako za Q-ID ne postoji fajl, aplikacija koristi `wikidata_cache.json` (naziv, opis, godine, slika).
Duži tekst o osobi (pasus) aplikacija uzima iz `data/extracts/<id>.json` i uvek ga prikazuje sa navodom „Tekst: Vikipedija, CC BY-SA 4.0“ i linkom na reviziju.
`short_bio` (svojim rečima) služi kao kratak opis kod starih naziva i kad pasusa nema.

### `sources.json`
```json
{ "s1": { "title": "...", "author": "...", "year": 2005, "url": "...", "type": "knjiga|clanak|odluka|web|osm|wikidata|wikipedia" } }
```
Za Wikipediju navedi i reviziju (`"revision": 31603342`) jer je licenca CC BY-SA.

## Postupak: novi grad

1. Napravi granu: `git checkout -b city/<id>`.
2. `node scripts/add-city.mjs <id> "<Назив ћирилицом>"` (dodaj `--pmtiles` za velike gradove).
3. Commit + push. Workflow **„Fetch city data“** sam povlači ulice i commituje ih na istu granu (sačekaj ga, pa `git pull`).
4. Pregledaj `streets_list.tsv`; spajanja/isključenja upiši u `street_overrides.json` (push ponovo pokreće fetch).
5. Istraživanje u batch-evima (sledeći odeljak).
6. Kad je grad spreman: CI zelen, preview proveren → javi Stefanu da može da merguje.

## Istraživanje u batch-evima (obavezno)

Tokeni mogu da nestanu usred rada, zato se radi u malim, odmah sačuvanim koracima:
1. Pre početka pročitaj `research/<grad>/PROGRESS.md` i nastavi od prvog batch-a koji nije `done`.
2. Jedan batch = 20–40 ulica ili jedan izvor. Na kraju svakog batch-a:
   - upiši podatke (`names.json`, `people/`, `sources.json`), sa `batch` i `history_status` za svaku obrađenu ulicu,
   - `node scripts/validate.mjs` mora proći,
   - ažuriraj `PROGRESS.md` (tabela batch-eva, novi izvori, otvorena pitanja),
   - **commit + push odmah** (`data(<grad>): batch N – ...`).
3. Sirove beleške koje vredi sačuvati (rezultati pretraga, kandidati) idu u `research/<grad>/` kao male datoteke.
4. Push na `names.json` pokreće fetch koji osvežava `wikidata_cache.json` za nove Q-ID-jeve — posle toga `git pull`.

Pomoć za batch 1: upiši `research/<grad>/queries.tsv` (`<OSM naziv>\t<ime u nominativu>[\t<jezik>]`) i pushuj;
workflow pokreće `scripts/wikidata-search.mjs` i commituje `research/<grad>/wikidata_search.json` sa kandidatima (proveri ih ručno).
Pomoć za istoriju: upiši naziv kategorije (npr. `Улице Новог Сада`) u `research/<grad>/wikipedia_category.txt` i pushuj;
workflow preuzima tekstove svih članaka u `research/<grad>/wikipedia/` (CC BY-SA, sa revizijom) da ih možeš čitati lokalno.
Pomoć za osobe bez Wikidata stavke: upiši `research/<grad>/wikipedia_queries.tsv` (`<OSM naziv>\t<ime u nominativu>`) i pushuj;
workflow pretražuje sr.wikipedia i commituje `wikipedia_search.json` (naslov, revizija, uvod članka). Koristi samo tačna poklapanja, status `nepotvrdjeno` dok izvor ne kaže da je ulica baš po toj osobi.
Lokalne osobe dobijaju fajl `data/people/L-<slug>.json`.

Redosled batch-eva za grad:
1. poreklo današnjeg naziva za sve ulice (OSM etimologija → Wikidata pretraga → opisni nazivi);
2. stari nazivi iz najboljeg javnog spiska (npr. Vikipedija);
3. lokalne ličnosti i ostale ulice, deo po deo;
4. dublji izvori (arhivi, službeni listovi, digitalizovane knjige).

## Pravila istraživanja

- **Nikad ne izmišljaj.** Ako nešto nije pronađeno, ostavi prazno ili `nepotvrdjeno` sa objašnjenjem u `note`.
- Svaki period mora imati bar jedan izvor. Zaključak samo iz naziva je dozvoljen, ali sa statusom `nepotvrdjeno`, osim ako ga potvrđuje OSM/Wikidata/drugi izvor.
- Ne preuzimaj podatke sa sajtova čiji uslovi to zabranjuju (spisak je u `PROGRESS.md` grada, odeljak „Sources NOT to use“).
- Biografije piši **svojim rečima**, kratko. Ne kopiraj tekst iz izvora.
- Slike samo sa Wikimedia Commons, uz licencu i autora.
- Ista osoba se upisuje jednom u `people/`. Pre dodavanja proveri da li već postoji.
- Nazivi se pišu onako kako su zvanično glasili u tom periodu, na ćirilici (strani nazivi iz prošlosti, npr. `Herrengasse`, ostaju u originalu).
- Lokalno okruženje u kom Claude radi obično **nema pristup** OSM-u, Wikidata-i ni sajtu. Za Wikidata/Wikipedia API može da posluži browser (fetch iz stranice na wikidata.org), a OSM radi GitHub Actions.

## Izgled kartice (dogovor sa Stefanom)

- Kartica je "čista": nema oznaka potvrđeno/nepotvrđeno ni brojeva izvora uz svaki naziv. Status i izvori su u podacima i prikazuju se samo u sklopljenom delu „Izvori i pouzdanost“ na dnu (kasnije i kao filter).
- Osoba po kojoj se ulica danas zove: slika, godine i pasus teksta. Stari nazivi: ko je osoba (kratko, sa „Više“) ili šta naziv znači (`note`).
- Nigde se ne koristi duga crta (— ili –), samo obična `-`; test to proverava.

## Boje ulica, pinovi i kompas

- Sve ulice su iste tirkizne boje (`#1fb5ad`), izabrana je narandžasta (`#ff8a00`). Nema legende ni boja po statusu istraženosti (Stefanova odluka).

- Od zuma 14.5 ulice u vidokrugu dobijaju pin sa slikom osobe/pojma po kome se danas zovu i imenom ulice ispod (slika sa Commons-a iz `wikidata_cache.json`; bez slike: inicijali za osobe, ikonica za mesta i pojmove).
- Dugme ispod kompasa pali/gasi pinove (pamti se u pregledaču).
- Najviše 30 pinova, najmanje 74 px razmaka, prednost imaju pinovi sa slikom i oni bliže sredini ekrana; nema pinova ispod pretrage, kartice i dugmadi. Klik na pin otvara karticu ulice.
- Kompas (gore desno) pokazuje rotaciju mape; klik vraća sever gore.

## Statistika

- Vrsta pojma po kome je ulica nazvana (`namesakeKind` u `app.js`): osoba (Wikidata pol ili Q5), mesto, događaj ili ostalo (po `instance_of` i ključnim rečima u opisu), opisni naziv (nema `named_after`). Lokalne osobe iz `data/people/L-*.json`.
- Brojke važe za ulice na mapi i za ono što je istraženo; stranica to i kaže.
- Kviz (`quizCards`) ima 16 pitanja; vrednosti uzima iz `S.qa` koje puni `statSections()`. Pitanja bez dovoljno podataka za dati grad se preskaču. Test proverava da ih je bar 10 i da se svako može odgovoriti.
- Statistike su podeljene u sekcije (Osobe, Zanimanja i zasluge, Poreklo osoba, Mesta i pojmovi, Promene naziva, Geografija ulica, Imena i jezik, Poređenje gradova, Izvori, Na današnji dan, Tvoja ulica) u `statSections()`; svaka sekcija se zatvara, naslov sekcije ostaje zalepljen na vrhu dok si u njoj (može da se zatvori odatle), navigacija na vrhu i dugme „Na vrh“. Stefan je izabrao koje statistike ulaze (spisak od 100 predloga).
- Dodatni Wikidata podaci (fetch-city): `occupations`, `awards`, `member_of`, `birthplace`, `citizenship`, `country`, `coord`, `born_date`/`died_date`, `nicknames` u `wikidata_cache.json`; nazivi tih pojmova i koordinate mesta rođenja u `data/wikidata_labels.json` (GENERISANO).
- Build u `streets_index.json` dodaje dužinu ulice (`len`, m) i parove ulica koje se seku (`crossings`).
- Zanimanja se grupišu po ključnim rečima u nazivima zanimanja (`OCC`), opisni nazivi po korenima reči (`DESC`); stari strani nazivi po prevodu iz `note`.

## Provera (pre nego što se grana proglasi spremnom)

- **CI** (`.github/workflows/ci.yml`, na svaki push): validacija podataka, build, `tests/smoke.mjs` u Chromium-u
  za svaki grad (desktop + telefon, geojson + pmtiles): mapa se učita, ulice se iscrtaju, izbor ulice otvara karticu,
  na ekranu nema ćirilice, pretraga radi, nema grešaka u konzoli. Screenshotovi su u artefaktu „screenshots“.
- **Preview**: posle zelenog CI-ja grana je na `https://stefanftn.github.io/ulichnjak/preview/<grana-sa-crticama>/`.
- Lokalno: `npm install` pa `npm test` (sa `CHROME_PATH=/usr/bin/google-chrome` ako Playwright nema svoj browser).

## Tehničke napomene

- Deploy (`deploy.yml`) se pokreće posle svakog CI/fetch run-a na bilo kojoj grani (i na `main`) i kad se grana obriše; uvek
  sastavlja `main` u koren i sve ostale grane u `/preview/`. Obrisana grana nestaje sa sledećim deploy-em.
- Service worker iz korena ne dira `/preview/` putanje.
- „Fetch city data“ ne radi na push na `main` (podaci se povlače na grani pre merge-a); na `main` radi samo jednom mesečno po rasporedu.
- `tippecanoe` se u Actions instalira skriptom `.github/scripts/install-tippecanoe.sh`.
- Podloga mape je spoljni servis (OpenFreeMap); testovi je zamenjuju praznim stilom.
