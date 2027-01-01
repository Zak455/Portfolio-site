// Navigation, small interactions and gentle fade-ins. No dependencies.
(function () {
  'use strict';
  window.__ready = true;
  var d = document;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };

  /* ── Mobile menu ──────────────────────────────────────────────────────── */
  var btn = $('[data-menu-btn]'), menu = $('[data-menu]'), label = $('[data-menu-label]');
  function setMenu(open) {
    if (!btn || !menu) return;
    btn.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    if (label) label.textContent = open ? 'Close menu' : 'Open menu';
  }
  if (btn) {
    btn.addEventListener('click', function () { setMenu(btn.getAttribute('aria-expanded') !== 'true'); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { setMenu(false); btn.focus(); }
    });
    window.matchMedia('(min-width: 560px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  }

  /* ── Nav border on scroll + active section ─────────────────────────────── */
  var nav = $('[data-nav-root]');
  function onScroll() { if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 8); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var links = $$('[data-nav]');
  if ('IntersectionObserver' in window && links.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.getAttribute('data-section');
        links.forEach(function (l) {
          var on = l.getAttribute('data-nav') === id;
          l.classList.toggle('is-active', on);
          if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('[data-section]').forEach(function (s) { io.observe(s); });
  }

  /* ── Fade-ins ─────────────────────────────────────────────────────────── */
  var fades = $$('[data-fade]');
  if (d.documentElement.classList.contains('motion') && 'IntersectionObserver' in window) {
    var fo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); fo.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    fades.forEach(function (el) { fo.observe(el); });
  } else {
    fades.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ── Credentials filter ───────────────────────────────────────────────── */
  var filter = $('[data-filter]');
  if (filter) {
    var tabs = $$('[data-filter-key]', filter);
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        var key = t.getAttribute('data-filter-key');
        tabs.forEach(function (o) { o.setAttribute('aria-pressed', String(o === t)); });
        $$('.cred').forEach(function (c) { c.hidden = key !== 'all' && c.getAttribute('data-type') !== key; });
      });
    });
  }

  /* ── Copy email ───────────────────────────────────────────────────────── */
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy'), lab = $('[data-copy-label]', b) || b;
      var done = function () { lab.textContent = 'Copied!'; setTimeout(function () { lab.textContent = 'Copy email'; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { lab.textContent = text; });
      else lab.textContent = text;
    });
  });

  /* ── Before / after slider ────────────────────────────────────────────── */
  $$('[data-compare]').forEach(function (c) {
    var r = $('.compare-range', c), before = $('.compare-before', c), h = $('.compare-handle', c);
    if (!r) return;
    var set = function () { before.style.clipPath = 'inset(0 ' + (100 - r.value) + '% 0 0)'; h.style.left = r.value + '%'; };
    r.addEventListener('input', set); set();
  });

  /* ── Case study: active section + reading progress ────────────────────── */
  var toc = $$('[data-toc]'), prog = $('[data-cs-progress]'), content = $('.cs-content');
  if (toc.length && 'IntersectionObserver' in window) {
    var to = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        toc.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('data-toc') === en.target.id); });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    $$('[data-cs-section]').forEach(function (s) { to.observe(s); });
  }
  if (prog && content) {
    var upd = function () {
      var r = content.getBoundingClientRect(), total = r.height - window.innerHeight * 0.5;
      var p = Math.min(1, Math.max(0, (window.innerHeight * 0.3 - r.top) / Math.max(1, total)));
      prog.style.width = (p * 100).toFixed(1) + '%';
    };
    upd(); window.addEventListener('scroll', upd, { passive: true });
  }

  /* ═══ Advanced layer ═════════════════════════════════════════════════ */
  var root = d.documentElement;
  var motionOn = function () { return root.classList.contains('motion'); };
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Live Goa time */
  var clocks = $$('[data-clock]');
  function tick() {
    try {
      var t = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date());
      clocks.forEach(function (c) { c.textContent = t + ' IST'; });
    } catch (e) {}
  }
  if (clocks.length) { tick(); setInterval(tick, 30000); }

  /* Scroll progress (nav bar) + scroll-lit statement */
  var bar = $('[data-progress]');
  var scrub = $('[data-scrub]'), words = scrub ? $$('.w', scrub) : [];
  var ticking = false;
  function onFrame() {
    ticking = false;
    var max = d.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.setProperty('--p', max > 0 ? (window.scrollY / max).toFixed(4) : 0);
    if (words.length && motionOn()) {
      var r = scrub.getBoundingClientRect(), vh = window.innerHeight;
      var p = (vh * 0.85 - r.top) / (r.height + vh * 0.35);
      var lit = Math.round(Math.min(1, Math.max(0, p)) * words.length);
      for (var i = 0; i < words.length; i++) words[i].classList.toggle('is-lit', i < lit);
    }
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(onFrame); } }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
  onFrame();

  /* Hero spotlight follows the pointer */
  var spot = $('[data-spotlight]');
  if (spot && fine) {
    spot.addEventListener('pointermove', function (e) {
      if (!motionOn()) return;
      var r = spot.getBoundingClientRect();
      spot.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      spot.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
  }

  /* Pointer glow on dark service cards */
  $$('[data-glow]').forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty('--gx', (e.clientX - r.left) + 'px');
      c.style.setProperty('--gy', (e.clientY - r.top) + 'px');
    });
  });

  /* Magnetic buttons */
  if (fine) {
    $$('[data-magnetic]').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        if (!motionOn()) return;
        var r = b.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * 0.22, y = (e.clientY - r.top - r.height / 2) * 0.3;
        b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* Cursor label over project visuals */
  var cur = $('[data-cursor-el]'), curLabel = $('[data-cursor-label]');
  if (cur && fine) {
    var cx = 0, cy = 0, tx = 0, ty = 0, running = false;
    var loop = function () {
      cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
      cur.style.transform = 'translate(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px)';
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5) requestAnimationFrame(loop); else running = false;
    };
    d.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!running) { running = true; requestAnimationFrame(loop); }
    }, { passive: true });
    $$('[data-cursor]').forEach(function (el) {
      el.addEventListener('pointerenter', function () { curLabel.textContent = el.getAttribute('data-cursor'); cur.classList.add('is-on'); });
      el.addEventListener('pointerleave', function () { cur.classList.remove('is-on'); });
    });
  }

  /* Count-up numbers in the bento */
  var counters = $$('[data-count]');
  if (counters.length && motionOn() && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        co.unobserve(en.target);
        var el = en.target, end = +el.getAttribute('data-count'), start = end > 1000 ? end - 12 : 0, t0 = null;
        var step = function (t) {
          if (!t0) t0 = t;
          var k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 3);
          el.textContent = Math.round(start + (end - start) * e);
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { co.observe(c); });
  }

  /* Motion switch (footer), remembered on this device */
  var mt = $('[data-motion-toggle]'), ms = $('[data-motion-state]');
  function syncMotionBtn() {
    if (!mt) return;
    var on = motionOn();
    mt.setAttribute('aria-pressed', String(on));
    ms.textContent = on ? 'On' : 'Off';
  }
  if (mt) {
    syncMotionBtn();
    mt.addEventListener('click', function () {
      var on = !motionOn();
      try { localStorage.setItem('fz-motion', on ? 'on' : 'off'); } catch (e) {}
      root.classList.toggle('motion', on && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      $$('[data-fade]').forEach(function (el) { el.classList.add('is-in'); });
      if (!motionOn()) { words.forEach(function (w) { w.classList.add('is-lit'); }); if (cur) cur.classList.remove('is-on'); }
      else onFrame();
      syncMotionBtn();
    });
  }

  /* Motion graphics play only while visible */
  var mgs = $$('[data-mg]');
  if (mgs.length && 'IntersectionObserver' in window) {
    var mo = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('is-playing', en.isIntersecting); });
    }, { rootMargin: '0px 0px -10% 0px' });
    mgs.forEach(function (m) { mo.observe(m); });
  } else {
    mgs.forEach(function (m) { m.classList.add('is-playing'); });
  }
})();

/* Case study videos: autoplay muted loops only when motion is on; otherwise show controls. */
(function () {
  var vids = Array.prototype.slice.call(document.querySelectorAll('[data-media-video]'));
  if (!vids.length) return;
  var root = document.documentElement;
  function sync() {
    var on = root.classList.contains('motion');
    vids.forEach(function (v) {
      v.controls = !on;
      if (on) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
    });
  }
  sync();
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
})();

/* Journey: the rail fills, chapters wake up and the year counter scrubs with scroll.
   Runs only while motion is on; otherwise every chapter is shown as finished. */
(function () {
  var j = document.querySelector('[data-journey]');
  if (!j) return;
  var root = document.documentElement;
  var list = j.querySelector('.journey-list');
  var items = Array.prototype.slice.call(j.querySelectorAll('[data-j-item]'));
  var nodes = items.map(function (it) { return it.querySelector('.journey-node'); });
  var yEl = j.querySelector('[data-j-year]');
  var rEl = j.querySelector('[data-j-role]');
  var iEl = j.querySelector('[data-j-index]');
  var lastIdx = -1, lastYear = null, ticking = false;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };

  function update() {
    ticking = false;
    if (!root.classList.contains('motion')) {
      j.classList.remove('is-live');
      j.style.removeProperty('--p');
      items.forEach(function (it) { it.classList.remove('is-active', 'is-past'); });
      lastIdx = -1;
      return;
    }
    j.classList.add('is-live');
    var anchor = window.innerHeight * 0.55;
    // The rail runs from the first node's centre to the last node's centre.
    var r = list.getBoundingClientRect();
    var n0 = nodes[0].getBoundingClientRect(), n1 = nodes[nodes.length - 1].getBoundingClientRect();
    var c0 = n0.top + n0.height / 2, c1 = n1.top + n1.height / 2;
    list.style.setProperty('--rail-top', (c0 - r.top).toFixed(1) + 'px');
    list.style.setProperty('--rail-end', (r.bottom - c1).toFixed(1) + 'px');
    j.style.setProperty('--p', clamp((anchor - c0) / Math.max(1, c1 - c0)).toFixed(4));

    var tops = items.map(function (it) { return it.getBoundingClientRect().top; });
    var idx = 0;
    tops.forEach(function (t, i) { if (t < anchor) idx = i; });
    items.forEach(function (it, i) {
      it.classList.toggle('is-active', i === idx);
      it.classList.toggle('is-past', i < idx);
    });

    // Scrub the year across the active chapter, from its start year to its end year.
    var a = tops[idx];
    var b = idx + 1 < items.length ? tops[idx + 1] : a + items[idx].offsetHeight;
    var local = clamp((anchor - a) / Math.max(1, b - a));
    var y0 = +items[idx].getAttribute('data-y0'), y1 = +items[idx].getAttribute('data-y1');
    var year = Math.round(y0 + (y1 - y0) * local);
    if (year !== lastYear && yEl) { yEl.textContent = year; lastYear = year; }

    if (idx !== lastIdx) {
      if (iEl) iEl.textContent = String(idx + 1).padStart(2, '0');
      if (rEl) {
        rEl.textContent = items[idx].getAttribute('data-label');
        rEl.classList.remove('is-swap'); void rEl.offsetWidth; rEl.classList.add('is-swap');
      }
      lastIdx = idx;
    }
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
  new MutationObserver(req).observe(root, { attributes: true, attributeFilter: ['class'] });
  update();
})();

/* Case study images open full screen on click (Esc or click to close). */
(function () {
  var imgs = Array.prototype.slice.call(document.querySelectorAll('.cs .media-frame img'));
  if (!imgs.length || typeof HTMLDialogElement === 'undefined') return;
  var dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.setAttribute('aria-label', 'Image preview');
  dlg.innerHTML = '<div class="lightbox-inner"><img alt=""></div><button class="lightbox-close" type="button" aria-label="Close preview">×</button>';
  document.body.appendChild(dlg);
  var big = dlg.querySelector('img');
  dlg.addEventListener('click', function () { dlg.close(); });
  imgs.forEach(function (img) {
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'Open larger: ' + (img.alt || 'image'));
    var open = function () { big.src = img.currentSrc || img.src; big.alt = img.alt; dlg.showModal(); };
    img.addEventListener('click', open);
    img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
})();

/* Motion tiles: muted loops load and play only while on screen (and only with motion on).
   Clicking a tile opens the full cut with sound; a creative card opens a swipeable gallery. */
(function () {
  var loops = Array.prototype.slice.call(document.querySelectorAll('[data-mo-loop]'));
  var openers = Array.prototype.slice.call(document.querySelectorAll('[data-mo-open], [data-mo-gallery]'));
  if (!loops.length && !openers.length) return;
  var root = document.documentElement;
  var visible = new Set(), hovered = null;
  // The Motion page shows many loops at once, so only some of them play at a time. The one under the pointer always does.
  var cap = window.matchMedia('(max-width: 700px)').matches ? 6 : 12;
  function applyAll() {
    var n = 0, now = new Set();
    loops.forEach(function (v) { if (visible.has(v) && (v === hovered || n < cap)) { now.add(v); if (v !== hovered) n++; } });
    loops.forEach(function (v) { apply(v, now.has(v)); });
  }
  function apply(v, allowed) {
    var on = root.classList.contains('motion') && allowed;
    if (on) {
      if (!v.src) v.src = v.getAttribute('data-src');
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    } else if (v.src) v.pause();
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) visible.add(en.target); else visible.delete(en.target); }); applyAll();
    }, { rootMargin: '60px 0px' });
    loops.forEach(function (v) {
      io.observe(v);
      var t = v.closest('button'); if (!t) return;
      t.addEventListener('pointerenter', function () { hovered = v; applyAll(); });
      t.addEventListener('pointerleave', function () { if (hovered === v) { hovered = null; applyAll(); } });
    });
  }
  new MutationObserver(applyAll).observe(root, { attributes: true, attributeFilter: ['class'] });

  if (typeof HTMLDialogElement === 'undefined') return;
  var dlg = document.createElement('dialog');
  dlg.className = 'mo-dialog';
  dlg.innerHTML = '<div class="mo-dialog-inner"><div class="mo-stage"></div><div class="mo-cap"><b></b><span></span><p hidden></p></div></div><button class="mo-step mo-step--prev" type="button" data-step="-1" aria-label="Previous" hidden>‹</button><button class="mo-step mo-step--next" type="button" data-step="1" aria-label="Next" hidden>›</button><button class="mo-close" type="button" aria-label="Close">×</button>';
  document.body.appendChild(dlg);
  var stage = dlg.querySelector('.mo-stage'), capB = dlg.querySelector('.mo-cap b'), capS = dlg.querySelector('.mo-cap span'), capT = dlg.querySelector('.mo-cap p');
  var steps = Array.prototype.slice.call(dlg.querySelectorAll('[data-step]')), current = null;
  function close() { dlg.close(); }
  dlg.addEventListener('close', function () { if (!dlg.open) stage.innerHTML = ''; }); // the event can arrive after another piece was opened
  dlg.querySelector('.mo-close').addEventListener('click', close);
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.classList.contains('mo-dialog-inner') || e.target === stage) close(); });
  /* One pair of arrows: inside a post they move slide by slide, and past the last (or first) slide
     they go on to the next (or previous) piece. Returns false when there is no slide left that way. */
  var target = null;
  function slide(d) {
    var strip = stage.querySelector('.mo-strip'); if (!strip) return false;
    var max = strip.scrollWidth - strip.clientWidth; if (max < 4) return false;
    var from = target === null ? strip.scrollLeft : target, left = strip.getBoundingClientRect().left - strip.scrollLeft;
    var stops = Array.prototype.map.call(strip.children, function (im) {
      var b = im.getBoundingClientRect();
      return Math.max(0, Math.min(max, b.left - left + b.width / 2 - strip.clientWidth / 2));
    }).filter(function (x) { return d > 0 ? x > from + 4 : x < from - 4; });
    if (!stops.length) return false;
    target = d > 0 ? stops[0] : stops[stops.length - 1];
    strip.scrollTo({ left: target, behavior: root.classList.contains('motion') ? 'smooth' : 'auto' });
    return true;
  }
  dlg.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    var d = e.key === 'ArrowRight' ? 1 : -1;
    if (steps[0].hidden || e.target.tagName === 'VIDEO') return;
    e.preventDefault(); step(d); // a focused player keeps the arrows for seeking
  });
  // On the Motion page, move through whatever the current filter shows without closing the player.
  function peers() { return current && current.closest('[data-mw-wall]') ? openers.filter(function (o) { return o.closest('[data-mw-wall]') && !o.hidden; }) : []; }
  function step(d) { if (slide(d)) return; var l = peers(); if (l.length > 1) show(l[(l.indexOf(current) + d + l.length) % l.length], d < 0); }
  steps.forEach(function (b) { b.addEventListener('click', function () { step(+b.getAttribute('data-step')); }); });
  dlg.addEventListener('close', function () { if (current && !dlg.open) { current.focus({ preventScroll: true }); current.scrollIntoView({ block: 'nearest' }); } });
  function show(o, atEnd) {
      current = o; target = null; stage.innerHTML = '';
      var text = o.getAttribute('data-mo-text');
      capT.textContent = text || ''; capT.hidden = !text;
      steps.forEach(function (b) { b.hidden = peers().length < 2 && (o.getAttribute('data-mo-gallery') || '').indexOf(',') < 0; });
      capB.textContent = o.getAttribute('data-mo-title');
      capS.textContent = o.getAttribute('data-mo-client');
      var src = o.getAttribute('data-mo-open');
      if (src) {
        var v = document.createElement('video');
        v.src = src; v.controls = true; v.autoplay = true; v.playsInline = true;
        var poster = o.getAttribute('data-mo-poster') || (o.querySelector('video') && o.querySelector('video').getAttribute('poster'));
        if (poster) v.poster = poster;
        stage.appendChild(v);
      } else {
        var files = o.getAttribute('data-mo-gallery').split(',');
        var strip = document.createElement('div'); strip.className = 'mo-strip';
        var ratio = o.style.getPropertyValue('--r'); // keeps every slide its full width while the images load
        files.forEach(function (f, i) { var im = document.createElement('img'); im.src = f; im.alt = o.getAttribute('data-mo-title') + ', slide ' + (i + 1) + ' of ' + files.length; if (ratio) im.style.aspectRatio = ratio; strip.appendChild(im); });
        ['wheel', 'pointerdown', 'scrollend'].forEach(function (n) { strip.addEventListener(n, function () { target = null; }, { passive: true }); });
        stage.appendChild(strip);
      }
      if (!dlg.open) dlg.showModal();
      if (atEnd && strip) strip.scrollLeft = strip.scrollWidth; // going back lands on the last slide
  }
  openers.forEach(function (o) { o.addEventListener('click', function () { show(o); }); });
})();

/* Motion page filters: show one category in place instead of scrolling to it. The address keeps the
   choice (/motion/#launch), so a link can open the page already filtered. */
(function () {
  var wall = document.querySelector('[data-mw-wall]'); if (!wall) return;
  var chips = Array.prototype.slice.call(document.querySelectorAll('[data-mw-filter]'));
  var tiles = Array.prototype.slice.call(wall.children);
  var note = document.querySelector('[data-mw-note]'), bar = document.querySelector('[data-mw-bar]');
  /* Pinterest-style columns: every tile is one column wide and drops into the shortest column, in order.
     Without JS the wall stays in the even rows from main.css. */
  var width = 0;
  function layout() {
    width = wall.clientWidth; if (!width) return;
    var shown = tiles.filter(function (t) { return !t.hidden; });
    var gap = width < 700 ? 8 : 18, max = width < 700 ? 2 : Math.max(2, Math.min(6, Math.round(width / 340))), cols = max;
    if (wall.classList.contains('is-filtered') && max > 2) {
      // A category has fewer pieces, so use the widest columns that still fit in about one screen.
      var sum = shown.reduce(function (n, t) { return n + 1 / parseFloat(t.style.getPropertyValue('--r')); }, 0);
      cols = Math.min(3, max);
      while (cols < max && sum * (width / cols) / cols > 800) cols++;
    }
    var w = (width - gap * (cols - 1)) / cols, tops = [];
    for (var i = 0; i < cols; i++) tops.push(0);
    wall.classList.add('is-pins');
    shown.forEach(function (t) { t.style.width = w + 'px'; });
    var heights = shown.map(function (t) { return t.offsetHeight; });
    shown.forEach(function (t, k) {
      var c = 0;
      for (var j = 1; j < cols; j++) if (tops[j] < tops[c] - 2) c = j;
      t.style.left = c * (w + gap) + 'px'; t.style.top = tops[c] + 'px';
      tops[c] += heights[k] + gap;
    });
    wall.style.height = Math.max.apply(null, tops) - gap + 'px';
  }
  window.addEventListener('resize', function () { if (wall.clientWidth !== width) layout(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  function chipFor(id) { return chips.filter(function (c) { return c.getAttribute('data-mw-filter') === id; })[0]; }
  function set(id) {
    var chip = chipFor(id) || chips[0]; id = chip.getAttribute('data-mw-filter');
    chips.forEach(function (c) { if (c === chip) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
    tiles.forEach(function (t) { var cat = t.getAttribute('data-cat'); t.hidden = id === 'all' ? cat === 'creatives' : cat !== id; });
    wall.classList.toggle('is-filtered', id !== 'all');
    layout();
    note.textContent = chip.getAttribute('data-mw-intro');
    var row = chip.parentNode; row.scrollTo({ left: chip.offsetLeft - row.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }
  function fromHash() { var id = location.hash.slice(1); return chipFor(id) ? id : 'all'; }
  // The ids on the tiles are only for visitors without JS; here the hash means a filter, not a scroll position.
  tiles.forEach(function (t) { t.removeAttribute('id'); });
  chips.forEach(function (c) {
    c.addEventListener('click', function (e) {
      e.preventDefault();
      var id = c.getAttribute('data-mw-filter');
      history.replaceState(null, '', id === 'all' ? location.pathname : '#' + id);
      var top = bar.parentNode.getBoundingClientRect().top + window.scrollY + bar.offsetTop;
      var go = function () { set(id); if (window.scrollY > top) window.scrollTo({ top: top, behavior: 'instant' }); };
      if (document.startViewTransition && document.documentElement.classList.contains('motion')) document.startViewTransition(go); else go();
    });
  });
  window.addEventListener('hashchange', function () { set(fromHash()); });
  set(fromHash());
})();
