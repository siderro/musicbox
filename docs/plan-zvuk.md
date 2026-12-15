# Plán: zvuk jako živá kapela

Stav (2026-12-15): hotovo
- bicí: MuldjordKit, na kterém hrají nahrávky bubeníků z Groove MIDI Dataset (10 grooveů); polka a rock half-time zatím mřížka;
- basa: Swagbass přes kompresor;
- akordy grooveboxu: jRhodes3d;
- kytara v Doprovodu: akustika FSS Steel;
- sólo: Emilyguitar DI přes kombo, bend jako S-křivka se zákmitem, vibrato jen nahoru, hammer/pull bez úderu trsátka.

Po první verzi (jen vzorky úderů, hra dál z mřížky) uživatel řekl, že rozdíl je malý. Potvrdilo se, že groove dělá hlavně hra, ne zvuk jednotlivého úderu. Proto nahrávky bubeníků.

Zbývá:
- styly: jiná souprava a kytara podle stylu (metličky pro jazz, crunch pro blues, nylon pro bossa) a basové linky s feelingem;
- piano;
- Safari.


Původně: Připravil ho tým tří výzkumníků:

- vzorky a knihovny,
- expresivní sólová kytara,
- aranžér (nástroje a feeling podle stylu).

## Proč to zní jako MIDI

Dva samostatné problémy:

1. **Zvuk.** Všechno je syntéza:
   - bicí ve stylu 808 (`js/audio/drums.js`),
   - basa jako pila a sinus (`bass.js`),
   - kytara Karplus-Strong (`pluck.js`, `guitar.js`),
   - FM piano (`keys.js`).

   Žádný z nich nemá skutečný nástroj v sobě.
2. **Hra.** Groovy (`js/data/grooves.js`) jsou 1–2taktové smyčky:
   - bez breaků a bez obměny A/B,
   - swing je pevný a nezávisí na tempu,
   - nástroje nemají mikrotiming (snare za dobou, basa na dobu).

   Studie i Band-in-a-Box ukazují, že groove dělají hlavně přízvuky, ghost notes a forma. Ani nejlepší vzorky to nespraví samy.

Dobrá zpráva: zvuk je od hudby oddělený. Plánovač, kolečka, rytmy a licky volají několik funkcí:

- `kick/snare/hat…`,
- `playBass`,
- `playChord`,
- `strum/pickNote`,
- `pluck` a `createLeadVoice`.

Ty se dají vyměnit za vzorky, aniž by se měnila výuka.

## Ano: každý styl má svou kapelu

| Styl (groove) | Bicí | Basa | Doprovod | Sólo ukázka |
|---|---|---|---|---|
| Blues shuffle, rychlá čtyřka, mollové blues | souprava s paličkami, shuffle na ride/hi-hat | elektrická prsty, boogie 1-3-5-6-♭7-6-5-3 | crunch kytara 5-6 boogie, alt. varhany | crunch: bendy na ♭3/3, vibrato |
| Pomalý blues 12/8 | trioly na ride, rimshot 2 a 4 | elektrická, kořen + triolové nájezdy | čistá kytara 9/13 na 2 a 4 | crunch, dlouhé bendy |
| Rock osminy / half-time | rocková souprava | elektrická trsátkem, osminy | crunch powerchordy, dlaň | overdrive, dvojhmaty |
| Pop | kick na každou dobu | elektrická, oktávy | akustická D.DU.UDU | čistá s chorusem |
| Funk 16 | těsná souprava, ghost notes | elektrická, synkopy s dead notes | čistá „chank“ 9 | čistá komprimovaná |
| Balada | metličky / tiché paličky | dlouhé tóny | piano | čistá, melodické bendy |
| Country train | snare osminy | střídavý bas 1-5 s přechody | boom-chick / Tele | čistá Tele, dvojhmaty |
| Jazz swing | jazzová souprava, ride „spang-a-lang“ | kontrabas, walking | piano Charleston / Freddie Green | čistá jazzová, obaly |
| Tramp boom-chick, valčík, polka | lehká souprava / cajón / nic | kontrabas, střídavý bas | akustická ocelová | akustická, hammer-on, od tercie |
| Bossa | cross-stick, shaker | kontrabas, tresillo | nylonová kytara | nylon |
| Mollový folk (romantický, kvintový kruh) | lehká souprava / tomy | elektrická prsty, průchody | akustická arpeggia (od tercie, 6 a 9) | akustická |

**Feeling podle stylu (výchozí čísla, doladí se poslechem):**

- **Swing v jazzu podle tempa** (Friberg & Sundström 2002):

  | Tempo (bpm) | Poměr |
  |---|---|
  | 100 | 2,3 |
  | 140 | 2,0 |
  | 180 | 1,7 |
  | 240 | 1,3 |

- **Swing v ostatních stylech:** shuffle 2 : 1 (tvrdý boogie až 2,5), funk 54–58 %, bossa 52 %.
- **Mikrotiming:**
  - snare za dobou +10–20 ms (pomalý blues, balada) nebo +5–10 ms (half-time);
  - funk: hi-hat −5 ms (napřed);
  - walking bas 0 až +5 ms „na doby“.
- **Lidskost:**
  - čas ±5–10 ms jako pomalý drift, ne bílý šum;
  - síla úderu ±8–12 %;
  - úhoz se rozprostře o 8–25 ms, úhoz nahoru je o 20 % slabší.
- **Přízvuky:** backbeat 100 %, hi-hat na dobu 80 %, mezi dobami 60 %, ghost notes 20–35 %.
- **Forma:**
  - malý break každé 4 takty a větší každých 8;
  - v blues break ve 12. taktu (V7) s nájezdem basy do 1. taktu;
  - druhý průchod jako varianta B (ride, víc pohybu);
  - závěr na tónice s doznívajícím činelem.

## Technika

### Přehrávač vzorků: vlastní, bez závislosti

Malý vlastní `js/audio/sampler.js` (~200 řádků) s `AudioBufferSourceNode` na každý tón:

- multisample podle výšky, vrstvy síly úderu a střídání vzorků (round robin);
- obálka, `detune` křivky pro bendy, vibrato a slidy;
- přesné plánování na čas AudioContextu.

Projekt zůstane bez buildu i bez závislostí.

Knihovnu `smplr` (MIT) jsem zvažoval. Je dobrá, ale detune nastavuje jen pro celý nástroj, ne pro jednotlivý tón, takže bendy by stejně musely jít mimo ni. A přednastavené nástroje by se načítaly z cizích serverů.

### Vzorky

Licence musí dovolovat veřejné repo: CC0, CC-BY, žádné CC-BY-SA. Zdroje jsou v původní kvalitě (FLAC). Skript je převede na podmnožinu:

- mono, 44,1 kHz;
- 2–4 vrstvy síly úderu, 2 round robiny;
- jeden vzorek na každé 3–4 půltóny.

| Nástroj | Zdroj | Licence | Po převodu |
|---|---|---|---|
| Bicí (souprava) | FreePats Acoustic Drum Kit (SFZ) | CC-BY 4.0 | ~6 MB |
| Bicí jazz / metličky (později) | Virtuosity Drums + metlička z Freesound | CC0 | ~6 MB |
| Elektrická basa (prsty, trsátko) | FreePats Clean Electric Bass | CC0 | ~3 MB |
| Kontrabas | Meatbass (4 vrstvy × 4 RR) nebo dsmolken double-bass | CC0 | ~4 MB |
| Akustická ocelová kytara | Karoryfer Emilyguitar (CC0), alt. FreePats steel (GPL s výjimkou) | CC0 | ~5 MB |
| Elektrická kytara (doprovod i sólo) | FreePats FSBS: jazz, clean, dist1 (už „nazesilované“) + direct na vlastní zesilovač | CC0 | ~4 MB na tón |
| Piano | Salamander Grand (podmnožina) | CC-BY 3.0 | ~8 MB |
| Rhodes (později) | jRhodes3c | CC-BY | ~4 MB |
| Varhany | vlastní syntéza (aditivní táhla), vzorky netřeba | – | 0 |
| Nylon (později) | FreePats Spanish classical guitar | CC0 | ~4 MB |

- **Načítání:** jen nástroje zvoleného stylu, až když jsou potřeba (balíček stylu ~15–25 MB), s cache v prohlížeči.
- **Než se vzorky stáhnou, hraje dnešní syntéza.** Ta zůstane i jako záloha bez sítě.
- **Formát:** ověřit v Chromu a Safari, jestli MP3/AAC nepřidává zpoždění na začátku (encoder padding). Pro bicí případně WAV nebo uložený posun.
- **Hosting:** buď složka `samples/` v tomto repu (stejný původ, žádné CORS, celkem ~60 MB), nebo samostatné repo `musicbox-samples` na GitHub Pages.
- **Autoři vzorků** budou v souboru `CREDITS.md`.

### Sólová kytara: vzorky + jeden hlas s detune křivkami

FreePats FSBS (CC0, stejný Fender v pěti zvucích) nahradí Karplus-Strong. Postupy navazují na `lead-voice.js`:

- **Bend:**
  - S-křivka, půltón za 80–150 ms, celý tón za 120–250 ms;
  - přestřelí o 5–15 centů a usadí se;
  - povolení trvá 100–200 ms;
  - bend jen nahoru, kořenový vzorek se volí tak, aby byl posun ±3 půltóny.
- **Vibrato:**
  - jen nahoru od tónu, 5–6,5 Hz s jitterem;
  - nástup po 150–300 ms;
  - hloubka 15–40 centů (folk, jazz) nebo 40–100 centů (blues, rock).
- **Slide:** stejný hlas, po pražcích, 40–120 ms, malý pokles hlasitosti; nájezd ze 2–4 půltónů pod tónem.
- **Hammer-on a pull-off:** nový zdroj bez úhozu (začátek vzorku přeskočený o 15 ms), o 6–10 dB tišší, 5 ms prolínání.
- **Ghost a dead note:** krátká obálka a horní propust.
- **Zesilovač (později, pro DI):** EQ → WaveShaper s 4× převzorkováním → tónová clona → reprobedna z biquad filtrů. Volné impulzní odezvy reprobeden s jasnou licencí jsme nenašli, proto biquady.

## Fáze

Po každé fázi poslech, commit a push.

1. **Převod vzorků:** skript `tools/samples/` (Node + ffmpeg). Stáhne zdroje, přečte SFZ, vybere vrstvy, převede a vygeneruje `map.json`. Ověří zpoždění formátu.
2. **Sampler a bicí:**
   - `sampler.js`, načítání a cache;
   - souprava místo 808;
   - přepínač „syntéza / vzorky“ v nabídce *mix* pro poslech A/B.
3. **Basa a doprovod:** elektrická basa, kontrabas, akustická a elektrická kytara, piano. Mapa styl → nástroje (nová pole v `grooves.js`).
4. **Feeling:**
   - swing podle tempa, mikrotiming podle nástroje;
   - lidskost s driftem, přízvuky a ghost notes;
   - breaky po 4 a 8 taktech, obrat ve 12. taktu, varianty A/B.
5. **Sólová kytara:** FSBS a artikulace (bend, vibrato, slide, h/p, ghost). Sólový tón podle stylu (jazz, clean, crunch, dist).
6. **Doplňky:** zesilovač pro DI, Rhodes, varhany, metličky a jazzová souprava, nylon, `CREDITS.md`.

## Kontrola

- `npm test`: mapa styl → nástroje, `map.json` a pokrytí rozsahu tónů, swing podle tempa.
- Poslech každého stylu v Chromu a Safari, A/B se syntézou. Rozhoduje poslech, protože nikdo zatím zvuk kytary neslyšel.
- Velikost balíčku stylu a čas prvního přehrání na GitHub Pages.
