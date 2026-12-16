// أدوات مشتركة: النقاط والشارات، الرسائل، القراءة الصوتية، السحب والإفلات
const Game = (() => {
  const KEY = 'rehla_taqa_v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { points: 0, badges: {} }; } catch (e) { return { points: 0, badges: {} }; } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  let state = load();
  function render() {
    document.querySelectorAll('[data-points]').forEach(e => e.textContent = state.points);
    document.querySelectorAll('.badge[data-id]').forEach(b => b.classList.toggle('on', !!state.badges[b.dataset.id]));
  }
  function add(n) { state.points += n; save(state); render(); }
  function badge(id, label) {
    if (!state.badges[id]) { state.badges[id] = 1; save(state); toast('حصلت على شارة: ' + label); }
    render();
  }
  let tt;
  function toast(msg, ms = 2600) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), ms);
  }
  function speak(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ar-SA'; u.rate = .92;
      const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith('ar')); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  // صوت نجاح/خطأ بسيط بدون ملفات
  function beep(ok) {
    try {
      const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(); const g = a.createGain();
      o.connect(g); g.connect(a.destination); o.type = 'sine';
      const f = ok ? [523, 659, 784] : [300, 220]; const t0 = a.currentTime;
      f.forEach((fr, i) => o.frequency.setValueAtTime(fr, t0 + i * .09));
      g.gain.setValueAtTime(.12, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .09 * f.length + .15);
      o.start(t0); o.stop(t0 + .09 * f.length + .2);
    } catch (e) {}
  }
  // اختيار بالضغط ثم الضغط على المكان (ويعمل السحب والإفلات أيضًا) باللمس والفأرة
  function dragDrop(chips, zones, onDrop) {
    let sel = null;
    const pick = c => { if (sel) { sel.style.outline = ''; sel.style.transform = ''; } sel = c; if (c) { c.style.outline = '4px solid #f4a62a'; c.style.outlineOffset = '2px'; c.style.transform = 'scale(1.06)'; } };
    const zoneOf = el => zones.find(z => z.contains(el));
    zones.forEach(z => z.addEventListener('click', e => { if (!sel || chips.some(c => !c.classList.contains('ok') && c.contains(e.target))) return; const c = sel; pick(null); if (!c.classList.contains('ok')) onDrop(c, z); }));
    chips.forEach(chip => {
      chip.addEventListener('pointerdown', e => {
        if (chip.classList.contains('ok')) return;
        e.preventDefault();
        const r = chip.getBoundingClientRect(); let ghost = null; let moved = false;
        const sx = e.clientX, sy = e.clientY, dx = sx - r.left, dy = sy - r.top;
        const move = ev => {
          if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10) return;
          if (!moved) { moved = true; pick(null); ghost = chip.cloneNode(true); ghost.classList.add('drag'); ghost.style.left = r.left + 'px'; ghost.style.top = r.top + 'px'; ghost.style.width = r.width + 'px'; document.body.appendChild(ghost); chip.style.opacity = .35; }
          ghost.style.left = (ev.clientX - dx) + 'px'; ghost.style.top = (ev.clientY - dy) + 'px';
          zones.forEach(z => { const zr = z.getBoundingClientRect(); z.classList.toggle('over', ev.clientX > zr.left && ev.clientX < zr.right && ev.clientY > zr.top && ev.clientY < zr.bottom); });
        };
        const up = ev => {
          document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
          if (!moved) { const zt = zoneOf(chip); if (sel && sel !== chip && zt && zt !== zoneOf(sel)) { const c = sel; pick(null); onDrop(c, zt); } else pick(sel === chip ? null : chip); return; }
          ghost.remove(); chip.style.opacity = 1;
          const z = zones.find(z => { const zr = z.getBoundingClientRect(); return ev.clientX > zr.left && ev.clientX < zr.right && ev.clientY > zr.top && ev.clientY < zr.bottom; });
          zones.forEach(z => z.classList.remove('over'));
          if (z) onDrop(chip, z);
        };
        document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
      });
    });
  }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  document.addEventListener('DOMContentLoaded', render);
  function stars(n) { const base = location.pathname.split('/').filter(Boolean).length > 1 ? '../' : ''; let h = ''; for (let i = 0; i < 3; i++) h += `<img src="${base}assets/img/star.svg" alt="" style="width:40px;margin:0 2px;opacity:${i < n ? 1 : .2}">`; return h; }
  return { stars, add, badge, toast, speak, beep, dragDrop, shuffle, render, get state() { return state; } };
})();
