# Uličnjak — vodič za rad na projektu

Ovaj fajl je namenjen svakom Claude chatu (ili čoveku) koji nastavlja rad na projektu.
**Pročitaj ga ceo pre bilo kakve izmene.** Ako promeniš strukturu, šemu ili postupak, ažuriraj i ovaj fajl u istom commitu.

## O projektu

Web aplikacija (PWA, radi i na telefonu) sa mapom grada. Klikom na ulicu korisnik vidi:
- po kome ili čemu se ulica danas zove,
- kako se ranije zvala (sa periodima od–do),
- ko su bile osobe po kojima je nosila ranija imena.

- Sajt: https://stefanftn.github.io/ulichnjak/ (GitHub Pages, automatski deploy na svaki push na `main`)
- Mapa: MapLibre GL JS + OpenStreetMap podaci
- Nema servera: sve je u statičkim JSON/GeoJSON fajlovima u `data/`
- Pismo: podaci se čuvaju na **ćirilici**, a latinica se dobija automatskim preslovljavanjem
  (ćirilica → latinica je jednoznačno, obrnuto nije). U aplikaciji postoji prekidač.

## Faze (svaka sledeća tek kada prethodna radi)

| # | Funkcionalnost | Status |
|---|----------------|--------|
| 1 | Mapa grada + klik na ulicu → kartica sa poreklom i istorijom naziva | u izradi |
| 2 | Kartica osobe (biografija, slika, sve ulice po toj osobi u svim gradovima) | — |
| 3 | Vremenski klizač (mapa prikazuje nazive važeće u izabranoj godini) | — |
| 4 | Filteri po kategorijama + statistika (npr. žene/muškarci) | — |
| 5 | Tematske šetnje (ruta na mapi + tekst) | — |
| 6 | „Oko mene“ (GPS: u kojoj si ulici i zašto se tako zove) | — |

Gradovi: Pančevo (prvi, samo gradsko područje bez okolnih naselja).

## Struktura podataka

```
data/
  cities.json                 spisak gradova koje aplikacija nudi
  people/<id>.json            osobe i pojmovi, ZAJEDNIČKI za sve gradove
  categories.json             zatvoren spisak kategorija (ne izmišljaj nove bez potrebe)
  cities/<grad>/
    city.json                 podešavanja grada
    streets.geojson           GENERISANO iz OSM-a — ne menjaj ručno
    street_overrides.json     ručne ispravke grupisanja OSM segmenata u ulice
    names.json                ISTRAŽIVANJE — istorija naziva svake ulice
    sources.json              izvori korišćeni za ovaj grad
```

**Osnovno pravilo:** generisani fajlovi (`streets.geojson`) i istraživanje (`names.json`, `people/`, `sources.json`) su odvojeni.
Ponovno povlačenje OSM-a nikada ne sme da pregazi istraživanje.

### Format geometrije: zavisi od grada

U `city.json` polje `geometry_format` je `"geojson"` ili `"pmtiles"`. Aplikacija podržava oba.
- `geojson`: za manje gradove (otprilike do ~3000 ulica / ~10 MB). Jednostavno.
- `pmtiles`: vektorske pločice za velike gradove (npr. Beograd). Istraživanje (`names.json`) ostaje isto, menja se samo kako se crta geometrija.

### `city.json`
```json
{
  "id": "pancevo",
  "name": "Панчево",
  "osm_relation_id": 0,
  "center": [20.64, 44.87],
  "zoom": 13,
  "geometry_format": "geojson",
  "scope_note": "Само градско подручје, без околних насеља"
}
```

### `streets.geojson` (generisano)
Svaki feature je jedna **logička ulica** (više OSM segmenata spojenih u MultiLineString).
```json
{ "type": "Feature",
  "properties": { "street_id": "pancevo/vojvode-radomira-putnika", "osm_name": "Војводе Радомира Путника", "osm_way_ids": [123, 456],
                  "osm_etymology_wikidata": "Q312345" },
  "geometry": { "type": "MultiLineString", "coordinates": [] } }
```
`street_id` = `<grad>/<slug današnjeg naziva latinicom>`. **Kad se jednom dodeli, ne menja se**, čak ni kad se ulica preimenuje.

### `names.json` (istraživanje)
Primer ispod je izmišljen i služi samo da pokaže format.
```json
{
  "pancevo/vojvode-radomira-putnika": {
    "periods": [
      { "name": "Војводе Радомира Путника", "from": 1997, "to": null,
        "named_after": ["Q312345"], "sources": ["s3"], "status": "potvrdjeno" },
      { "name": "Пример Старог Назива", "from": 1946, "to": 1997,
        "named_after": ["Q000"], "sources": ["s1", "s2"], "status": "nepotvrdjeno",
        "note": "Година промене није сигурна, могуће 1996." }
    ]
  }
}
```
- `periods` idu od najnovijeg ka najstarijem. `to: null` znači da je naziv i danas važeći.
- `from`/`to` su godine (celi brojevi). Ako je godina nepoznata, stavi `null` i objasni u `note`.
- `named_after`: Wikidata ID (`Q...`) ili lokalni ID (`L-<grad>-<slug>`) za ono što nema Wikidata stavku. Prazan niz ako je naziv opisni (npr. „Улица поред реке“).
- `status`: `potvrdjeno` (bar jedan pouzdan izvor) ili `nepotvrdjeno` (indicija, jedan slab izvor, ili zaključak iz naziva).

### `people/<id>.json`
```json
{ "id": "Q312345", "type": "osoba", "name": "Радомир Путник",
  "born": 1847, "died": 1917, "gender": "m",
  "categories": ["vojskovodja"],
  "short_bio": "Кратак опис СВОЈИМ РЕЧИМА, 1–3 реченице.",
  "wikipedia_sr": "https://sr.wikipedia.org/wiki/...",
  "image": { "commons_file": "...", "license": "...", "author": "..." } }
```
`type` je `osoba`, `mesto`, `dogadjaj` ili `pojam`. `gender` samo za osobe (`m`/`z`).

### `sources.json`
```json
{ "s1": { "title": "...", "author": "...", "year": 2005, "url": "...", "type": "knjiga|clanak|odluka|web|osm|wikidata" } }
```

## Postupak: dodavanje novog grada

1. Napravi `data/cities/<grad>/city.json` (pronađi OSM relation ID granice grada) i dodaj grad u `data/cities.json`.
2. Pokreni GitHub Action **„Fetch city data“** (Actions → Run workflow → id grada). On povlači ulice iz OSM-a (Overpass) i Wikidata podatke, generiše `streets.geojson` i commituje ih.
   (Lokalno okruženje u kom Claude radi obično NEMA pristup OSM-u/Wikidata-i, zato to radi GitHub.)
3. `git pull`, pa pregledaj spisak ulica. Spajanja i razdvajanja segmenata upiši u `street_overrides.json`.
4. Istraživanje, u grupama od 20–50 ulica:
   a. prvo ono što već postoji (OSM `name:etymology:wikidata`, Wikidata P138 „named after“),
   b. zatim web pretraga: lokalne knjige i članci o ulicama, odluke skupštine grada o nazivima (službeni listovi), spiskovi na Vikipediji, gradski arhiv, muzej, lokalni portali,
   c. upiši periode u `names.json`, osobe u `people/`, izvore u `sources.json`.
5. Pokreni validaciju (`npm run validate`): proverava da svaki `street_id` postoji, da su ID-jevi osoba i izvora ispravni i da se periodi ne preklapaju.
6. Commit sa porukom tipa `data(<grad>): ulice A–D` i push. Sajt se sam ažurira.
7. Ažuriraj tabelu gradova u ovom fajlu (koliko je ulica pokriveno).

## Pravila istraživanja

- **Nikad ne izmišljaj.** Ako nešto nije pronađeno, ostavi prazno ili `nepotvrdjeno` sa objašnjenjem u `note`.
- Svaki period mora imati bar jedan izvor. Zaključak samo iz naziva (npr. „Његошева“ → Petar II Petrović Njegoš) je dozvoljen, ali sa statusom `nepotvrdjeno`, osim ako ga potvrđuje OSM/Wikidata ili drugi izvor.
- Biografije piši **svojim rečima**, kratko. Ne kopiraj tekst iz izvora (autorska prava).
- Slike samo sa Wikimedia Commons, uz licencu i autora.
- Ista osoba se upisuje jednom u `people/`. Pre dodavanja proveri da li već postoji.
- Nazivi se pišu onako kako su zvanično glasili u tom periodu (npr. „Улица Краља Петра I“), na ćirilici.

## Tehničke napomene

- Git u ovom okruženju traži dozvolu za brisanje fajlova u folderu (zbog `.lock` fajlova). Ako `git commit` javi „File exists“ za `.lock`, dozvola nije data.
- Deploy: `.github/workflows/deploy.yml`. Pages mora biti podešen na Source = GitHub Actions.
