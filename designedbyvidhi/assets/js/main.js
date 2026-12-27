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

  /* ── Skills: real physics (Matter.js), drag, throw or tap them ──
     They drop in the right way up. Once someone plays with them they spin
     freely, anywhere up to the top of the section. A skill that comes to rest
     upside down turns its word round, so it can still be read. */
  var pit = $('.pit'), pitStarted = false;
  function startPit() {
    if (pitStarted || !window.Matter || !moving()) return;
    pitStarted = true;
    var M = window.Matter, stage = $('.pit-items', pit), chips = $$('.chip', pit), LEAN = .3, EDGE = 10, CHIP = 1, CEILING = 2;
    var engine = M.Engine.create({ gravity: { y: 1.1 } }), W, H, top, items, played = false, quiet = 0, STEP = 1000 / 60;
    chips.forEach(function (c) {
      var word = document.createElement('span');
      word.className = 'chip-word';
      word.textContent = c.textContent;
      c.textContent = '';
      c.appendChild(word);
    });

    // Mouse and finger. Swiping up or down still scrolls the page, even over a skill
    var mouse = M.Mouse.create(stage), el = mouse.element;
    ['mousewheel', 'DOMMouseScroll', 'wheel'].forEach(function (n) { el.removeEventListener(n, mouse.mousewheel); });
    [['touchstart', 'mousedown'], ['touchmove', 'mousemove'], ['touchend', 'mouseup']].forEach(function (p) {
      el.removeEventListener(p[0], mouse[p[1]]);
      el.addEventListener(p[0], function (e) { mouse[p[1]]({ changedTouches: e.changedTouches, preventDefault: function () {} }); }, { passive: true });
    });
    var letGo = function () { mouse.button = -1; };
    window.addEventListener('mouseup', letGo);
    el.addEventListener('touchcancel', letGo);
    var hand = M.MouseConstraint.create(engine, { mouse: mouse, constraint: { stiffness: .18, angularStiffness: .2, render: { visible: false } } });
    // The pile calms down after a few seconds, then lies still. Touching a skill wakes them all
    var wake = function () { quiet = 0; items.forEach(function (o) { M.Sleeping.set(o.body, false); }); };
    M.Events.on(hand, 'mousedown', function () {
      var hit = M.Query.point(items.map(function (o) { return o.body; }), mouse.position)[0];
      if (!hit) return;
      played = true;
      wake();
      M.Body.setVelocity(hit, { x: (Math.random() - .5) * 8, y: -13 });
      M.Body.setAngularVelocity(hit, (Math.random() < .5 ? -1 : 1) * (.06 + Math.random() * .1));
    });

    // Aim for the lowest part of the pile, so it stays level and inside the box
    function aim(s, pile) {
      var col = W / pile.length, best = null;
      for (var k = 0; k < 8; k++) {
        var x = s.w / 2 + EDGE + Math.random() * Math.max(1, W - s.w - EDGE * 2);
        var a = Math.floor((x - s.w / 2) / col), b = Math.min(pile.length, Math.ceil((x + s.w / 2) / col));
        var top = Math.max.apply(null, pile.slice(a, b));
        if (!best || top < best.top) best = { x: x, a: a, b: b, top: top };
      }
      for (var i = best.a; i < best.b; i++) pile[i] = best.top + s.h;
      return best.x;
    }

    // Measure the list as laid out, keep that height, then drop everything in
    function build() {
      pit.classList.remove('physics');
      pit.style.minHeight = '';
      pit.style.minHeight = pit.offsetHeight + 'px';
      var sizes = chips.map(function (c) { return { w: c.offsetWidth, h: c.offsetHeight }; });
      pit.classList.add('physics');
      W = stage.clientWidth; H = stage.clientHeight; quiet = 0; played = false;
      top = $('.pit-note', pit).getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
      var t = 400, far = 20000, still = { isStatic: true, friction: .3 }, pile = [];
      while (pile.length < 40) pile.push(0);
      M.Composite.clear(engine.world, false);
      items = chips.map(function (c, i) {
        var s = sizes[i], tilt = (Math.random() - .5) * .3;
        c.classList.remove('is-turned');
        return { el: c, w: s.w, h: s.h, tilt: tilt, inside: false, body: M.Bodies.rectangle(
          aim(s, pile), -50 - i * 52, s.w, s.h,
          { chamfer: { radius: s.h / 2 }, restitution: .35, friction: .35, frictionAir: .012, angle: tilt * 1.8, collisionFilter: { category: CHIP, mask: CHIP } }
        ) };
      });
      M.Composite.add(engine.world, [
        M.Bodies.rectangle(W / 2, H + t / 2 - EDGE, far, t, still),
        M.Bodies.rectangle(W / 2, 2 - t / 2, far, t, { isStatic: true, friction: .3, collisionFilter: { category: CEILING } }),
        M.Bodies.rectangle(EDGE - t / 2, H / 2, t, far, still),
        M.Bodies.rectangle(W + t / 2 - EDGE, H / 2, t, far, still)
      ].concat(items.map(function (o) { return o.body; }), hand));
    }

    M.Events.on(engine, 'beforeUpdate', function () {
      if (hand.body) wake();
      quiet += STEP;
      var calm = Math.max(0, Math.min(1, (quiet - (played ? 4200 : 2600)) / 1400));
      var landed = calm === 1 && items.every(function (o) { return o.inside && o.body.speed < .3; });
      items.forEach(function (o) {
        if (o.body.isSleeping) return;
        if (landed || quiet > 8000) { M.Sleeping.set(o.body, true); return; }
        o.body.frictionAir = .012 + calm * .2;
        var b = o.body;
        if (played) {
          // Slippery, and happier lying flat than standing up, so the pile spreads out below the heading
          b.friction = .04;
          // A stack too tall to clear the heading slides off toward the middle
          if (b !== hand.body && b.speed < 2 && b.position.y - o.h / 2 < top) M.Body.applyForce(b, b.position, { x: b.mass * (b.position.x < W / 2 ? .0008 : -.0008), y: 0 });
          M.Body.setAngularVelocity(b, (b.angularVelocity - (b === hand.body ? 0 : Math.sin(b.angle * 2) * .004)) * (1 - calm * .5));
          return;
        }
        // On the way in, lean back toward upright and never tip further than LEAN
        var spin = b.angularVelocity * (.9 - calm * .5) - (b.angle - o.tilt) * .03 * (1 - calm);
        if (Math.abs(b.angle) > LEAN) { M.Body.setAngle(b, b.angle > 0 ? LEAN : -LEAN); spin = 0; }
        M.Body.setAngularVelocity(b, spin);
      });
    });
    M.Events.on(engine, 'afterUpdate', function () {
      items.forEach(function (o) {
        if (o.body.isSleeping) return;
        var b = o.body, p = b.position, v = b.velocity, x = p.x, y = p.y, c = Math.cos(b.angle), s = Math.sin(b.angle);
        // How far the pill reaches sideways and up at this angle
        var rx = (o.w - o.h) / 2 * Math.abs(c) + o.h / 2, ry = (o.w - o.h) / 2 * Math.abs(s) + o.h / 2;
        // The top of the section becomes a ceiling once a skill has dropped in past it
        if (!o.inside && y - ry > 4) { o.inside = true; b.collisionFilter.mask = CHIP | CEILING; }
        // Slowing down upside down: turn the word round. The pill itself doesn't move
        if (b.speed < 1.2 && Math.abs(b.angularVelocity) < .03 && Math.abs(c) > .12) o.el.classList.toggle('is-turned', c < 0);
        // Nothing gets thrown out: bring back whatever got past a wall
        x = Math.max(rx, Math.min(W - rx, x));
        y = Math.min(H - ry, o.inside ? Math.max(ry, y) : y);
        if (x === p.x && y === p.y) return;
        var back = { x: x === p.x ? v.x : -v.x * .4, y: y === p.y ? v.y : -v.y * .3 };
        M.Body.setPosition(b, { x: x, y: y });
        M.Body.setVelocity(b, back);
      });
    });

    build();
    // Turning a phone or resizing the window drops them in again at the new size
    var redo;
    window.addEventListener('resize', function () {
      if (pit.clientWidth === W) return;
      clearTimeout(redo);
      redo = setTimeout(build, 180);
    });

    var last = performance.now(), owed = 0, seen = true;
    new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; }).observe(pit);
    (function step(now) {
      // Equal steps, so a slow phone sees the same speed as a fast one and the pile never shivers
      owed = Math.min(400, owed + now - last); last = now;
      if (seen && moving()) {
        for (; owed >= STEP; owed -= STEP) M.Engine.update(engine, STEP);
        items.forEach(function (o) {
          var b = o.body;
          o.el.style.transform = 'translate(' + (b.position.x - o.w / 2) + 'px,' + (b.position.y - o.h / 2) + 'px) rotate(' + b.angle + 'rad)';
        });
      }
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
