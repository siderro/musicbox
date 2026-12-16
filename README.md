# Musicbox

Webová stránka na cvičení kytary:

- **Groovebox**: bicí groove, harmonické kolečko v libovolné tónině a basa.
- **Sólování**: přístupy k improvizaci, hmatníky pod sebou podle funkce akordu, wiki ke každému kolečku.
- **Doprovod**: jak kolečko hrát jako doprovodná kytara – sazba (hmaty) × rytmus (pravá ruka), kytara hraje s grooveboxem.
- **Ladička**: přes mikrofon.
- **Metronom**: klik, woodblock nebo bicí.

Celé je to čistý HTML/CSS/JS bez buildu a bez závislostí. Vzhled je prostá stránka: bílé pozadí, černý text, barvu mají jen pruhy zdrojů tónů. Původní skeuomorfní podoba (kazetový deck, ladička a metronom jako přístroje) je v tagu `v1-skeuo` a na screenshotech v `docs/legacy-ui/`. Zvuk hraje Web Audio API. Kapela hraje ze vzorků skutečných nástrojů z volných knihoven: akustická souprava, na které hrají nahrávky skutečných bubeníků (Groove MIDI Dataset), baskytara, Rhodes, akustická kytara v Doprovodu a elektrická kytara v sólech s bendy a vibratem (`samples/`, autoři v `samples/CREDITS.md`, převod v `tools/samples/`). Načítají se po startu, do té doby a při volbě *mix → Nástroje: syntéza* hraje původní syntéza. Plán dalšího zvuku je v `docs/plan-zvuk.md`.

## Spuštění

```sh
python3 serve.py          # http://localhost:8000
```

Proč ne `python3 -m http.server`: ten má frontu spojení jen 5. Při načítání desítek JS modulů najednou občas spojení odmítne a stránka zůstane prázdná. Na GitHub Pages tenhle problém není.

Mikrofon (ladička) funguje jen na `localhost` nebo přes HTTPS.

## Orientace: kde jsem a co s čím souvisí

Sólování i Doprovod začínají stejně (`js/ui/key-strip.js`, teorie v `js/theory/connect.js`):

- **Pás tóniny** ukazuje sedm stupňů tóniny s akordy. Akordy kolečka jsou plné, hraný je invertovaný a další má čárkovaný rámeček. Pod stupni jsou tóny stupnice: tóny hraného akordu jsou podtržené s intervalem k akordu. Tón mimo stupnici je oranžový a má vysvětlení, například G♯ v E7 v a moll (harmonická moll) nebo A♯ ve F♯7 (vedlejší dominanta na Bm).
- **Mapa kolečka** má u každého taktu jeho číslo, stupeň a funkci (tónika, subdominanta, dominanta).
- **TEĎ → DALŠÍ**: hraný a další akord se stupněm a funkcí, za kolik dob nebo taktů přijde změna a co spojení dělá:
  - společné tóny zůstávají;
  - citlivý tón stoupá na kořen;
  - septima klesá na tercii;
  - jak se pohne kořen (o kvartu nahoru je nejsilnější spoj, jako V → I).

## Sólování: přístupy, pruhy a wiki

- **Přístup** je způsob, jak do kolečka sólovat. Příklady:
  - „Od tercie“;
  - „Em ↔ Dm“ (přes tóniku jiná pentatonika než přes subdominantu a dominantu);
  - jedna pentatonika;
  - tóny akordu;
  - zmenšená přes dominantu;
  - harmonická moll přes V7;
  - dvojice kvintakordů (v C přes tóniku G + Am, přes napětí F + G).

  Vybírá se na liště nahoře nebo klávesou **A**. Aplikace si volbu pamatuje pro každé kolečko.
- **Pruhy** jsou hmatníky pod sebou. Každý ukazuje jednu oblast, například Em pentatoniku. Svítí ten, který sedí na právě hraný akord. Před změnou pruhu se rozbliká další a odpočítá „za 2 → za 1“. Pod pruhy je pak spojka, třeba „F → E (3 v C)“.
- **Popisky teček:** intervaly vůči hranému akordu, takže Em pentatonika nad C ukazuje 3 5 6 7 9. Klávesou **L** se přepínají na názvy tónů nebo intervaly vůči zdroji.
- **Mapa kolečka** ukazuje, který pruh hraje v kterém taktu, a funkci akordu (tónika, subdominanta, dominanta).
- **Licky a linky patří k pruhům.** U každého pruhu jsou tlačítka s licky právě pro jeho zdroj. Lick se zahraje přes nejbližší akord toho pruhu a kotví se k jeho zdroji, takže Dm lick zazní přes F nebo G7, ne přes C.
  - Licky „přes změnu“ začnou tak, aby za taktovou čárou dopadly na tón dalšího akordu. Příklad v C: přes G7 se točíš kolem F a na C sjedeš na E.
  - Tlačítka „Celé kolo“ zahrají linku přes všechny akordy od příštího taktu, například melodii z tercií nebo linku vodicích tónů.
  - Pod pruhy je tabulatura s akordy nad sebou. Při hraní blikají tóny v pruhu, přes jehož akord zrovna zní.
  - Klik na lick ho vybere a pustí (když nic nehraje, spustí se i kapela). Klávesa **P** ho ztlumí nebo zase zapne.
- **Wiki** je vpravo (klávesa **W**). Obsahuje:
  - rozbor kolečka;
  - přístupy s vysvětlením a cvičeními;
  - tlačítko **Vyzkoušet**;
  - licky každého přístupu po pruzích. Symetrické licky jde posouvat tlačítky +3/+6/+9;
  - katalog všech stupnic od tóniky s tím, kdy kterou použít.

## Doprovod: sazby, rytmy a režimy

- **Jak cvičit** je postup ve třech krocích: ① Poslouchej (kytara hraje ukázku), ② Střídej se (takt ukázka, takt ty), ③ Hraj sám (kytara mlčí, bicí a basa hrají dál).
- **Levá ruka – hmaty** (v kódu „sazba“) = jakými hmaty kolečko zahraješ: otevřené akordy, barré E/A, shell chords, trojzvuky nahoře, barvy 6 a 9, bas + akord, dvojhmaty a shuffle, drop 2. Vybírá se v řádku Levá ruka nebo klávesou **A** (Shift+A zpět).
- **Pravá ruka – rytmus** = co dělá pravá ruka: úhozy (↓ ↑ ×), boom-chick, valčík, polka, Travis, arpeggio p-i-m-a, Freddie Green, charleston, bossa, reggae, funk, shuffle. Nabízí se jen rytmy, které sedí do taktu kolečka. Klávesa **R** (Shift+R zpět).
- Obě volby si aplikace pamatuje pro každé kolečko. Tlačítko **groove k rytmu** nabídne bicí a basu, které k rytmu patří (nic se nepřepne samo).
- **Levá a pravá ruka vedle sebe**: vlevo volba hmatů s diagramem a hmatníkem, vpravo volba rytmu s mřížkou a tabulaturou (na úzké obrazovce pod sebou).
- **Mapa kolečka**: diagram hmatu pro každý akord. Aktuální je orámovaný, další se před změnou označí a odpočítá „za 2 → za 1“. U dalšího hmatu jsou zeleným kroužkem označené tóny, které zůstávají.
- **Velký diagram a hmatník**: aktuální hmat s intervaly (klávesou **L** názvy tónů). Na hmatníku jsou šedě ostatní tóny tóniny, takže je vidět, že hmat je výsek stupnice. Při odpočtu se ukážou i tóny dalšího hmatu (prázdný čárkovaný kroužek) a šipka, kam vede citlivý tón nebo septima.
- **Mřížka rytmu** nad tabulaturou: doby, ↓ ↑ × B A p i m a (legenda značek je u názvu rytmu), přízvuky podtržené; během hraní je hraný krok invertovaný.
- **Wiki** (W): hmaty v kolečku, u každé sazby proč funguje a cvičení, u rytmů rada a doporučený groove. U shell chords odkaz do Sólování na „Linku vodicích tónů“ – horní hlasy shellů jsou tytéž tóny 3 a 7.
- **Doprovod kytarou v Sólování**: v hlavičce Sólování přepínač *Doprovod: klávesy / kytara*. Kytara pak hraje sazbu a rytmus vybrané pro kolečko v Doprovodu. Hlasitost kytary řídí posuvník *Akordy* v nabídce *mix* nahoře.

## Přehrávání: pruh dole

Všechno přehrávání je v jednom pruhu dole, který je vidět pořád, i když jsi odscrollovaný u licků. Odpovídá na tři otázky:

- **▶ / ■**: spustit, zastavit. ■ (i Esc) zastaví vždycky všechno.
- **Hraje**: vypínače **Kapela** (bicí, basa, akordy) a **Lick** (vybraný lick, jen v Sólování). Jde zapnout jedno, druhé nebo obojí. Samotný lick hraje s tichým pulsem.
- **Opakovat**: **Celé kolečko**, **Takt** (hraný takt), **Akord** (všechny takty, kde stojí hraný akord) nebo **Lick** (takty, přes které vede lick, i s předtaktím). Když hraje lick a smyčka je na takt nebo akord, roztáhne se, aby se lick vešel.

Pod tím je malá mapa kolečka se smyčkou (klik = skok na takt; smyčka na takt/akord se přesune s ním) a věta, co se po ▶ stane, například „Hraje kapela + lick … · dokola takty 5–6 (E7 → Am)“. Všechno jde přepínat za chodu: změna platí od dalšího taktu a hudba se nezastaví. Lick zazní v každém kole smyčky na svém místě. Tempo a odpočet jsou taky v pruhu.

## Klávesy

| Klávesa | Akce |
|---|---|
| Mezerník | přehrát / zastavit (groovebox, na záložce Metronom metronom) |
| Esc | zastavit vše |
| A / Shift+A | další / předchozí přístup (v Doprovodu sazba) |
| R / Shift+R | další / předchozí rytmus (Doprovod) |
| K | kapela zapnout / vypnout |
| P | lick zapnout / ztlumit |
| F | smyčka na hraný takt / zpět celé kolečko |
| O | další volba smyčky (kolečko → takt → akord → lick) |
| W | wiki ke kolečku |
| ← → | posunout okno ruky (ve všech pruzích) |
| L | popisky: intervaly k akordu / tóny / intervaly ke zdroji |
| ↑ ↓ | tempo ±1 (se Shiftem ±5) |
| [ ] | tónina o půltón dolů / nahoru |
| T | tap tempo |
| 1 2 3 4 | záložky Sólování / Doprovod / Ladička / Metronom |

## Přidávání obsahu

Veškerý obsah je v `js/data/`. Popis formátu je vždy v komentáři na začátku souboru.

- `progressions.js`: kolečka.
  - Akordy se zapisují ve stupních (`I7`, `ii7`, `bVII`, `V7b9`, `vii°`, `I+`…) a transponují se do zvolené tóniny.
  - `style: 'blues'` označí blues, kde je každý akord dominantní septakord.
- `approaches.js`: přístupy.
  - Každý má 1–3 pruhy. Pruh je buď pevný zdroj (`'scale:minorPentatonic@iii'` = mollová pentatonika od 3. stupně tóniny, `'pair:V+vi'` = dvojice kvintakordů, v linkách tóny 1–3 a 4–6), nebo zdroj podle akordu (`follow: 'third'` = od tercie, `'halfWhole'` = zmenšená od kořene).
  - Pruh platí přes akordy dané funkce (`fn: ['T']` tónika, `'S'` subdominanta, `'D'` dominanta).
  - `licks: { T: [...], N: [...], '*': [...], cycle: [...] }` určuje, které licky patří ke kterému pruhu. `'*'` platí pro každý pruh, `cycle` pro linku přes celé kolečko.
- `wiki.js`: wiki ke kolečkům. Obsahuje pocit, pořadí přístupů, poznámky a cvičení.
  - V textech fungují tokeny `{iii}`, `{ii.r}`, `{V7.3}`, `{lane:T}` a `{ex:third}`. Přizpůsobí se tónině.
- `scales.js`, `arpeggios.js`: intervaly od kořene. Symetrické stupnice mají `symmetric: 3` (o kolik pražců se dají posouvat).
- `licks.js`: licky dvou druhů.
  - **Tabulatura** (`notes`) relativně ke kořeni pruhu.
    - `symmetric: 3` = lick jde posouvat o malé tercie.
    - `when: ['minor', 'blues']` = jen v těchto kolečkách.
  - **Linka** (`line`) zapsaná vůči zdroji pruhu, třeba `'1:.5 3:.5 2:1 | L:2~'`.
    - Číslo je n-tý tón zdroje.
    - `t` je cílový tón hraného akordu, `L` cílový tón dalšího akordu.
    - `c9`, `c6` jsou barvy akordu.
    - `> <` je krok po zdroji, `s+ x-` obal, `w` chůze k dalšímu tónu.
    - `&3`, `&6` přidá druhý hlas.
    - `|` označuje změnu akordu.

    Úplný popis je v `js/teaching/line.js`. `each: true` = buňka se hraje přes každý akord, `change: true` = lick dopadá za změnou.
- `grooves.js`: bicí, rytmus akordů a basová linka jako řetězce kroků.
- `voicings.js`: sazby doprovodu – jak se hmat staví (`build`), tvary jako `'x 1 5 7 3 x'` (struna 6 → 1, čísla = tóny akordu), váhy pohybu ruky a hlasů, `why` a `try` s tokeny. Tabulka otevřených hmatů `OPEN` a barevných akordů `COLOR_TYPES`.
- `rhythms.js`: rytmy pravé ruky jako řetězce kroků (`'^D. DU .U DU'`): `D U` úhozy, `X` tlumený, `B A` bas a střídavý bas, `p i m a` prsty, `^` přízvuk, `[pa]` naráz. Každý rytmus má takt, feel (straight/swing/shuffle), styly a doporučený `groove`.
- `comp-wiki.js`: wiki doprovodu ke kolečkům – `feel`, pořadí `sazby` a `rhythms` (první = výchozí), `notes` a `try` k sazbám, `rhythmNotes` k rytmům.

Logika doprovodu je v `js/comp/`: `voicing-engine.js` (hmaty a výběr s nejmenším pohybem ruky), `strum.js` (rytmus → události s časem a strunami), `comp-plan.js` (volba sazby a rytmu, časování v grooveboxu, režimy, odpočet). Zvuk kytary je v `js/audio/guitar.js`.

Po úpravě obnov stránku. Chyby v datech se vypíšou do konzole prohlížeče a kontrolu dat spouští i testy.

## Testy

```sh
node --test tests/*.test.js
```

Testy pokrývají:

- hudební teorii: pravopis akordů ve všech tóninách, voicing;
- výpočet poloh na hmatníku a ukotvení licků;
- detekci výšky tónu pro ladičku (±1 cent);
- kontrolu obsahu;
- doprovod: hmaty sazeb, rytmy, plánování událostí přes takt / půltakt / 3/4 / 2/4, režimy a pamatování volby.

## Nasazení na GitHub Pages

1. Nahraj složku do repozitáře.
2. V nastavení repozitáře otevři Pages a vyber Deploy from branch, větev `main`, složku `/ (root)`.

Cesty jsou relativní a soubor `.nojekyll` je přiložený.
