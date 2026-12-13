# Collection gaps: Japanese weapons the museum does not yet show

Checked 2026-12-13. Rerun the Met part with `node scripts/met-candidates.mjs`; it writes `evidence/met-candidates.json`, which `tests/research.test.mjs` checks this file against.

## Scope (spec)

- **Counted:** hand-held and projectile weapons used in Japan from the Jōmon period to the end of the Edo period, as named by museum records or museum essays.
- **Not counted:** armour, horse equipment and sword fittings (arms, not weapons), practice weapons, and the Meiji period. The Meiji period was not researched for this note.
- **Not counted, because no museum record was found for them in this check:** shuriken, kunai, kusarigama, bisentō and other "ninja" weapons. They may exist in collections; this check did not look for them. Much popular material about them is folklore. I don't know which of them have good museum evidence.
- **Evidence levels.** **Museum**: a museum record or museum page. **Secondary**: an encyclopaedia or specialist site, not yet confirmed against a museum. A type with only secondary evidence needs a museum source before it can be built.
- **OA** marks a Met object that is Open Access, meaning public domain with an image the project may reuse. Every "Met <number> OA" in this note is checked automatically against the evidence file.

## In the collection now

In the collection: tachi, katana, yari, naginata, hinawajū.

These five cover 3 of the 12 periods on the timeline: Kamakura, Muromachi and Edo. The other 9 periods have no exhibit.

## Missing, by period

| Period | Missing type | Evidence | Reusable photo |
|---|---|---|---|
| Jōmon | Stone arrowhead (sekizoku) | Museum: The Met holds 12 Final Jōmon arrowheads, ca. 1000–300 BCE | Yes: The Met, Open Access |
| Yayoi | Bronze sword (dōken), spearhead (dōhoko), halberd (dōka) | Museum: TNM lists a bronze sword J-22931, spearhead J-9142-1 and halberd J-7282. TNM says they grew larger and flatter as they shifted to ritual use; the Kyoto National Museum says nothing like them was made in the following Kofun period | Possibly: ColBase allows reuse with credit. These three TNM objects have not been checked for ColBase images |
| Kofun | Iron straight sword; double-edged sword (ken) | Museum: Met 22090, ken blade, 5th century. The Izumo museum holds Kofun great swords | Yes: Met 22090 OA |
| Asuka / Nara | Straight single-edged sword (chokutō) | Museum: Met 22714 (7th century or earlier) and Met 22088 (ca. 7th century). The Shōsōin chokutō is secondary only here | Yes: Met 22714 OA, Met 22088 OA |
| Heian | Early curved sword (kenukigata tachi, warabitetō) | Secondary only (encyclopaedia) | Not found |
| Kamakura | Dagger (tantō) | Museum: Met 24948, tantō blade, ca. 1315–16 | Yes: Met 24948 OA |
| Kamakura–Muromachi | Bow (yumi) and arrows (ya) | Museum: Met 23745, long bow, 216.5 cm, but not Open Access. Met arrowheads (yanone) are dated only 16th–19th century | Bow: no. Arrowhead: Met 23560 OA |
| Nanbokuchō / Muromachi | Great sword (ōdachi, nodachi); long-hilted sword (nagamaki) | Secondary only. The Met search found no object of either type | Not found |
| Sengoku / Azuchi-Momoyama | No exhibit at all | The yari and the matchlock both belong here historically, but our examples are Edo objects. A dated earlier piece would open these periods | Not researched |
| Edo | Short sword (wakizashi, the second sword of the daishō) | Museum: Met 21909, blade early 17th century, mounting dated 1858 | Yes: Met 21909 OA |
| Edo | Cross-bladed spear (jūmonji-yari) | Museum: Met 27609, dated August 1727 | Yes: Met 27609 OA |
| Edo | Hand cannon (ōzutsu) | Museum: Met 22108 (barrel late 18th–early 19th century; stock dated 1865) | Yes: Met 22108 OA |
| Edo | War fan (gunbai, uchiwa) | Museum: Met 22487, 17th century | Yes: Met 22487 OA |
| Edo | Police arrest tools (jitte; sodegarami, sasumata, tsukubō) | Museum: the Meiji University Museum shows "devices used to catch criminals of Edo". The tool names are secondary only. The Met records found are a gun and a combination tool, neither Open Access | Not found |

## Decision: what to build next

Rank by three things: whether a museum record gives measurements, whether a real photo can be reused, and whether it opens an empty period.

1. **Chokutō (Met 22714)**: opens Asuka/Nara (or late Kofun, depending on the date), comes with a real photo, and is a straight blade our builder can already make.
2. **Tantō (Met 24948)**: a Kamakura dagger dated ca. 1315–16, with a real photo. It sits next to the tachi already shown.
3. **Wakizashi (Met 21909)**: completes the Edo daishō with the katana.
4. **Jōmon arrowhead (Met 62273)**: opens the first period. A small object, so it needs a different model form.
5. **Yayoi bronze sword and halberd (TNM)**: open Yayoi, if ColBase holds images of these objects.
6. **Ken (Met 22090)**: opens Kofun.

Not yet: the Heian sword, the ōdachi and the nagamaki have no museum source in this check. The bow has a museum record but no reusable photo.

## Real photos for the existing five

The Met objects behind the current five exhibits are not Open Access (checked on 2026-12-13 when they were added). This check found Open Access tantō, wakizashi and chokutō. It did not look for Open Access tachi, katana, yari, naginata or matchlock objects that could replace the AI illustrations. That is the next search.

## Sources

- Met Collection API, objects endpoint and v1.1 search (the v1 search endpoint was retired on 2026-10-01): https://metmuseum.github.io/. Results: `evidence/met-candidates.json`.
- Tokyo National Museum, "Bronze Ritual Implements of the Yayoi Period": https://www.tnm.jp/modules/r_exhibition/index.php?controller=item&id=6093&lang=en
- Kyoto National Museum, "Bronzes of the Yayoi Period": https://www.kyohaku.go.jp/old/eng/theme/floor3_2/past/kouko_20170617.html
- Shimane Museum of Ancient Izumo, "The World of Bronze Implements and Great Swords": https://www.izm.ed.jp/english/seidoki.html
- ColBase terms of use (reuse permitted with source citation; compatible with CC BY 4.0): https://colbase.nich.go.jp/pages/term?locale=en
- Meiji University Museum, Criminal Materials Department: https://www.meiji.ac.jp/cip/english/institute/facilities/museum.html
- Secondary: Wikipedia, "Japanese sword" (chokutō, warabitetō, kenukigata tachi, kodachi), "Ōdachi", "Edo period police" (the six station weapons and the three arrest tools).
