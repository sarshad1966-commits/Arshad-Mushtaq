/* Study music: calm ambient piano, pads and rain, generated live with the Web Audio API.
   Original and copyright-free. Starts only when the visitor presses the button. */
(function () {
  if (window.__studyMusic) return; window.__studyMusic = true;
  var KEY = 'studyMusic', VKEY = 'studyMusicVol';
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var ctx, master, padBus, echo, rainGain, timer, nextBar = 0, barIdx = 0, playing = false;
  var vol = parseFloat(store.get(VKEY) || '0.6');
  var BAR = 8; // seconds per chord
  var CHORDS = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 62]]; // Cmaj7 Am7 Fmaj7 G
  var MELODY = [60, 62, 64, 67, 69, 72, 74, 76, 79];
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function init() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);

    padBus = ctx.createBiquadFilter(); padBus.type = 'lowpass'; padBus.frequency.value = 1100; padBus.Q.value = 0.4;
    padBus.connect(master);

    echo = ctx.createDelay(2); echo.delayTime.value = 0.42;
    var fb = ctx.createGain(); fb.gain.value = 0.38;
    var tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2200;
    echo.connect(tone); tone.connect(fb); fb.connect(echo); tone.connect(master);

    // soft rain: brown noise through gentle filters
    var len = 3 * ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    var rain = ctx.createBufferSource(); rain.buffer = buf; rain.loop = true;
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
    rainGain = ctx.createGain(); rainGain.gain.value = 0.10;
    rain.connect(hp); hp.connect(lp); lp.connect(rainGain); rainGain.connect(master);
    rain.start();
    return true;
  }

  function pad(notes, t) {
    notes.forEach(function (m) {
      [-6, 5].forEach(function (det) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = det;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.03, t + 2.5);
        g.gain.setValueAtTime(0.03, t + BAR - 1.5);
        g.gain.linearRampToValueAtTime(0, t + BAR + 1);
        o.connect(g); g.connect(padBus); o.start(t); o.stop(t + BAR + 1.2);
      });
    });
    var b = ctx.createOscillator(), bg = ctx.createGain();
    b.type = 'sine'; b.frequency.value = hz(notes[0] - 12);
    bg.gain.setValueAtTime(0, t); bg.gain.linearRampToValueAtTime(0.06, t + 1.5);
    bg.gain.linearRampToValueAtTime(0, t + BAR + 0.5);
    b.connect(bg); bg.connect(master); b.start(t); b.stop(t + BAR + 0.6);
  }

  function pluck(m, t, v) {
    var o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = hz(m);
    o2.type = 'sine'; o2.frequency.value = hz(m) * 2; var g2 = ctx.createGain(); g2.gain.value = 0.18;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(master); g.connect(echo);
    o.start(t); o2.start(t); o.stop(t + 2.7); o2.stop(t + 2.7);
  }

  function scheduleBar(t) {
    var chord = CHORDS[barIdx % CHORDS.length]; barIdx++;
    pad(chord, t);
    var steps = 16, step = BAR / steps, prev = 4;
    for (var s = 0; s < steps; s++) {
      if (Math.random() < (s % 4 === 0 ? 0.42 : 0.16)) {
        prev = Math.max(0, Math.min(MELODY.length - 1, prev + Math.round((Math.random() - 0.5) * 4)));
        pluck(MELODY[prev], t + s * step + Math.random() * 0.03, 0.05 + Math.random() * 0.03);
      }
    }
  }

  function tick() {
    while (nextBar < ctx.currentTime + BAR + 1) { scheduleBar(nextBar); nextBar += BAR; }
  }

  function start() {
    if (!ctx && !init()) return;
    ctx.resume();
    if (!timer) { nextBar = Math.max(nextBar, ctx.currentTime + 0.1); tick(); timer = setInterval(tick, 1000); }
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(vol * 0.55, ctx.currentTime + 2.5);
    playing = true; store.set(KEY, 'on'); render();
  }

  function stop() {
    playing = false; store.set(KEY, 'off'); render();
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
    setTimeout(function () { if (!playing) { clearInterval(timer); timer = null; ctx.suspend(); } }, 1300);
  }

  // ---------- UI ----------
  var wrap = document.createElement('div');
  wrap.className = 'music';
  wrap.innerHTML =
    '<div class="music-panel" hidden>' +
      '<p class="music-title">Study music</p>' +
      '<p class="music-sub">Calm piano, soft chords and light rain</p>' +
      '<label class="music-vol"><span>Volume</span><input type="range" min="0" max="1" step="0.05" aria-label="Music volume"></label>' +
      '<button type="button" class="music-stop">Turn off music</button>' +
    '</div>' +
    '<button type="button" class="music-btn" aria-pressed="false" aria-label="Turn study music on">' +
      '<svg class="ic-note" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.6" fill="currentColor"/><circle cx="17.5" cy="16" r="2.6" fill="currentColor"/></svg>' +
      '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
      '<span class="music-label">Study music</span>' +
    '</button>';
  var btn = wrap.querySelector('.music-btn'), panel = wrap.querySelector('.music-panel'),
      slider = wrap.querySelector('input'), label = wrap.querySelector('.music-label');
  slider.value = vol;

  function render() {
    wrap.classList.toggle('on', playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('aria-label', playing ? 'Turn study music off' : 'Turn study music on');
    label.textContent = playing ? 'Music on' : (pending ? 'Tap to resume music' : 'Study music');
    if (!playing) panel.hidden = true;
  }
  var hideT;
  function showPanel(ms) { panel.hidden = false; clearTimeout(hideT); if (ms) hideT = setTimeout(function () { var touch = window.matchMedia && window.matchMedia('(hover: none)').matches; if ((touch || !wrap.matches(':hover')) && !(document.activeElement && document.activeElement.type === 'range')) panel.hidden = true; }, ms); }
  function hidePanel() { clearTimeout(hideT); panel.hidden = true; }

  btn.addEventListener('click', function (e) {
    e.stopPropagation(); pending = false;
    if (!playing) { start(); showPanel(4000); }
    else if (panel.hidden) showPanel(6000); else hidePanel();
  });
  wrap.querySelector('.music-stop').addEventListener('click', function (e) { e.stopPropagation(); hidePanel(); stop(); });
  slider.addEventListener('input', function () { showPanel(6000); });
  document.addEventListener('pointerdown', function (e) { if (!wrap.contains(e.target)) hidePanel(); });
  wrap.addEventListener('mouseleave', function () { if (playing && !panel.hidden) showPanel(1200); });
  slider.addEventListener('input', function () {
    vol = parseFloat(slider.value); store.set(VKEY, String(vol));
    if (ctx && playing) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(vol * 0.55, ctx.currentTime, 0.1); }
  });

  // Keep playing across pages: if it was on, resume at the visitor's first tap or key press.
  var pending = store.get(KEY) === 'on';
  function resumeOnce(e) {
    if (!pending) return;
    if (e && e.target && e.target.closest && e.target.closest('.music')) return;
    pending = false; start();
    ['pointerdown', 'keydown'].forEach(function (ev) { document.removeEventListener(ev, resumeOnce, true); });
  }
  if (pending) ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, resumeOnce, true); });

  function mount() { document.body.appendChild(wrap); render(); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
