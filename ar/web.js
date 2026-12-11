// بيانات شبكة البركة الغذائية + بناء المشهد ثلاثي الأبعاد (يعمل داخل الواقع المعزز وفي وضع العرض بدون كاميرا)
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

AFRAME.registerComponent('food-web', {
  schema: { base: { default: '../assets/ar/' } },
  init() {
    const el = this.el, THREE = AFRAME.THREE;
    this.nodes = {}; this.edges = []; this.dots = []; this.mode = 'flow'; this.removed = null; this.highlight = null;
    const group = new THREE.Group(); el.object3D.add(group); this.group = group;
    const loader = new THREE.TextureLoader();
    // لوح شبه شفاف خلف الشبكة ليسهل قراءتها فوق صورة البطاقة
    const back = new THREE.Mesh(new THREE.PlaneGeometry(.98, .915), new THREE.MeshBasicMaterial({ color: 0xfff8ea, transparent: true, opacity: .8, depthWrite: false }));
    back.position.z = .01; back.renderOrder = 1; group.add(back);
    // البطاقات (الكائنات)
    Object.entries(NODES).forEach(([id, n], i) => {
      const tex = loader.load(this.data.base + id + '.webp'); tex.colorSpace = THREE.SRGBColorSpace;
      const h = n.s * (520 / 440);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(n.s, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      m.position.set(n.x, n.y, .06 + (i % 3) * .01); m.renderOrder = 5; m.userData.id = id;
      // حلقة التمييز
      const ring = new THREE.Mesh(new THREE.RingGeometry(n.s * .52, n.s * .6, 40), new THREE.MeshBasicMaterial({ color: 0xf6c445, transparent: true, opacity: 0 }));
      ring.position.set(n.x, n.y + .012, .05); ring.renderOrder = 4;
      group.add(m); group.add(ring);
      this.nodes[id] = { mesh: m, ring, pop: 0 };
    });
    // الأسهم
    EDGES.forEach(([a, b]) => {
      const A = new THREE.Vector3(NODES[a].x, NODES[a].y, .03), B = new THREE.Vector3(NODES[b].x, NODES[b].y, .03);
      const dir = B.clone().sub(A); const len = dir.length(); dir.normalize();
      const start = A.clone().add(dir.clone().multiplyScalar(NODES[a].s * .55));
      const end = B.clone().sub(dir.clone().multiplyScalar(NODES[b].s * .62));
      const L = start.distanceTo(end);
      const mat = new THREE.MeshBasicMaterial({ color: 0x4a3320, transparent: true, opacity: .9 });
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(L - .03, .017), mat);
      const head = new THREE.Mesh(new THREE.CircleGeometry(.032, 3), mat);
      const ang = Math.atan2(dir.y, dir.x);
      shaft.position.copy(start.clone().add(end).multiplyScalar(.5).sub(dir.clone().multiplyScalar(.015))); shaft.rotation.z = ang;
      head.position.copy(end.clone().sub(dir.clone().multiplyScalar(.012))); head.rotation.z = ang; // مثلث متجه للأمام
      shaft.renderOrder = head.renderOrder = 3;
      group.add(shaft); group.add(head);
      this.edges.push({ a, b, start, end, mat });
      // نقاط الطاقة المتحركة
      for (let k = 0; k < 2; k++) {
        const d = new THREE.Mesh(new THREE.CircleGeometry(.014, 16), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true }));
        d.renderOrder = 6; group.add(d); this.dots.push({ mesh: d, e: this.edges[this.edges.length - 1], t: k * .5 + Math.random() * .2 });
      }
    });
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
      n.mesh.material.opacity = op; n.ring.material.opacity = ring; n.ring.material.color.setHex(col);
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
      d.mesh.position.lerpVectors(e.start, e.end, d.t); d.mesh.position.z = .045;
      d.mesh.material.opacity = Math.sin(d.t * Math.PI);
    });
    Object.values(this.nodes).forEach((n, i) => { n.mesh.position.z = .06 + Math.sin(t / 600 + i) * .006; });
  }
});
