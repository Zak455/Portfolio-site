# Konkan Creative: artwork sources

Sources for the invented brands on konkancreative.vercel.app (Café Vodem, Katre Bakery, Casa Zaiu)
and the four short "How it works" films. Not published; the finished files are in `konkan-creative/assets/`.

- `art/`: every menu, sign, bag, poster and concept website as an HTML page. `shot.py` turns them into
  PNGs (`name:width:height:scale:out`, height 0 for the full page). `f-*.html` are the films;
  `frames.py` renders their frames, ffmpeg joins them.
- `mockups/`: Blender 4.2 scenes. `scenes.py -- 1 160 room` renders one still, `base.py` renders the
  laptop and phone with blank screens, `comp.py` puts the scrolling pages on those screens.
  Before running, replace `WORK/` with a folder holding `art/` and `bl/`, and `REPO/` with this repository.
- The phone is an iPhone Pro shell built in `lib.py` (`iphone()`); its corner curve, border and proportions
  were measured from a front-on iPhone Pro picture. `f-web.html` uses the same numbers for its flat phone.
- Order: `shot.py` (concept sites and `status.html`), `prep.py`, `base.py` (set `KEYS=vzs` and `KEYS=kpog` to run
  two halves at once), `comp.py --still v k z s p o g` to check, then `comp.py` without `--still` for the videos.
- After replacing a `site-*` or `how-*` file, raise its `?v=` number in `index.html` and `main.js`.
