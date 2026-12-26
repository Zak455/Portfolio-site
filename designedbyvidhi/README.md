# DesignedByVidhi · portfolio of Vidhi Halarnkar

A static, single-page portfolio with a printable CV, built without a framework or a build step.

```
index.html               the portfolio (hero, work, posters, about, skills pit, journey, FAQ, contact)
cv/index.html            the CV as a web page, laid out for one A4 sheet
cv/ats/index.html        the same CV in one plain column, for applicant tracking systems
404.html                 shown for any address that does not exist
robots.txt, sitemap.xml  for search engines (add new pages to the sitemap)
vercel.json              clean URLs, image caching and security headers
assets/css/style.css     design tokens at the top, then each section
assets/js/main.js        all motion (bouncing letters, stickers, cursor, physics, confetti)
assets/img/              photo (480 / 900 px WebP), social image, favicon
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
| Choose which posters show first | Add or remove `data-top` on the `.wall-item` entries in `index.html` (nine fit the grid best); the rest sit behind "Show all" |
| Change the link preview picture | Replace `assets/img/share-card.jpg` (1200 × 630, under 300 KB) and give it a new file name, because WhatsApp remembers old previews |
| Change skills in the throwable pit | Edit the `<li class="chip-x …">` list in the `#pit` section |
| Update the CV | Edit `cv/index.html` and `cv/ats/index.html`, then regenerate both PDFs (below) |
| Change the FAQ | Edit the `<details class="faq-item">` list in the `#faq` section |
| Change the WhatsApp number or first message | Edit the three `wa.me` links and the `tel:` link in `index.html` (contact section, footer list and `.wa-fab` button) |
| Turn motion off by default | Visitors can switch it off in the footer; it is already off for anyone with reduced motion set |

## Regenerate the CV PDFs

With the preview server running (each must stay one page):

```bash
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --no-pdf-header-footer --virtual-time-budget=6000 --print-to-pdf="assets/cv/Vidhi-Halarnkar-CV.pdf" http://localhost:4180/cv/
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --no-pdf-header-footer --virtual-time-budget=6000 --print-to-pdf="assets/cv/Vidhi-Halarnkar-CV-ATS.pdf" http://localhost:4180/cv/ats/
```

Motion uses Matter.js 0.19.0 (cdnjs) for the skills pit; everything else is plain CSS and JS.
