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


// ———————————————————— مجسّمات كرتونية ثلاثية الأبعاد ————————————————————
// كل مخلوق مبنيّ من أشكال بسيطة بإضاءة كرتونية وحدّ داكن حوله، وارتفاعه نحو وحدة واحدة وقاعدته على y = 0
const M3 = (() => {
  const T = AFRAME.THREE;
  let grad = null;
  const G = () => {
    if (grad) return grad;
    grad = new T.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, T.RedFormat);
    grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true; return grad;
  };
  const INK = 0x3b2a1a;
  // جسم بلون كرتوني + حدّ خارجي (طريقة الغلاف المقلوب)
  function part(geo, color, o = {}) {
    const m = new T.Mesh(geo, new T.MeshToonMaterial({ color, gradientMap: G() }));
    if (o.outline !== false) {
      const ol = new T.Mesh(geo, new T.MeshBasicMaterial({ color: INK, side: T.BackSide }));
      ol.scale.setScalar(o.ol || 1.08); m.add(ol);
    }
    if (o.p) m.position.set(...o.p);
    if (o.r) m.rotation.set(...o.r);
    if (o.s) m.scale.set(...o.s);
    if (o.name) m.name = o.name;
    return m;
  }
  const flat = (geo, color, o = {}) => part(geo, color, { ...o, outline: false });
  const S = (r, w = 18, h = 14) => new T.SphereGeometry(r, w, h);
  const C = (rt, rb, h, n = 14) => new T.CylinderGeometry(rt, rb, h, n);
  const K = (r, h, n = 12) => new T.ConeGeometry(r, h, n);
  const CAP = (r, l) => new T.CapsuleGeometry(r, l, 6, 12);
  // عين كرتونية: بياض + بؤبؤ + لمعة
  function eye(r, p, look = [0, 0, 1]) {
    const g = new T.Group(); g.position.set(...p);
    g.add(part(S(r), 0xffffff, { ol: 1.12 }));
    const pu = flat(S(r * .58), 0x1b1b1b); pu.position.set(look[0] * r * .55, look[1] * r * .55, look[2] * r * .55); g.add(pu);
    const hl = flat(S(r * .2, 8, 6), 0xffffff); hl.position.set(look[0] * r * .55 + r * .2, look[1] * r * .55 + r * .25, look[2] * r * .9); g.add(hl);
    return g;
  }
  const smile = (r, p, col = INK) => flat(new T.TorusGeometry(r, r * .2, 6, 16, Math.PI), col, { p, r: [0, 0, Math.PI] });
  const cheek = (r, p) => { const m = flat(S(r, 10, 8), 0xff9aa2); m.position.set(...p); m.scale.set(1, .6, .4); return m; };

  const B = {
    sun() {
      const g = new T.Group();
      const rays = new T.Group(); rays.name = 'rays'; rays.position.y = .5;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        rays.add(part(K(.075, .2, 6), i % 2 ? 0xffa94d : 0xffc93c, { p: [Math.cos(a) * .42, Math.sin(a) * .42, 0], r: [0, 0, a - Math.PI / 2] }));
      }
      g.add(rays);
      g.add(part(S(.34, 24, 18), 0xffd43b, { p: [0, .5, 0] }));
      g.add(eye(.065, [-.12, .57, .29]), eye(.065, [.12, .57, .29]));
      g.add(smile(.1, [0, .45, .31]), cheek(.05, [-.21, .46, .27]), cheek(.05, [.21, .46, .27]));
      return g;
    },
    grass() {
      const g = new T.Group();
      g.add(part(S(.32), 0x4f9a3a, { p: [0, .05, 0], s: [1.2, .45, 1] }));
      const blades = [[-.25, .75, -.1, .2], [-.12, .95, -.15, .08], [0, 1, -.05, 0], [.13, .9, -.12, -.1], [.27, .7, -.05, -.22], [-.2, .6, .12, .25], [.2, .62, .12, -.2]];
      blades.forEach(([x, h, z, t], i) => g.add(part(K(.06, h, 5), i % 2 ? 0x74c043 : 0x5fae3a, { p: [x, h / 2 + .05, z], r: [0, 0, t], name: 'sway' })));
      [[-.08, .95, -.2], [.1, .85, -.22]].forEach(([x, h, z]) => {
        g.add(part(C(.012, .012, h, 6), 0x6a8f3a, { p: [x, h / 2 + .05, z], outline: false }));
        g.add(part(CAP(.045, .14), 0x8b5a2b, { p: [x, h + .05, z] }));
      });
      g.add(eye(.06, [-.09, .2, .3]), eye(.06, [.09, .2, .3]), smile(.05, [0, .12, .33]));
      return g;
    },
    algae() {
      const g = new T.Group();
      g.add(flat(C(.48, .48, .04, 28), 0x66c6e6, { p: [0, .02, 0] }));
      [[-.2, .14, -.08, .2], [.18, .14, -.1, .19], [0, .2, -.15, .22], [-.1, .12, .12, .17], [.12, .12, .1, .16], [0, .3, 0, .2]]
        .forEach(([x, y, z, r], i) => g.add(part(S(r), i % 2 ? 0x5aa642 : 0x6fbf4a, { p: [x, y, z], s: [1, .75, 1], name: 'pulse' })));
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(part(new T.TorusGeometry(.07, .022, 6, 12, Math.PI * 1.3), 0x3f8f35, { p: [Math.cos(a) * .3, .32, Math.sin(a) * .3], r: [0, a, 0] })); }
      g.add(eye(.055, [-.08, .34, .16]), eye(.055, [.08, .34, .16]), smile(.04, [0, .27, .19]));
      return g;
    },
    grasshopper() {
      const g = new T.Group(), b = new T.Group(); b.name = 'hop'; g.add(b);
      const green = 0x8cc63f, dk = 0x5b8f28;
      b.add(part(CAP(.13, .42), green, { p: [-.05, .38, 0], r: [0, 0, Math.PI / 2 - .15] }));
      b.add(part(S(.16), green, { p: [.3, .48, 0] }));
      b.add(eye(.06, [.38, .55, .09], [.5, 0, 1]), eye(.06, [.38, .55, -.09], [.5, 0, -1]));
      b.add(smile(.04, [.44, .43, .04]));
      [-1, 1].forEach(sd => {
        b.add(part(CAP(.055, .32), dk, { p: [-.12, .5, .14 * sd], r: [0, 0, -.9] }));         // فخذ خلفية
        b.add(part(C(.02, .02, .42, 6), dk, { p: [-.3, .27, .17 * sd], r: [0, 0, .5] }));       // ساق خلفية
        b.add(part(C(.018, .018, .3, 6), dk, { p: [.12, .2, .12 * sd], r: [0, 0, -.25] }));
        b.add(part(C(.018, .018, .28, 6), dk, { p: [.24, .2, .1 * sd], r: [0, 0, .3] }));
        b.add(part(C(.01, .01, .45, 5), dk, { p: [.4, .78, .05 * sd], r: [.2 * sd, 0, -.45], outline: false }));
      });
      g.rotation.y = -.5; return g;
    },
    snail() {
      const g = new T.Group();
      g.add(part(CAP(.11, .55), 0xf3d29b, { p: [0, .11, 0], r: [0, 0, Math.PI / 2] }));
      g.add(part(CAP(.1, .18), 0xf3d29b, { p: [.3, .25, 0], r: [0, 0, -.35] }));
      [-1, 1].forEach(sd => { g.add(part(C(.015, .015, .22, 6), 0xe8c07e, { p: [.36, .44, .05 * sd], r: [.2 * sd, 0, -.3] })); g.add(eye(.045, [.39, .56, .07 * sd])); });
      g.add(smile(.035, [.38, .23, .09]));
      g.add(part(S(.3, 22, 18), 0xc98a4b, { p: [-.07, .42, 0], s: [1, 1, .75] }));
      g.add(flat(new T.TorusGeometry(.17, .035, 8, 26), 0x8b5a2b, { p: [-.07, .42, .22] }));
      g.add(flat(new T.TorusGeometry(.08, .03, 8, 20), 0x8b5a2b, { p: [-.07, .42, .23] }));
      g.rotation.y = -.35; return g;
    },
    smallfish() {
      const g = new T.Group(), f = new T.Group(); f.name = 'swim'; f.position.y = .4; g.add(f);
      f.add(part(S(.3, 22, 16), 0xff922b, { s: [1.35, .9, .7] }));
      f.add(part(K(.2, .3, 4), 0xff6b2b, { p: [-.5, 0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, .35], name: 'tail' }));
      f.add(part(K(.12, .2, 4), 0xff6b2b, { p: [0, .3, 0], s: [1.4, 1, .3] }));
      f.add(part(K(.08, .16, 4), 0xffa94d, { p: [.05, -.12, .2], r: [.6, 0, 1.2], s: [1, 1, .3] }));
      f.add(eye(.075, [.25, .07, .17], [.4, 0, 1]), eye(.075, [.25, .07, -.17], [.4, 0, -1]));
      f.add(smile(.05, [.38, -.06, .08]));
      g.add(flat(new T.TorusGeometry(.3, .02, 6, 28), 0xffffff, { p: [0, .03, 0], r: [Math.PI / 2, 0, 0], name: 'ripple' }));
      g.rotation.y = -.35; return g;
    },
    frog() {
      const g = new T.Group(), b = new T.Group(); b.name = 'hop'; g.add(b);
      g.add(flat(new T.CylinderGeometry(.46, .46, .04, 28, 1, false, .35, Math.PI * 2 - .7), 0x5c9e31, { p: [0, .02, 0] }));
      const green = 0x7ac943;
      b.add(part(S(.3), green, { p: [0, .3, 0], s: [1.15, .85, 1] }));
      b.add(part(S(.2), 0xd8f0a8, { p: [0, .25, .16], s: [1.1, .9, .6], outline: false }));
      [-1, 1].forEach(sd => {
        b.add(part(S(.11), green, { p: [.15 * sd, .52, .05] }));
        b.add(eye(.075, [.15 * sd, .56, .13]));
        b.add(part(S(.13), green, { p: [.3 * sd, .12, -.02], s: [1, .55, 1.4] }));
        b.add(part(S(.07), green, { p: [.17 * sd, .07, .26], s: [1.2, .5, 1] }));
      });
      b.add(flat(new T.TorusGeometry(.13, .02, 6, 16, Math.PI), INK, { p: [0, .36, .26], r: [0, 0, Math.PI] }));
      b.add(cheek(.05, [-.22, .33, .22]), cheek(.05, [.22, .33, .22]));
      return g;
    },
    turtle() {
      const g = new T.Group();
      g.add(part(new T.SphereGeometry(.36, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0x6b8e23, { p: [0, .12, 0], s: [1, .9, 1.1] }));
      g.add(flat(new T.TorusGeometry(.36, .04, 8, 30), 0x8a6d3b, { p: [0, .12, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.1, 1] }));
      [[0, .44, 0, .09], [.17, .36, .12, .07], [-.17, .36, .12, .07], [.17, .36, -.12, .07], [-.17, .36, -.12, .07]]
        .forEach(([x, y, z, r]) => g.add(flat(S(r, 6, 4), 0x556b2f, { p: [x, y, z], s: [1, .3, 1] })));
      const skin = 0x9ccc65;
      [[.25, .3], [-.25, .3], [.25, -.3], [-.25, -.3]].forEach(([x, z]) => g.add(part(CAP(.07, .08), skin, { p: [x, .08, z] })));
      const head = new T.Group(); head.name = 'head'; head.position.set(0, .2, .45); g.add(head);
      head.add(part(S(.13), skin, { s: [1, .95, 1.2] }));
      head.add(eye(.045, [-.07, .06, .1]), eye(.045, [.07, .06, .1]), smile(.04, [0, -.03, .15]));
      g.add(part(K(.04, .1, 6), skin, { p: [0, .1, -.44], r: [-Math.PI / 2, 0, 0] }));
      g.rotation.y = .4; return g;
    },
    eagle() {
      const g = new T.Group(), b = new T.Group(); b.name = 'fly'; b.position.y = .5; g.add(b);
      g.add(part(new T.DodecahedronGeometry(.2), 0x9e9e9e, { p: [0, .06, 0], s: [1.3, .55, 1] }));
      const brown = 0x7b4a24;
      b.add(part(S(.24), brown, { s: [.85, 1.25, .8] }));
      b.add(part(S(.15), 0xf6f1e7, { p: [0, .32, .05] }));
      b.add(part(K(.05, .14, 8), 0xffc533, { p: [0, .29, .22], r: [Math.PI / 2, 0, 0] }));
      b.add(eye(.045, [-.07, .36, .14]), eye(.045, [.07, .36, .14]));
      b.add(part(K(.14, .22, 5), 0x5e3617, { p: [0, -.36, -.05], r: [Math.PI, 0, 0], s: [1.3, 1, .4] }));
      [-1, 1].forEach(sd => {
        const w = new T.Group(); w.name = 'wing' + sd; w.position.set(.16 * sd, .08, 0); b.add(w);
        w.add(part(S(.16), brown, { p: [.18 * sd, 0, 0], s: [1.25, .22, .8] }));
        [0, 1, 2].forEach(k => w.add(part(S(.07, 10, 8), 0x5e3617, { p: [(.36 + k * .03) * sd, .02, -.1 + k * .09], s: [1.6, .3, .7] })));
        b.add(part(C(.02, .02, .14, 6), 0xffc533, { p: [.07 * sd, -.32, .04] }));
      });
      return g;
    },
    heron() {
      const g = new T.Group();
      g.add(flat(new T.TorusGeometry(.2, .015, 6, 24), 0xffffff, { p: [0, .02, 0], r: [Math.PI / 2, 0, 0] }));
      const yel = 0xf5b041;
      [-1, 1].forEach(sd => g.add(part(C(.018, .018, .42, 6), yel, { p: [.05 * sd, .21, 0] })));
      g.add(part(S(.18), 0xaab6c4, { p: [-.04, .5, 0], s: [1.5, .9, .9], r: [0, 0, .3] }));
      g.add(part(K(.12, .22, 6), 0x7f8c9b, { p: [-.28, .43, 0], r: [0, 0, 1.9], s: [1, 1, .6] }));
      const neck = new T.Group(); neck.name = 'neck'; neck.position.set(.12, .58, 0); g.add(neck);
      neck.add(part(C(.04, .05, .3, 8), 0xdfe5ec, { p: [.04, .14, 0], r: [0, 0, -.25] }));
      neck.add(part(S(.085), 0xf2f5f8, { p: [.1, .32, 0] }));
      neck.add(part(K(.035, .28, 8), yel, { p: [.3, .3, 0], r: [0, 0, -Math.PI / 2 - .1] }));
      neck.add(part(K(.015, .16, 5), 0x222222, { p: [-.04, .36, 0], r: [0, 0, 1.6], outline: false }));
      neck.add(eye(.032, [.14, .35, .06], [.4, 0, 1]), eye(.032, [.14, .35, -.06], [.4, 0, -1]));
      g.rotation.y = -.6; return g;
    },
    decomposers() {
      const g = new T.Group();
      g.add(part(S(.42), 0x8d6e4b, { p: [0, 0, 0], s: [1, .22, .9] }));
      const mush = (x, z, h, r, sc) => {
        const m = new T.Group(); m.position.set(x, .05, z); m.scale.setScalar(sc); g.add(m);
        m.add(part(C(.07, .09, h, 12), 0xf3e5c8, { p: [0, h / 2, 0] }));
        m.add(part(new T.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xa0522d, { p: [0, h - .02, 0], s: [1, .75, 1] }));
        [[.08, .07, .1], [-.1, .05, .06], [0, .1, -.06], [.03, .04, .16]].forEach(([a, b, c]) => m.add(flat(S(.03, 8, 6), 0xfff4e0, { p: [a * r / .22, h - .02 + b * r / .22, c * r / .22] })));
        m.add(eye(.03, [-.035, h * .55, .08]), eye(.03, [.035, h * .55, .08]));
        return m;
      };
      mush(-.13, -.05, .42, .22, 1); mush(.18, -.1, .3, .17, .9);
      const curve = new T.CatmullRomCurve3([[-.25, .06, .2], [-.1, .1, .25], [.05, .05, .22], [.2, .09, .25], [.28, .16, .22]].map(p => new T.Vector3(...p)));
      const worm = new T.Group(); worm.name = 'worm'; g.add(worm);
      worm.add(part(new T.TubeGeometry(curve, 30, .04, 8), 0xf48fb1));
      worm.add(part(S(.05), 0xf48fb1, { p: [.28, .17, .22] }));
      worm.add(eye(.022, [.27, .2, .27]), eye(.022, [.31, .2, .25]));
      [[-.32, .05, -.1], [.32, .05, .02], [-.02, .05, .3]].forEach(p => g.add(part(K(.03, .12, 4), 0x6cae3c, { p })));
      return g;
    }
  };

  // حركات خفيفة تُظهر أن المجسّم ثلاثي الأبعاد
  function animate(id, g, t, i) {
    const s = t / 1000;
    g.rotation.y = g.userData.ry + Math.sin(s * .6 + i) * .35;
    const f = n => g.getObjectByName(n);
    switch (id) {
      case 'sun': f('rays').rotation.z = s * .4; break;
      case 'eagle': { const b = f('fly'); f('wing1').rotation.z = .35 + Math.sin(s * 3) * .3; f('wing-1').rotation.z = -.35 - Math.sin(s * 3) * .3; break; }
      case 'smallfish': { const w = f('swim'); w.position.y = .4 + Math.sin(s * 2.2) * .05; w.rotation.y = Math.sin(s * 3) * .2; f('tail').rotation.y = Math.sin(s * 9) * .5; const r = f('ripple'); const k = (s * .7) % 1; r.scale.setScalar(.6 + k); r.material.opacity = 1 - k; r.material.transparent = true; break; }
      case 'frog': case 'grasshopper': { const h = f('hop'); const k = (s + i) % 3.2; h.position.y = k < .5 ? Math.sin(k / .5 * Math.PI) * .18 : 0; break; }
      case 'heron': f('neck').rotation.z = Math.sin(s * 1.3) * .12; break;
      case 'turtle': f('head').position.z = .45 + Math.sin(s * 1.5) * .04; break;
      case 'grass': g.children.forEach(c => { if (c.name === 'sway') c.rotation.x = Math.sin(s * 1.6 + c.position.x * 9) * .08; }); break;
      case 'algae': g.children.forEach((c, k) => { if (c.name === 'pulse') c.scale.y = .75 + Math.sin(s * 2 + k) * .06; }); break;
      case 'decomposers': f('worm').position.x = Math.sin(s * 1.2) * .03; break;
    }
  }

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

  // اللوح: أرض عشبية وبركة ماء
  function board() {
    const g = new T.Group();
    const W = .74, D = .68, r = .16, sh = new T.Shape();
    sh.moveTo(-W + r, -D); sh.lineTo(W - r, -D); sh.quadraticCurveTo(W, -D, W, -D + r); sh.lineTo(W, D - r); sh.quadraticCurveTo(W, D, W - r, D);
    sh.lineTo(-W + r, D); sh.quadraticCurveTo(-W, D, -W, D - r); sh.lineTo(-W, -D + r); sh.quadraticCurveTo(-W, -D, -W + r, -D);
    const geo = new T.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2 });
    const top = new T.MeshToonMaterial({ color: 0x8cc75a, gradientMap: G() }), side = new T.MeshToonMaterial({ color: 0x9a6b3f, gradientMap: G() });
    const m = new T.Mesh(geo, [top, side]); m.rotation.x = -Math.PI / 2; m.position.y = -.062; g.add(m);
    const ell = (rx, rz, y, color) => { const e = flat(new T.CircleGeometry(1, 48), color, { p: [.42, y, .1], r: [-Math.PI / 2, 0, 0] }); e.scale.set(rx, rz, 1); g.add(e); return e; };
    ell(.31, .55, .001, 0xf1dca7); ell(.27, .5, .003, 0x74c0fc); ell(.17, .34, .005, 0x5aa9e6);
    [[-.6, -.55], [-.05, -.45], [-.62, .3], [.05, .58], [-.1, .2]].forEach(([x, z], k) => g.add(flat(S(.025 + k % 2 * .01, 8, 6), k % 2 ? 0xffe066 : 0xffffff, { p: [x, .01, z], s: [1, .4, 1] })));
    g.userData.mats = [top, side];
    return g;
  }
  return { B, animate, label, board, part, flat };
})();

// ———————————————————— مكوّن الشبكة ————————————————————
// تخطيط الشبكة: x و y من NODES تتحول إلى أرض اللوح (x , z) ، والشمس والنسر في الهواء
const LIFT = { sun: .36, eagle: 0 };
const BIG = { grasshopper: 1.3, decomposers: 1.3, snail: 1.1 };
AFRAME.registerComponent('food-web', {
  init() {
    const T = AFRAME.THREE, K = 1.25;
    this.nodes = {}; this.edges = []; this.dots = []; this.mode = 'flow'; this.removed = null; this.highlight = null;
    const group = new T.Group(); this.el.object3D.add(group); this.group = group;
    group.add(new T.HemisphereLight(0xffffff, 0x7a6a4a, 1.25));
    const sun = new T.DirectionalLight(0xffffff, 1.35); sun.position.set(-.6, 1.6, 1.2); group.add(sun);
    group.add(M3.board());
    const shadowMat = new T.MeshBasicMaterial({ color: 0x2b3a1f, transparent: true, opacity: .15, depthWrite: false });
    Object.entries(NODES).forEach(([id, n], i) => {
      const sc = n.s * 1.3 * (BIG[id] || 1), x = n.x * K, z = -n.y * K, y = LIFT[id] || 0;
      const g = M3.B[id](); g.userData.ry = g.rotation.y; g.scale.setScalar(sc); g.position.set(x, y, z); group.add(g);
      const mats = []; g.traverse(o => { if (o.material) mats.push(o.material); });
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
    Object.entries(this.nodes).forEach(([id, n]) => M3.animate(id, n.g, t, n.i));
  }
});
