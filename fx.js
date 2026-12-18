// ===== Лёгкие эффекты: Web Audio звуки, конфетти, сердечки, хеш PIN =====
window.DUOZY_FX = (() => {
  let ctx = null;
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (C) ctx = new C();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.08, delay = 0) {
    try {
      const c = ac(); if (!c) return;
      const t = c.currentTime + delay;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }

  function sound(kind, enabled = true) {
    if (!enabled) return;
    if (kind === 'ok') { tone(587, 0.12, 'sine', 0.07, 0); tone(880, 0.18, 'sine', 0.08, 0.07); }
    else if (kind === 'buy') { tone(523, 0.1, 'triangle', 0.07, 0); tone(659, 0.1, 'triangle', 0.07, 0.06); tone(784, 0.12, 'triangle', 0.08, 0.12); tone(1046, 0.22, 'sine', 0.09, 0.18); }
    else if (kind === 'win') { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.18, 'triangle', 0.07, i * 0.075)); }
    else if (kind === 'hug') { tone(440, 0.28, 'sine', 0.06, 0); tone(554, 0.28, 'sine', 0.05, 0.04); tone(659, 0.34, 'sine', 0.06, 0.09); }
    else if (kind === 'tick') { tone(920, 0.03, 'square', 0.025, 0); }
    else if (kind === 'err') { tone(220, 0.14, 'sine', 0.07, 0); tone(180, 0.16, 'sine', 0.06, 0.08); }
  }

  function spawnLayer() {
    let el = document.getElementById('fxLayer');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fxLayer';
      el.className = 'fx-layer';
      document.body.appendChild(el);
    }
    return el;
  }

  function confetti(count = 36) {
    if (reduced()) return;
    const layer = spawnLayer();
    const cols = ['#A23FE6', '#F26B9E', '#FFD166', '#3FB57A', '#56CCF2', '#FF9F68'];
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'fx-conf';
      p.style.left = (10 + Math.random() * 80) + 'vw';
      p.style.background = cols[i % cols.length];
      p.style.setProperty('--dx', ((Math.random() - 0.5) * 180) + 'px');
      p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      p.style.animationDelay = (Math.random() * 0.25) + 's';
      p.style.animationDuration = (1.1 + Math.random() * 0.8) + 's';
      layer.appendChild(p);
      setTimeout(() => p.remove(), 2200);
    }
  }

  function hearts(count = 16) {
    if (reduced()) return;
    const layer = spawnLayer();
    const syms = ['❤️', '💖', '💕', '🫶', '✨'];
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      p.className = 'fx-heart';
      p.textContent = syms[i % syms.length];
      p.style.left = (8 + Math.random() * 84) + 'vw';
      p.style.fontSize = (20 + Math.random() * 18) + 'px';
      p.style.setProperty('--dx', ((Math.random() - 0.5) * 100) + 'px');
      p.style.animationDelay = (Math.random() * 0.5) + 's';
      p.style.animationDuration = (1.6 + Math.random() * 0.9) + 's';
      layer.appendChild(p);
      setTimeout(() => p.remove(), 2700);
    }
  }

  function hashPin(pin) {
    const s = 'duozy-pin-v1:' + String(pin || '');
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  return { sound, confetti, hearts, hashPin };
})();
