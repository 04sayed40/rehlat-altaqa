// بيانات شبكة البركة الغذائية + بناء مجسّمات ثلاثية الأبعاد (تعمل في الواقع المعزز المباشر وعلى البطاقة وفي وضع العرض)
const NODES = {
  sun:         { ar: 'الشمس',        role: 'مصدر الطاقة', x: 0.00, y: 0.37, s: .17 },
  grass:       { ar: 'الأعشاب',      role: 'منتِج',        x: -0.27, y: 0.17, s: .17 },
  algae:       { ar: 'الطحالب',      role: 'منتِج',        x: 0.27, y: 0.17, s: .17 },
  grasshopper: { ar: 'الجرادة',      role: 'مستهلِك (آكل أعشاب)', x: -0.40, y: -0.04, s: .16 },
  snail:       { ar: 'الحلزون',      role: 'مستهلِك (آكل أعشاب)', x: 0.02, y: -0.02, s: .15 },
  smallfish:   { ar: 'سمكة صغيرة',   role: 'مستهلِك (آكل أعشاب)', x: 0.40, y: -0.04, s: .15 },
  frog:        { ar: 'الضفدع',       role: 'مستهلِك (آكل لحوم)',  x: -0.25, y: -0.22, s: .16 },
  turtle:      { ar: 'السلحفاة',     role: 'مستهلِك (مزدوج التغذية)', x: 0.13, y: -0.22, s: .17 },
  eagle:       { ar: 'النسر',        role: 'مستهلِك (آكل لحوم)',  x: -0.33, y: -0.39, s: .18 },
  heron:       { ar: 'مالك الحزين',  role: 'مستهلِك (آكل لحوم)',  x: 0.36, y: -0.36, s: .16 },
  decomposers: { ar: 'المحلِّلات',    role: 'محلِّل',        x: 0.43, y: 0.37, s: .14 }
};
// [الغذاء , الآكل] : السهم يشير من الغذاء إلى من يأكله (اتجاه انتقال الطاقة)
const EDGES = [
  ['sun', 'grass'], ['sun', 'algae'],
  ['grass', 'grasshopper'], ['grass', 'turtle'],
  ['algae', 'snail'], ['algae', 'smallfish'],
  ['grasshopper', 'frog'], ['snail', 'turtle'],
  ['smallfish', 'heron'], ['frog', 'heron'], ['frog', 'eagle'], ['turtle', 'eagle']
];
const CHAINS = [
  ['sun', 'grass', 'grasshopper', 'frog', 'heron'],
  ['sun', 'algae', 'snail', 'turtle', 'eagle'],
  ['sun', 'algae', 'smallfish', 'heron']
];
const eatersOf = id => EDGES.filter(e => e[0] === id).map(e => e[1]);
const foodsOf = id => EDGES.filter(e => e[1] === id && e[0] !== 'sun').map(e => e[0]);

// تحليل «ماذا لو اختفى؟» – يولّد النتائج والنص تلقائياً من الشبكة
function whatIf(id) {
  const n = NODES[id];
  const hurt = eatersOf(id).filter(x => x !== 'decomposers');
  const grow = foodsOf(id);
  const shrink = [...new Set(grow.flatMap(foodsOf))].filter(x => !hurt.includes(x) && x !== id);
  const lines = [];
  if (id === 'sun') {
    lines.push('بدون الشمس لا تستطيع الأعشاب والطحالب صنع غذائها، فتنقطع الطاقة عن الشبكة كلها.');
    return { hurt: Object.keys(NODES).filter(k => k !== 'sun'), grow: [], shrink: [], lines };
  }
  if (id === 'decomposers') {
    lines.push('تتراكم بقايا النباتات والحيوانات، ولا تعود الأملاح المعدنية إلى التربة والماء، فتضعف المنتِجات مع الوقت.');
    return { hurt: ['grass', 'algae'], grow: [], shrink: [], lines };
  }
  hurt.forEach(h => {
    const other = foodsOf(h).filter(f => f !== id);
    lines.push(other.length
      ? `${NODES[h].ar}: فقد أحد مصادر غذائه، لكنه يستطيع أن يأكل ${other.map(o => NODES[o].ar).join(' و')} (الشبكة تعطيه بديلاً).`
      : `${NODES[h].ar}: فقد غذاءه الوحيد في هذه الشبكة، فيقلّ عدده وقد يضطر إلى الرحيل.`);
  });
  grow.forEach(g => lines.push(`${NODES[g].ar}: قلّ من يأكله، فقد يزداد عدده.`));
  shrink.forEach(s => lines.push(`${NODES[s].ar}: قد يقلّ؛ لأن من يتغذى عليه أصبح أكثر عدداً.`));
  if (!lines.length) lines.push('لا يأكله أحد في هذه الشبكة، لكنه يتأثر إذا قلّ غذاؤه.');
  return { hurt, grow, shrink, lines };
}


// ———————————————————— المجسّمات ————————————————————
// المخلوقات واللوح منحوتة في Blender ومصدّرة بصيغة glTF مع حركاتها (assets/ar/pond.glb)
const M3 = (() => {
  const T = AFRAME.THREE;
  // لوحة اسم تواجه الكاميرا دائماً
  function label(text) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 150;
    const c = cv.getContext('2d');
    const draw = () => {
      c.clearRect(0, 0, 512, 150);
      c.font = '78px Lalezar, "Readex Pro", sans-serif'; c.direction = 'rtl';
      const w = Math.min(490, c.measureText(text).width + 70), x = (512 - w) / 2;
      c.fillStyle = '#fffaf0'; c.strokeStyle = '#3b2a1a'; c.lineWidth = 9;
      c.beginPath(); c.roundRect(x, 18, w, 112, 56); c.fill(); c.stroke();
      c.fillStyle = '#3b2a1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 80);
      tex.needsUpdate = true;
    };
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    draw(); if (document.fonts) document.fonts.load('78px Lalezar').then(draw).catch(() => {});
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(.26, .26 * 150 / 512, 1); sp.renderOrder = 20;
    return sp;
  }

  let P = null;
  const load = url => P || (P = new Promise((ok, no) => new T.GLTFLoader().load(url, ok, undefined, no)));
  return { label, load };
})();

// ———————————————————— مكوّن الشبكة ————————————————————
// تخطيط الشبكة: x و y من NODES تتحول إلى أرض اللوح (x , z) ، والشمس والنسر في الهواء
const LIFT = { sun: .36, eagle: 0 };
const BIG = { grasshopper: 1.3, decomposers: 1.3, snail: 1.1 };
AFRAME.registerComponent('food-web', {
  schema: { src: { default: '../assets/ar/pond.glb' } },
  init() {
    const T = AFRAME.THREE, K = 1.25;
    this.nodes = {}; this.edges = []; this.dots = []; this.mode = 'flow'; this.removed = null; this.highlight = null;
    const group = new T.Group(); this.el.object3D.add(group); this.group = group;
    group.add(new T.HemisphereLight(0xfff6e8, 0x5a6a3a, 1.0));
    const sun = new T.DirectionalLight(0xfff1d6, 2.2); sun.position.set(-.8, 1.8, 1.0); group.add(sun);
    const shadowMat = new T.MeshBasicMaterial({ color: 0x2b3a1f, transparent: true, opacity: .15, depthWrite: false });
    Object.entries(NODES).forEach(([id, n], i) => {
      const sc = n.s * 1.3 * (BIG[id] || 1), x = n.x * K, z = -n.y * K, y = LIFT[id] || 0;
      const g = null, mats = [];
      // ظل ناعم وحلقة تمييز على الأرض
      const sh = new T.Mesh(new T.CircleGeometry(sc * .42, 28), shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.set(x, .007, z); group.add(sh);
      const ring = new T.Mesh(new T.RingGeometry(sc * .5, sc * .62, 40), new T.MeshBasicMaterial({ color: 0xf6c445, transparent: true, opacity: 0, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, .01, z); group.add(ring);
      const lb = M3.label(n.ar); lb.position.set(x, y + sc * 1.02 + .035, z); group.add(lb);
      this.nodes[id] = { g, mats, ring, lb, i, c: new T.Vector3(x, y + sc * .45, z), r: sc * .42 };
    });
    // أسهم ثلاثية الأبعاد مقوّسة من الغذاء إلى من يأكله
    EDGES.forEach(([a, b]) => {
      const A = this.nodes[a], Bn = this.nodes[b];
      const dir = Bn.c.clone().sub(A.c); dir.y = 0; dir.normalize();
      const start = A.c.clone().add(dir.clone().multiplyScalar(A.r)), end = Bn.c.clone().sub(dir.clone().multiplyScalar(Bn.r + .01));
      const mid = start.clone().add(end).multiplyScalar(.5); mid.y = Math.max(start.y, end.y) + .06 + start.distanceTo(end) * .18;
      const curve = new T.QuadraticBezierCurve3(start, mid, end);
      const mat = new T.MeshBasicMaterial({ color: 0x4a3320, transparent: true, opacity: .9 });
      const tube = new T.Mesh(new T.TubeGeometry(curve, 24, .0055, 6), mat);
      const tan = curve.getTangent(1).normalize();
      const head = new T.Mesh(new T.ConeGeometry(.017, .045, 10), mat);
      head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tan); head.position.copy(end.clone().sub(tan.clone().multiplyScalar(.012)));
      group.add(tube); group.add(head);
      const e = { a, b, curve, mat }; this.edges.push(e);
      for (let k = 0; k < 2; k++) {
        const d = new T.Mesh(new T.SphereGeometry(.012, 12, 8), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true }));
        d.renderOrder = 6; group.add(d); this.dots.push({ mesh: d, e, t: k * .5 + Math.random() * .2 });
      }
    });
    this.load();
  },
  load() {
    M3.load(this.data.src).then(gltf => {
      const sc = gltf.scene; this.group.add(sc);
      Object.entries(this.nodes).forEach(([id, n]) => {
        const g = sc.getObjectByName(id); if (!g) return;
        g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); n.mats.push(o.material); } });
        g.userData.ry = g.rotation.y; n.g = g;
      });
      this.mixer = new AFRAME.THREE.AnimationMixer(sc);
      gltf.animations.forEach(c => this.mixer.clipAction(c).play());
      this.refresh(); this.el.emit('models-loaded');
    }).catch(e => console.error('pond.glb', e));
  },
  setMode(mode) { this.mode = mode; this.removed = null; this.highlight = null; this.result = null; this.revealed = false; this.refresh(); },
  setChain(i) { this.mode = 'chain'; this.highlight = CHAINS[i]; this.refresh(); },
  remove(id) { this.mode = 'whatif'; this.removed = id; this.result = whatIf(id); this.revealed = false; this.refresh(); return this.result; },
  reveal() { this.revealed = true; this.refresh(); },
  refresh() {
    const on = this.highlight, rm = this.removed, res = this.result, rev = this.revealed;
    Object.entries(this.nodes).forEach(([id, n]) => {
      let op = 1, ring = 0, col = 0xf6c445;
      if (on && !on.includes(id)) op = .25;
      if (on && on.includes(id)) ring = .9;
      if (rm) {
        if (id === rm) op = .12;
        if (rev && res) {
          if (res.hurt.includes(id)) { ring = .95; col = 0xe2725b; }
          if (res.grow.includes(id)) { ring = .95; col = 0x5c8f3a; }
          if (res.shrink.includes(id)) { ring = .95; col = 0xf08a24; }
        }
      }
      n.mats.forEach(m => { const tr = op < 1; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = m.isMeshBasicMaterial && tr ? op * .35 : op; m.depthWrite = !tr; });
      n.lb.material.opacity = Math.max(op, .35);
      n.ring.material.opacity = ring; n.ring.material.color.setHex(col);
    });
    this.edges.forEach(e => {
      let c = 0x4a3320, o = .9;
      if (on) { const ia = on.indexOf(e.a), ib = on.indexOf(e.b); const inChain = ia > -1 && ib === ia + 1; c = inChain ? 0xe0a21c : 0x4a3320; o = inChain ? 1 : .15; }
      if (rm && (e.a === rm || e.b === rm)) { c = 0xe2725b; o = 1; }
      e.mat.color.setHex(c); e.mat.opacity = o;
    });
  },
  tick(t, dt) {
    const sp = (dt || 16) / 1000 * .45;
    this.dots.forEach(d => {
      const e = d.e; let visible = this.mode === 'flow' || (this.mode === 'chain' && this.highlight && this.highlight.indexOf(e.b) === this.highlight.indexOf(e.a) + 1 && this.highlight.includes(e.a));
      if (this.removed && (e.a === this.removed || e.b === this.removed)) visible = false;
      if (this.mode === 'whatif' && !this.removed) visible = true;
      d.mesh.visible = visible; if (!visible) return;
      d.t = (d.t + sp) % 1;
      e.curve.getPoint(d.t, d.mesh.position);
      d.mesh.material.opacity = Math.sin(d.t * Math.PI);
    });
    if (this.mixer) this.mixer.update(Math.min(dt || 16, 50) / 1000);
    Object.values(this.nodes).forEach(n => { if (n.g) n.g.rotation.y = n.g.userData.ry + Math.sin(t / 1600 + n.i) * .3; });
  }
});
