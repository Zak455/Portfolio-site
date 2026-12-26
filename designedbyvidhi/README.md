# DesignedByVidhi · portfolio of Vidhi Halarnkar

A static, single-page portfolio with a printable CV, built without a framework or a build step.

```
index.html               the portfolio (hero, Bouncing Buddies, freelance print work, concept work by type, skills, about, contact)
cv/index.html            the CV as a web page, laid out for one A4 sheet
cv/ats/index.html        the same CV in one plain column, for applicant tracking systems
404.html                 shown for any address that does not exist
robots.txt, sitemap.xml  for search engines (add new pages to the sitemap)
vercel.json              clean URLs, image caching and security headers
assets/css/style.css     design tokens at the top, then each section
assets/js/main.js        all motion (bouncing letters, skills physics, confetti) and the design viewer
assets/img/              sticker hero photo, original photo, social image, favicon
assets/fonts/            Bagel Fat One (headlines) and Figtree (text), hosted here, both open licence (OFL)
assets/cv/               Vidhi-Halarnkar-CV.pdf and Vidhi-Halarnkar-CV-ATS.pdf (generated from the two CV pages)
serve.mjs                local preview server
```

## Preview

```bash
node serve.mjs   # http://localhost:4180
```

## Common edits

| I want to… | Do this |
| --- | --- |
| Choose which work shows first | Swap `<button class="poster">` entries between the three `.wall-block` groups (Ads, Event promotions, Social posts and offers) and `.wall-rest` in `index.html`. If shapes differ, update that block’s `--two` / `--three` column widths, which come from the posters’ width ÷ height |
| Change the link preview picture | Replace `assets/img/share-card-4.jpg` (1200 × 630, under 300 KB) and give it a new file name, because WhatsApp remembers old previews |
| Change skills in the throwable pit | Edit the `<li class="chip …">` list in the `#skills` section |
| Update the CV | Edit `cv/index.html` and `cv/ats/index.html`, then regenerate both PDFs (below) |
| Change the short answers | Edit the `#about` section |
| Change the WhatsApp number or first message | Edit the three `wa.me` links and the `tel:` link in `index.html` (hero button, contact section and `.wa-fab` button) |
| Turn motion off by default | Visitors can switch it off in the footer; it is already off for anyone with reduced motion set |

## Regenerate the CV PDFs

With the preview server running (each must stay one page):

```bash
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --no-pdf-header-footer --virtual-time-budget=6000 --print-to-pdf="assets/cv/Vidhi-Halarnkar-CV.pdf" http://localhost:4180/cv/
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --no-pdf-header-footer --virtual-time-budget=6000 --print-to-pdf="assets/cv/Vidhi-Halarnkar-CV-ATS.pdf" http://localhost:4180/cv/ats/
```

Motion uses Matter.js 0.19.0 (MIT, hosted here as `assets/js/matter.min.js`) for the skills pit; everything else is plain CSS and JS.
