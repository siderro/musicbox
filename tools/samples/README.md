# Převod vzorků

`build.mjs` udělá z velkých zdrojových knihoven (FLAC/WAV, desítky až stovky MB) malé sady pro web v `samples/<nástroj>/`: vybrané vrstvy, zkrácené, AAC `.m4a`, `map.json` pro `js/audio/sampler.js`. Zdroje nejsou v repu.

Potřeba: Node, ffmpeg (s AAC), `bsdtar` (macOS má, rozbalí .7z).

## Stažení zdrojů

```sh
SRC=~/musicbox-src   # libovolná složka mimo repo
mkdir -p $SRC/drums $SRC/swag/notes

# MuldjordKit (CC-BY 4.0), 157 MB
curl -L -o $SRC/drums/kit.7z https://github.com/freepats/muldjordkit/releases/download/2020-10-18/MuldjordKit-SFZ+FLAC-20201018.7z
(cd $SRC/drums && bsdtar xf kit.7z && rm kit.7z)

# Swagbass (CC0) – jen potřebné tóny, vrstvy p/f/fff, střídání 1 a 2 (~45 MB)
for p in a2 c3 eb3 gb3 a3 c4 eb4 gb4 a4 c5; do for v in p f fff; do for r in 1 2; do
  curl -sL -o $SRC/swag/notes/${p}_${v}_rr$r.wav https://raw.githubusercontent.com/sfzinstruments/karoryfer.swagbass/master/notes/${p}_${v}_rr$r.wav
done; done; done
curl -sL -o $SRC/swag/LICENSE https://raw.githubusercontent.com/sfzinstruments/karoryfer.swagbass/master/LICENSE
```

## Rhodes (jRhodes3d, CC-BY 4.0, ~14 MB)

```sh
mkdir -p $SRC/rhodes
for n in A_045__A2 A_050__D3 A_055__G3 A_059__B3 A_062__D4 A_065__F4 A_071__B4 A_076__E5; do for v in 1 2 3 4 5; do
  curl -sfL -o $SRC/rhodes/${n}_$v.flac https://raw.githubusercontent.com/sfzinstruments/jlearman.jRhodes3d/master/jRhodes3d-mono/${n}_$v.flac || true
done; done   # B4 a E5 nemají vrstvu 3
curl -sL -o $SRC/rhodes/LICENSE https://raw.githubusercontent.com/sfzinstruments/jlearman.jRhodes3d/master/LICENSE
```

## Akustická kytara (FreePats FSS Steel String, GPL s výjimkou, 13 MB)

```sh
mkdir -p $SRC/steel
curl -L https://freepats.zenvoid.org/Guitar/FSS-SteelStringGuitar/FSS-SteelStringGuitar-SFZ-20200521.tar.xz | tar xJ -C $SRC/steel
```

## Elektrická kytara pro sólo (Karoryfer Emilyguitar, CC0, ~75 MB)

```sh
mkdir -p $SRC/emily/notes
for p in e2 gb2 a2 c3 eb3 gb3 a3 c4 eb4 gb4 a4 c5 eb5 gb5 a5 c6 d6; do for v in p mp mf f; do for r in 1 2; do
  curl -sL -o $SRC/emily/notes/${p}_${v}_rr$r.wav https://raw.githubusercontent.com/sfzinstruments/karoryfer.emilyguitar/master/notes/${p}_${v}_rr$r.wav
done; done; done
curl -sL -o $SRC/emily/LICENSE https://raw.githubusercontent.com/sfzinstruments/karoryfer.emilyguitar/master/LICENSE
```

## Hra bubeníků (Groove MIDI Dataset, CC-BY 4.0, 3 MB)

```sh
curl -L -o $SRC/gmd.zip https://storage.googleapis.com/magentadata/datasets/groove/groove-v1.0.0-midionly.zip
(cd $SRC && unzip -q gmd.zip && rm gmd.zip)
node tools/samples/drummers.mjs $SRC/groove      # → samples/drummers/<groove>.json
```

Výběr nahrávek pro každý groove je v `PICKS` v `drummers.mjs`.

## Převod

```sh
node tools/samples/build.mjs $SRC                 # všechny nástroje
node tools/samples/build.mjs $SRC bass-swag       # jen jeden
```

Nový nástroj = nová funkce v `INSTRUMENTS` (výběr souborů a vrstev) a řádek v `samples/CREDITS.md`. Bere se jen licence, která dovoluje veřejné repo: CC0, CC-BY (ne CC-BY-SA).
