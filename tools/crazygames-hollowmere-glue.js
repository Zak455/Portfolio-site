// CrazyGames SDK v3 glue for Hollowmere. Only the crazygames portal build includes this file
// (tools/package-hollowmere.mjs), after crazygames-sdk-v3.js. The game itself is moved to js/game.js
// and is loaded from here once the SDK is ready, so that:
// - saves and settings go through the SDK Data Module (window.HM_STORE), so they follow signed-in players
// - loadingStart/Stop wrap the boot, gameplayStart/Stop follow play and tab focus
// - the portal's muteAudio setting silences every Web Audio context and <audio> element
(function () {
  window.HM_STORE = window.localStorage;
  let portalMuted = false;
  const contexts = new Set();
  const media = new Set();

  // track every AudioContext the game makes, and keep it suspended while the portal mutes us
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Base = window[name];
    if (!Base) continue;
    const Wrapped = function (...args) { const c = new Base(...args); contexts.add(c); if (portalMuted) c.suspend().catch(() => {}); return c; };
    Wrapped.prototype = Base.prototype;
    window[name] = Wrapped;
    const resume = Base.prototype.resume;
    Base.prototype.resume = function () { return portalMuted ? Promise.resolve() : resume.call(this); };
  }
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { media.add(this); this.muted = portalMuted; return play.call(this); };

  function setMuted(m) {
    portalMuted = !!m;
    contexts.forEach(c => { try { portalMuted ? c.suspend() : c.resume(); } catch (e) {} });
    media.forEach(el => { el.muted = portalMuted; });
  }

  let booted = null;
  function boot() {
    if (booted) return booted;
    const s = document.createElement('script');
    s.src = 'js/game.js';
    document.body.appendChild(s);
    return (booted = new Promise(r => { s.onload = r; s.onerror = r; }));
  }

  const SDK = window.CrazyGames && window.CrazyGames.SDK;
  if (!SDK) { boot(); return; }
  SDK.init().then(async () => {
    if (SDK.environment === 'disabled') { await boot(); return; }
    try { SDK.game.loadingStart(); } catch (e) {}
    if (SDK.data) window.HM_STORE = SDK.data;
    const s = SDK.game.settings;
    if (s && s.muteAudio) setMuted(true);
    SDK.game.addSettingsChangeListener(st => { if (st && typeof st.muteAudio === 'boolean') setMuted(st.muteAudio); });
    await boot();
    setTimeout(() => { try { SDK.game.loadingStop(); } catch (e) {} }, 0);

    // gameplay runs from the player's first input until the tab is hidden, and again when it comes back
    let playing = false, touched = false;
    const start = () => { if (!playing && touched && !document.hidden) { playing = true; try { SDK.game.gameplayStart(); } catch (e) {} } };
    const stop = () => { if (playing) { playing = false; try { SDK.game.gameplayStop(); } catch (e) {} } };
    const first = () => { touched = true; start(); };
    window.addEventListener('pointerdown', first, { capture: true });
    window.addEventListener('keydown', first, { capture: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }).catch(e => { console.warn('CrazyGames SDK init failed, using local saves', e); boot(); });
})();
