# Songnote

Egyszerű jegyzetelő koncertfelkészüléshez: dalonként egy szabad vászon, rajta szöveg és dobkotta.

- **Lista:** keresés címben és szövegben (ékezet nélkül is), sorrend a jobb oldali fogantyúval.
- **Vászon:** koppintás üres helyre = új elem, koppintás elemre = szerkesztés, húzás = mozgatás,
  két ujj vagy a zöld pont = méretezés, a kukára húzva törlődik.
- **Kottabillentyűzet:** cella koppintásra hang → hangsúly → ghost → törlés. A felosztás az egész mintára
  vonatkozik, vagy a számára koppintva kijelölt negyedre.

## Fejlesztés

Nincs build és függőség. Indítás: `python -m http.server 8790`, majd http://localhost:8790.

- `app.js` – lista, vászon, szerkesztő, tárolás
- `drums.js` – a kotta formátuma és rajza (a Song Practice formátuma)
- `sw.js` – offline működés; https alatt aktív, helyben a `?sw` címmel próbálható

A jegyzetek a böngészőben, az adott készüléken tárolódnak (`localStorage`, `songnote.v1` kulcs).
