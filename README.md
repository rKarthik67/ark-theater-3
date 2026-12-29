# ARK Play — cinejoy-style UI

Static TMDB discovery site whose layout and visual style follow cinejoy.pk:
floating glass pill nav, blurred ambient background, full-height hero carousel with title logos,
provider tiles, Top 10 row, hover poster cards and a mobile bottom nav.

- **Play** opens the title's official YouTube trailer.
- **Where to watch** lists licensed streaming, rent and buy providers (TMDB/JustWatch) for your region.
- **My List** is ARK Theater's watchlist (`watchlist.js`, `sharedwatchlist.js`), copied unchanged:
  same localStorage keys, tabs (incl. anime), search, sort, export/import/clear and pairing-code cross-device sync.
- **Settings** (`#/settings`, gear icon), laid out like cinejoy's (tab strip + section cards):
  - *Account*: ARK shared-watchlist pairing (create/join code, sync now, unlink).
  - *Appearance* (cinejoy): Theme (Default, Surface, Aero, Blue, Teal, Forest, Mocha, Red, Pink, Dark, AMOLED, Custom colour),
    Episode View (Carousel/Grid), Detail View (Page/Modal), Use Image Logos, Trailers (muted background trailer on detail),
    Spoiler-Free Mode, Reduce Motion. Stored in `localStorage.cj_prefs`.
  - *Font & Accent* (ARK): 26 app fonts (`fonts.js`), 13 accent gradients (`theme.js`).
  - *Playback* (cinejoy, for the trailer player): Autoplay, Auto Subtitles, subtitle language.
  - *Data* (ARK): TMDB API key (`ark_tmdb_key`), streaming region.
