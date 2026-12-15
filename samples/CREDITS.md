# Vzorky nástrojů

Vzorky jsou zmenšené podmnožiny volných knihoven (vybrané vrstvy, zkrácené, AAC), vytvořené skriptem `tools/samples/build.mjs`. Licence každé knihovny je v její složce (`LICENSE.txt`), autoři a odkazy v `map.json`.

| Složka | Nástroj | Autor | Licence |
|---|---|---|---|
| `drums-muldjord` | MuldjordKit, akustická bicí souprava (FreePats verze) | Lars Muldjord; FreePats úprava Roberto, zenvoid.org | [CC-BY 4.0](http://creativecommons.org/licenses/by/4.0/) |
| `drums-muldjord` (`xstick`) | cross-stick ze sady SnareRest | stejné | stejná |
| `drummers/*.json` | hra skutečných bubeníků (časování a síla úderů) z Groove MIDI Dataset, převod `tools/samples/drummers.mjs` | Google Magenta: Gillick, Roberts, Engel, Eck, Bamman (2019) | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/), [dataset](https://magenta.tensorflow.org/datasets/groove) |
| `keys-rhodes` | jRhodes3d, Rhodes Mark I Stage 73 | Jeff Learman, [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) | [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `guitar-steel` | FSS Steel String Guitar (Seagull), akustická kytara | Gary Campion (FlameStudios), FreePats úprava roberto@zenvoid.org | GPL-3.0+ se zvláštní výjimkou FreePats (text v `guitar-steel/LICENSE.txt` a `gpl.txt`) |
| `guitar-emily` | Emilyguitar, elektrická kytara (Epiphone, flatwound, DI) – sólo | D. Smolken, Karoryfer Samples | CC0 1.0 |
| `bass-swag` | Swagbass, baskytara (flatwound, krkový snímač) | D. Smolken, Karoryfer Samples | CC0 1.0 |

Úpravy: výběr vrstev síly úderu a střídání, zkrácení s doznívajícím fade-outem, převod do AAC; u basy změřené ladění (pole `tune`).
