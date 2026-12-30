# Konkan Creative

Second site: the design studio of Fuzail Khan, aimed at restaurants, cafés and local
businesses in Goa. It shows everything he makes: menus, signs, websites, apps, films, games.
New work on the portfolio should be added here too. Plain static HTML/CSS/JS, no build.

- `index.html`: all page content, including the drawn scenes (inline SVG) and the quote form
- `assets/style.css`: palette tokens at the top (near-black, turmeric, laterite red, sea teal)
- `assets/main.js`: set `WHATSAPP` to your number (country code, no + or spaces) and the quote
  form and chat buttons open WhatsApp; while empty they open an email. Nothing is stored.
- `assets/img/`: photo, work images (`w-*`), concept mockups (`c-*`), video covers (`site-*`, `how-*`)
  and the link-preview image
- `assets/video/`: laptop mockups (`site-*`), the four "How it works" films (`how-*`) and short silent
  loops of real films. Full films with sound play from the portfolio site.
- Add a slide: copy an `li.slide` inside any `data-slider`; arrows and dots are added by the script
- Café Vodem, Katre Bakery and Casa Zaiu are invented and must stay labelled "Concept".
  Their artwork sources are in `design-src/konkan/`
- Websites, explainer videos, social posts and apps have no fixed price yet
- Add `#quote` to the address to open the quote form straight away

Earlier versions: `d96edad` (dark, before the slideshows) and `7905a63` (cream).

Deployed as its own Vercel project with Root Directory `konkan-creative`.
