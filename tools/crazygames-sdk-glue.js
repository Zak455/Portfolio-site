// CrazyGames SDK v3 glue for the Aetherbound demo. Only the crazygames portal build includes this file
// (tools/package-aetherbound-demo.mjs), after crazygames-sdk-v3.js and before the game scripts.
// - saves go through the SDK Data Module (window.AB_STORE), so they follow signed-in players
// - the game waits for SDK.init() before it boots (window.AB_READY)
// - gameplayStart/Stop around play and pause (window.AB_PORTAL), loadingStart/Stop around boot
// - respects the portal's muteAudio setting
(function () {
  const SDK = window.CrazyGames && window.CrazyGames.SDK;
  if (!SDK) return;
  let playing = false;
  window.AB_READY = SDK.init().then(() => {
    if (SDK.environment === 'disabled') return;
    try { SDK.game.loadingStart(); } catch (e) {}
    window.AB_STORE = SDK.data;
    window.AB_PORTAL = {
      gameplayStart() { if (!playing) { playing = true; SDK.game.gameplayStart(); } },
      gameplayStop() { if (playing) { playing = false; SDK.game.gameplayStop(); } },
    };
    const applyMute = s => {
      if (!s || typeof s.muteAudio !== 'boolean' || !window.AB || !AB.Audio) return;
      AB.Audio.setMuted(s.muteAudio);
      for (const [id, on, off] of [['btnMute', 'Sound on', 'Sound off'], ['btnPSound', 'Sound: on', 'Sound: off']]) {
        const b = document.getElementById(id); if (b) b.textContent = s.muteAudio ? off : on;
      }
    };
    SDK.game.addSettingsChangeListener(applyMute);
    // after the game has booted: finish loading and honour a mute that was already on
    setTimeout(() => {
      try { SDK.game.loadingStop(); } catch (e) {}
      if (SDK.game.settings && SDK.game.settings.muteAudio) applyMute(SDK.game.settings);
    }, 0);
  }).catch(e => console.warn('CrazyGames SDK init failed, using local saves', e));
})();
