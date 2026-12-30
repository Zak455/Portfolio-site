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
