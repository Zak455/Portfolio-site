/* DesignedByVidhi interactions (no build step, no framework).
   The page reads fine without JS, and all motion switches off for
   prefers-reduced-motion or the footer toggle. */
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function readPref() { try { return localStorage.getItem('vh-motion'); } catch (e) { return null; } }
  function motionOn() { var p = readPref(); return p ? p === 'on' : !reduced; }
  function moving() { return root.classList.contains('motion'); }
  root.classList.toggle('motion', motionOn());

  /* ── Giant words: letters drop in, and jump when touched ── */
  $$('[data-letters]').forEach(function (el) {
    var text = el.textContent, i = 0;
    el.setAttribute('aria-hidden', 'true');
    el.textContent = '';
    Array.prototype.forEach.call(text, function (ch) {
      if (ch === ' ') { el.appendChild(document.createTextNode(' ')); return; }
      var s = document.createElement('span');
      s.className = 'ltr';
      s.textContent = ch;
      s.style.setProperty('--i', i++);
      s.addEventListener('mouseenter', function () { boing(s); });
      s.addEventListener('click', function () { boing(s); });
      s.addEventListener('animationend', function (e) { if (e.animationName === 'boing') s.classList.remove('boing'); });
      el.appendChild(s);
    });
  });
  function boing(l) {
    if (!moving()) return;
    // Once a letter has landed, stop its drop so it can't replay after the jump
    l.style.animation = 'none';
    l.classList.remove('boing'); void l.offsetWidth; l.classList.add('boing');
  }
  requestAnimationFrame(function () { document.body.classList.add('is-loaded'); });

  /* ── The bits around the photo lean toward the pointer ── */
  var hero = $('.hero'), heroBits = $('.art-bits');
  if (hero && heroBits && window.matchMedia('(hover: hover)').matches) {
    hero.addEventListener('pointermove', function (e) {
      heroBits.style.setProperty('--mx', (e.clientX / window.innerWidth * 2 - 1).toFixed(2));
      heroBits.style.setProperty('--my', (e.clientY / window.innerHeight * 2 - 1).toFixed(2));
    }, { passive: true });
  }

  /* ── Posters rise in as they arrive ── */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.classList.add('is-in');
        // Hand the transform back to the hover styles afterwards
        setTimeout(function () { e.target.classList.remove('rise-in', 'is-in'); }, 900);
      });
    }, { threshold: .08 });
    $$('.bb-posters .poster, .wall-block .poster').forEach(function (p) { p.classList.add('rise-in'); io.observe(p); });
    var contact = $('.contact');
    new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { contact.classList.add('is-in'); o.disconnect(); } }, { threshold: .15 }).observe(contact);
  }

  /* ── Skills: real physics (Matter.js), drag or tap them ── */
  var pit = $('.pit'), pitStarted = false;
  function startPit() {
    if (pitStarted || !window.Matter || !moving()) return;
    pitStarted = true;
    var M = window.Matter, chips = $$('.chip', pit);
    var W = pit.clientWidth, H = pit.clientHeight, t = 200;
    var sizes = chips.map(function (c) { return { w: c.offsetWidth, h: c.offsetHeight }; });
    pit.classList.add('physics');
    var engine = M.Engine.create({ gravity: { y: 1.1 } }), still = { isStatic: true };
    var floor = M.Bodies.rectangle(W / 2, H + t / 2, W * 3, t, still);
    var right = M.Bodies.rectangle(W + t / 2, H / 2, t, H * 8, still);
    M.Composite.add(engine.world, [floor, M.Bodies.rectangle(-t / 2, H / 2, t, H * 8, still), right]);
    var bodies = chips.map(function (c, i) {
      var s = sizes[i];
      return M.Bodies.rectangle(30 + Math.random() * Math.max(10, W - 60 - s.w) + s.w / 2, -60 - i * 80, s.w, s.h, {
        chamfer: { radius: s.h / 2 }, restitution: .5, friction: .3, angle: (Math.random() - .5) * .7
      });
    });
    M.Composite.add(engine.world, bodies);
    var mouse = M.Mouse.create(pit);
    // Let the page scroll with the wheel, and with a finger unless a chip is held
    ['mousewheel', 'DOMMouseScroll', 'wheel'].forEach(function (n) { mouse.element.removeEventListener(n, mouse.mousewheel); });
    var mc = M.MouseConstraint.create(engine, { mouse: mouse, constraint: { stiffness: .18, render: { visible: false } } });
    M.Composite.add(engine.world, mc);
    mouse.element.removeEventListener('touchmove', mouse.mousemove);
    mouse.element.addEventListener('touchmove', function (e) { if (mc.body) { e.preventDefault(); mouse.mousemove(e); } }, { passive: false });
    M.Events.on(mc, 'mousedown', function () {
      var hit = M.Query.point(bodies, mouse.position)[0];
      if (hit) M.Body.setVelocity(hit, { x: (Math.random() - .5) * 8, y: -13 });
    });
    // Turning a phone or resizing the window moves the walls with it
    window.addEventListener('resize', function () {
      var w = pit.clientWidth, h = pit.clientHeight;
      if (w === W && h === H) return;
      M.Body.setPosition(right, { x: w + t / 2, y: h / 2 });
      M.Body.setPosition(floor, { x: w / 2, y: h + t / 2 });
      bodies.forEach(function (b) { if (b.position.x > w - 40 || b.position.y > h) M.Body.setPosition(b, { x: Math.random() * (w - 160) + 80, y: 40 }); });
      W = w; H = h;
    });
    var last = performance.now();
    (function step(now) {
      // Small fixed steps, so a slow phone sees the same speed as a fast one
      var owed = Math.min(130, now - last); last = now;
      if (moving()) for (; owed > 0; owed -= 16) M.Engine.update(engine, Math.min(16, owed));
      bodies.forEach(function (b, i) {
        var s = sizes[i];
        chips[i].style.transform = 'translate(' + (b.position.x - s.w / 2) + 'px,' + (b.position.y - s.h / 2) + 'px) rotate(' + b.angle + 'rad)';
      });
      requestAnimationFrame(step);
    })(last);
  }
  if (pit && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es, o) {
      if (!es[0].isIntersecting) return;
      o.disconnect();
      var go = function () { if (document.fonts && document.fonts.ready) document.fonts.ready.then(startPit); else startPit(); };
      if (window.Matter) go(); else window.addEventListener('load', go);
    }, { threshold: .3 }).observe(pit);
  }

  /* ── Copy the email, with confetti ── */
  var canvas = $('.confetti'), ctx = canvas && canvas.getContext('2d'), bits = [];
  function burst(x, y) {
    if (!ctx || !moving()) return;
    var r = canvas.getBoundingClientRect(), d = devicePixelRatio, idle = !bits.length;
    if (idle) { canvas.width = r.width * d; canvas.height = r.height * d; }
    var cols = ['#FFC93C', '#FFB0CF', '#3CC07A', '#7BC4FF', '#FFF1F5'];
    for (var i = 0; i < 140; i++) bits.push({ x: (x - r.left) * d, y: (y - r.top) * d, vx: (Math.random() - .5) * 22, vy: -Math.random() * 22 - 6, s: (Math.random() * 8 + 6) * d, c: cols[i % cols.length], r: Math.random() * 6, vr: (Math.random() - .5) * .4, life: 0, round: Math.random() < .35 });
    if (idle) requestAnimationFrame(draw);
  }
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    bits = bits.filter(function (b) { return b.life < 160 && b.y < canvas.height + 40; });
    bits.forEach(function (b) {
      b.life++; b.vy += .55; b.vx *= .985; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c;
      if (b.round) { ctx.beginPath(); ctx.arc(0, 0, b.s / 2, 0, 7); ctx.fill(); } else ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
      ctx.restore();
    });
    if (bits.length) requestAnimationFrame(draw);
  }
  var copyBtn = $('.copy-email');
  if (copyBtn) copyBtn.addEventListener('click', function (e) {
    var email = copyBtn.dataset.email, note = $('.copy-note'), box = copyBtn.getBoundingClientRect();
    var mail = function () { location.href = 'mailto:' + email; };
    var done = function () { note.textContent = 'Copied'; setTimeout(function () { note.textContent = ''; }, 2600); };
    if (navigator.clipboard) navigator.clipboard.writeText(email).then(done, mail); else mail();
    burst(e.clientX || box.left + box.width / 2, e.clientY || box.top);
  });

  /* ── The floating WhatsApp button hides while a big one is on screen ── */
  var fab = $('.wa-fab');
  if (fab && 'IntersectionObserver' in window) {
    var seen = [];
    var fo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var at = seen.indexOf(e.target);
        if (e.isIntersecting && at < 0) seen.push(e.target);
        if (!e.isIntersecting && at > -1) seen.splice(at, 1);
      });
      fab.classList.toggle('is-tucked', seen.length > 0);
    });
    $$('.hero-btn, .contact-btn, .contact-links, .footer').forEach(function (b) { fo.observe(b); });
  }

  /* ── Motion switch ── */
  var mt = $('.motion-toggle');
  function syncToggle() { mt.setAttribute('aria-pressed', String(moving())); $('b', mt).textContent = moving() ? 'On' : 'Off'; }
  if (mt) {
    syncToggle();
    mt.addEventListener('click', function () {
      var on = !moving();
      try { localStorage.setItem('vh-motion', on ? 'on' : 'off'); } catch (e) {}
      root.classList.toggle('motion', on);
      syncToggle();
      if (on) startPit();
    });
  }

  /* ── Show the rest of the posters ── */
  var more = $('.wall-more'), rest = $('.wall-rest');
  if (more && rest) more.addEventListener('click', function () {
    rest.classList.add('is-open'); more.hidden = true;
    $('.poster', rest).focus({ preventScroll: true });
  });

  /* ── Poster viewer: click, arrow keys or swipe ── */
  var box = $('.lightbox');
  if (!box) return;
  var img = $('.lb-img', box), cap = $('.lb-cap', box), cur = 0;
  var posters = $$('button[data-open]');
  function show(i) {
    var b = posters[i]; cur = i;
    img.src = '/assets/img/work/' + b.dataset.open + '.webp';
    img.alt = $('img', b).alt;
    cap.textContent = '';
    var t = document.createElement('b'); t.textContent = b.dataset.title;
    cap.appendChild(t); cap.appendChild(document.createTextNode(b.dataset.sub));
    if (moving()) { img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; }
  }
  function step(d) { show((cur + d + posters.length) % posters.length); }
  posters.forEach(function (b, i) {
    b.addEventListener('click', function () { show(i); if (box.showModal) box.showModal(); else box.setAttribute('open', ''); });
  });
  $('.lb-prev', box).addEventListener('click', function () { step(-1); });
  $('.lb-next', box).addEventListener('click', function () { step(1); });
  $('.lb-close', box).addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box || e.target === $('.lb-fig', box)) box.close(); });
  box.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); });
  var sx = null;
  box.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
  });
})();
