// Konkan Creative: small interactions, no dependencies.
(function () {
  'use strict';
  window.__ready = true;

  // ── WhatsApp ───────────────────────────────────────────────────────────
  // Put your WhatsApp number here, with country code and no + or spaces,
  // e.g. '919876543210'. While it is empty, the quote form and chat buttons
  // use email and the floating WhatsApp button stays hidden.
  var WHATSAPP = '';
  var EMAIL = 'fuzailgfx@gmail.com';

  var d = document, root = d.documentElement;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var motionOn = function () { return root.classList.contains('motion'); };
  var waLink = function (text) { return 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(text); };

  if (WHATSAPP) {
    $$('.js-wa').forEach(function (a) {
      a.href = waLink((a.getAttribute('data-wa-text') || 'Hi Fuzail') + ' ');
      a.target = '_blank'; a.rel = 'noopener';
      a.classList.add('is-wa');
      var l = $('.js-wa-label', a);
      if (l) l.textContent = a.getAttribute('data-wa-label') || 'Chat on WhatsApp';
      if (a.classList.contains('wa-float')) a.setAttribute('aria-label', 'Chat on WhatsApp');
    });
  }

  // ── Menu ───────────────────────────────────────────────────────────────
  var btn = $('[data-menu-btn]'), menu = $('[data-menu]'), lab = $('[data-menu-label]');
  function setMenu(open) {
    btn.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    lab.textContent = open ? 'Close menu' : 'Open menu';
  }
  btn.addEventListener('click', function () { setMenu(btn.getAttribute('aria-expanded') !== 'true'); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { setMenu(false); btn.focus(); } });
  d.addEventListener('click', function (e) { if (!e.target.closest('.nav-pill')) setMenu(false); });

  // ── Ticker: a second copy makes the loop seamless ──────────────────────
  $$('[data-loop]').forEach(function (t) {
    var html = t.innerHTML;
    for (var n = 0; n < 3; n++) t.insertAdjacentHTML('beforeend', html);
    $$(':scope > *', t).slice(t.children.length / 4).forEach(function (el) { el.setAttribute('aria-hidden', 'true'); });
  });

  // ── Fade-ins, films, and pausing art that is off screen ────────────────
  var fades = $$('[data-fade]'), films = $$('video[data-src]');
  function film(v, on) {
    if (on && motionOn()) {
      if (!v.src) v.src = v.getAttribute('data-src');
      var p = v.play(); if (p) p.catch(function () {});
    } else v.pause();
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    fades.forEach(function (f) { io.observe(f); });
    var vo = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target._seen = e.isIntersecting; film(e.target, e.isIntersecting); }); }, { threshold: 0.35 });
    films.forEach(function (v) { vo.observe(v); });
    var ao = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-away', !e.isIntersecting); }); });
    $$('.hero-art, .panel-art, .cta').forEach(function (a) { ao.observe(a); });
  } else fades.forEach(function (f) { f.classList.add('is-in'); });

  // ── Slideshows ─────────────────────────────────────────────────────────
  // The row scrolls by itself; this adds arrows, dots and a slow auto-advance
  // that stops for good once someone uses the slideshow.
  var shows = $$('[data-slider]').map(function (s) {
    var row = $('.slides', s), items = $$('.slide', row), dots = $('[data-dots]', s), now = -1, timer = 0, o = { seen: false, used: false };
    function left(i) { return items[i].offsetLeft - items[0].offsetLeft; }
    function mark() {
      var best = 0, d0 = Infinity;
      items.forEach(function (it, i) { var x = Math.abs(left(i) - row.scrollLeft); if (x < d0) { d0 = x; best = i; } });
      if (best === now) return;
      now = best;
      items.forEach(function (it, i) { it.classList.toggle('is-on', i === now); });
      $$('button', dots).forEach(function (b, i) { if (i === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
    function go(i) {
      i = (i + items.length) % items.length;
      row.scrollTo({ left: left(i), behavior: motionOn() ? 'smooth' : 'auto' });
    }
    o.play = function () {
      clearInterval(timer); timer = 0;
      if (o.seen && !o.used && motionOn()) timer = setInterval(function () { if (!d.hidden && !s.matches(':hover, :focus-within')) go(now + 1); }, 6500);
    };
    function use(i) { o.used = true; o.play(); if (i !== undefined) go(i); }
    items.forEach(function (it, i) {
      var b = d.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', 'Slide ' + (i + 1) + ' of ' + items.length);
      b.addEventListener('click', function () { use(i); });
      dots.appendChild(b);
    });
    $('.sl-nav', s).hidden = false;
    $('[data-prev]', s).addEventListener('click', function () { use(now - 1); });
    $('[data-next]', s).addEventListener('click', function () { use(now + 1); });
    row.addEventListener('pointerdown', function () { use(); });
    row.addEventListener('wheel', function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) use(); }, { passive: true });
    row.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); use(now + (e.key === 'ArrowRight' ? 1 : -1)); } });
    row.addEventListener('scroll', function () { requestAnimationFrame(mark); }, { passive: true });
    window.addEventListener('resize', function () { row.scrollLeft = left(now); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { o.seen = es[es.length - 1].isIntersecting; o.play(); }, { threshold: 0.5 }).observe(row);
    mark();
    return o;
  });

  // ── How it works: four films, one after the other ──────────────────────
  var how = $('[data-how]'), hv = $('[data-how-video]'), hb = $('[data-how-play]'), tabs = $$('[data-how-tab]'), hi = 0, hseen = false, hstop = false;
  function hsrc() { var k = tabs[hi].getAttribute('data-how-tab'); if (hv.getAttribute('data-k') !== k || !hv.src) { hv.setAttribute('data-k', k); hv.poster = '/assets/img/how-' + k + '.webp?v=2'; hv.src = '/assets/video/how-' + k + '.mp4?v=2'; } }
  function hplay() { hsrc(); var p = hv.play(); if (p) p.catch(function () {}); }
  function hset(i) {
    hi = (i + tabs.length) % tabs.length;
    tabs.forEach(function (t, n) { t.setAttribute('aria-pressed', String(n === hi)); $('i', t).style.transform = ''; });
    hv.setAttribute('aria-label', $('b', tabs[hi]).textContent + ', silent film with captions');
  }
  function hauto() { if (hseen && !hstop && motionOn()) hplay(); else if (!hseen || !motionOn()) hv.pause(); }
  tabs.forEach(function (t, n) { t.addEventListener('click', function () { hstop = false; hset(n); hv.removeAttribute('data-k'); hplay(); }); });
  hb.addEventListener('click', function () { if (hv.paused) { hstop = false; hplay(); } else { hstop = true; hv.pause(); } });
  ['play', 'pause'].forEach(function (n) { hv.addEventListener(n, function () { how.classList.toggle('is-playing', !hv.paused); hb.setAttribute('aria-label', hv.paused ? 'Play the film' : 'Pause the film'); }); });
  hv.addEventListener('timeupdate', function () { if (hv.duration) $('i', tabs[hi]).style.transform = 'scaleX(' + hv.currentTime / hv.duration + ')'; });
  hv.addEventListener('ended', function () { hset(hi + 1); if (motionOn() && hseen) hplay(); else hsrc(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { hseen = es[es.length - 1].isIntersecting; hauto(); }, { threshold: 0.4 }).observe($('.how-stage', how));

  // ── Film player: opens the full film with sound ────────────────────────
  var pl = $('#player'), pv = $('[data-player-v]');
  if (pl && pl.showModal) {
    $$('[data-film]').forEach(function (a) {
      a.setAttribute('aria-haspopup', 'dialog');
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        $('[data-player-t]').textContent = $('h3', a).textContent;
        pv.poster = $('video', a).getAttribute('poster'); pv.src = a.href;
        pl.showModal(); var p = pv.play(); if (p) p.catch(function () {});
      });
    });
    pl.addEventListener('close', function () { pv.pause(); pv.removeAttribute('src'); pv.load(); });
    pl.addEventListener('click', function (e) { if (e.target === pl) pl.close(); });
    $('[data-player-close]').addEventListener('click', function () { pl.close(); });
  }

  // ── Scroll: statement lights up, wall rows drift ───────────────────────
  var scrub = $('[data-scrub]'), wall = $('[data-wall]'), words = [], ticking = false;
  scrub.innerHTML = scrub.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
  words = $$('.w', scrub);
  function frame() {
    ticking = false;
    if (!motionOn()) return;
    var vh = window.innerHeight, r = scrub.getBoundingClientRect();
    var lit = Math.round(Math.min(1, Math.max(0, (vh * 0.88 - r.top) / (r.height + vh * 0.28))) * words.length);
    words.forEach(function (w, i) { w.classList.toggle('is-lit', i < lit); });
    var b = wall.getBoundingClientRect();
    if (b.bottom > -200 && b.top < vh + 200) wall.style.setProperty('--s', ((vh / 2 - (b.top + b.height / 2)) * Math.min(0.28, window.innerWidth / 5000)).toFixed(1));
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
  frame();

  // ── Motion switch ──────────────────────────────────────────────────────
  var mt = $('[data-motion-toggle]'), ms = $('[data-motion-state]');
  function sync() { mt.setAttribute('aria-pressed', String(motionOn())); ms.textContent = motionOn() ? 'On' : 'Off'; }
  sync();
  mt.addEventListener('click', function () {
    var on = !motionOn();
    try { localStorage.setItem('kc-motion', on ? 'on' : 'off'); } catch (e) {}
    root.classList.toggle('motion', on && !reduced.matches);
    fades.forEach(function (f) { f.classList.add('is-in'); });
    films.forEach(function (v) { film(v, v._seen); });
    shows.forEach(function (s) { s.play(); }); hauto();
    sync(); frame();
  });

  // ── Goa time and year ──────────────────────────────────────────────────
  $('[data-year]').textContent = new Date().getFullYear();
  var clock = $('[data-clock]');
  function tick() {
    try { clock.textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date()) + ' IST'; } catch (e) {}
  }
  tick(); setInterval(tick, 30000);

  // ── Quote form ─────────────────────────────────────────────────────────
  var dlg = $('#quote'), form = $('[data-quote]');
  if (!dlg || !dlg.showModal) return; // links stay plain email links
  var steps = $$('[data-step]', form), at = 0;
  var next = $('[data-q-next]'), back = $('[data-q-back]'), err = $('[data-q-err]'), after = $('[data-q-after]');
  if (WHATSAPP) $('[data-q-send-hint]').textContent = 'This opens WhatsApp with everything filled in. Nothing goes out until you press send there.';

  function show(i, focus) {
    at = i;
    steps.forEach(function (s, n) { s.hidden = n !== i; });
    $('[data-q-bar]').style.transform = 'scaleX(' + (i + 1) / steps.length + ')';
    $('[data-q-count]').textContent = (i + 1) + ' of ' + steps.length;
    back.hidden = i === 0; err.textContent = ''; after.hidden = true;
    next.textContent = i === steps.length - 1 ? (WHATSAPP ? 'Open WhatsApp' : 'Open my email') : 'Continue';
    dlg.scrollTop = 0;
    if (focus) $('legend', steps[i]).focus();
  }
  function open(need) {
    if (need) $$('[name=need]', form).forEach(function (c) { c.checked = c.value === need; });
    setMenu(false); show(0);
    if (!dlg.open) dlg.showModal();
    $('legend', steps[0]).focus();
  }
  function message() {
    var f = new FormData(form), v = function (k) { return String(f.get(k) || '').trim(); };
    var lines = ['Hi Fuzail, I’d like a quote.', '', 'I need: ' + f.getAll('need').join(', '), 'I have: ' + v('start'), 'Business type: ' + v('place'), 'Needed: ' + v('when')];
    if (v('business')) lines.push('Business: ' + v('business'));
    if (v('notes')) lines.push('', v('notes'));
    lines.push('', v('name'));
    return lines.join('\n');
  }
  $$('.js-quote').forEach(function (a) {
    a.setAttribute('aria-haspopup', 'dialog');
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); open(a.getAttribute('data-need'));
    });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var s = steps[at], key = s.getAttribute('data-step');
    if (key !== 'you') {
      if (!$('input:checked', s)) { err.textContent = key === 'need' ? 'Choose at least one to continue.' : 'Choose one to continue.'; return; }
      show(at + 1, true); return;
    }
    var name = form.elements.name;
    if (!name.value.trim()) { err.textContent = 'Add your name so I know who to reply to.'; name.focus(); return; }
    err.textContent = '';
    var text = message();
    if (WHATSAPP) window.open(waLink(text), '_blank', 'noopener');
    else {
      window.location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Quote: ' + new FormData(form).getAll('need').join(', ')) + '&body=' + encodeURIComponent(text.replace(/\n/g, '\r\n'));
      after.hidden = false;
    }
  });
  back.addEventListener('click', function () { show(at - 1, true); });
  $('[data-q-close]').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  $('[data-q-copy]').addEventListener('click', function (e) {
    var b = e.currentTarget, done = function (t) { b.textContent = t; setTimeout(function () { b.textContent = 'Copy the message'; }, 2500); };
    if (navigator.clipboard) navigator.clipboard.writeText(message()).then(function () { done('Copied'); }, function () { done('Copying was blocked'); });
    else done('Copying was blocked');
  });
  if (location.hash === '#quote') open();
})();
