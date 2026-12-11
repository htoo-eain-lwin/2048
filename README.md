# Astro Compare · ဗေဒင် နှိုင်းယှဉ်

One birthday, five traditions, side by side:

| System | What it calculates |
|---|---|
| **Myanmar Mahabote (မဟာဘုတ်)** | Myanmar Era year, weekday sign (incl. Rahu), Mahabote house, Nakhat, name letters, Graha periods |
| **Chinese Zodiac + BaZi** | Animal & element by Lunar New Year, Four Pillars by solar terms, Day Master, element balance, Tai Sui relations |
| **Western** | Sun, Moon, Rising and planets from real astronomical positions; Jupiter/Saturn transits |
| **Vedic (Jyotish)** | Sidereal Moon sign, Nakshatra & pada, Lagna, Vimshottari Dasha, Sade Sati, Guna Milan (36 points) |
| **Numerology** | Life Path, Expression, Soul Urge, Personal Year |

Each person gets:

- **Overview**: every system's reading, plus the traits several traditions agree on.
- **Year Pulse**: the coming new year and the years before it (3, 5 or 7 years), scored by every system on one heat map, with consensus and agreement.
- **Compatibility**: enter a second person to compare the two of you in all five systems.
- **Deep Dive**: Mahabote charts, BaZi pillars, Dasha timelines and more.

There are no accounts and no database. Everything runs in the browser, and the whole state lives in the URL, so results can be shared as a link.

## Run locally

```sh
npm start        # python3 -m http.server 8000 → http://localhost:8000
npm test         # node --test (Node 20+)
```

## Host on GitHub Pages

The site is static files with no build step.

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set the source to **Deploy from a branch**.
3. Pick the branch that holds this code and the `/ (root)` folder, then click **Save**.

The site appears at `https://<user>.github.io/<repo>/`.

## Architecture

```
assets/js/
  core/
    birth.js       BirthData adapter: raw form input → UTC instant, JDN, weekday (all time-zone logic)
    astro.js       Adapter over astronomy-engine (the only file that touches the ephemeris)
    calendars.js   Myanmar Thingyan, Lunar New Year table, sexagenary cycle
    zodiac.js      12 signs shared by Western & Vedic
    system.js      defineSystem() contract + registry, Score bands, trait vocabulary
    analysis.js    Cross-system reports (year pulse, consensus traits, compatibility)
  systems/         One file per tradition. Each calls defineSystem({ natal, year, match })
  ui/              html`` templating, URL state, SVG icons/rings/wheel, pure view functions
  main.js          Controller
assets/vendor/     astronomy-engine 2.1.19 (MIT)
tests/             Fixture tests against reference libraries
```

**Adding a sixth system**: create `assets/js/systems/<name>.js` that calls `defineSystem({ id, name, natal, year, match, ... })` and import it in `systems/index.js`. The overview, heat map, compatibility and methods views pick it up with no UI changes.

## Accuracy notes

- The Mahabote house formula `(ME − weekday) mod 7` matches the `mycal` reference library on every date tested. Myanmar New Year follows Dr. Yan Naing Aye's algorithm and rounds to the civil day, which gives Apr 17, 2024.
- BaZi pillars matched `lunar-javascript` on 3,000 random births. Lunar New Year dates cover 1900–2100.
- The ascendant matches a brute-force horizon solve to within 0.03°.
- Without a birth time, the app flags anything that depends on the time (Moon sign changes, Nakshatra, Rising/Lagna, hour pillar, Wednesday vs Rahu) instead of guessing.
- The 0–100 scores are this app's own translation of each tradition's favourable and challenging indications, made so the systems can be compared. Astrology is a cultural practice, so treat the results as entertainment and reflection.
