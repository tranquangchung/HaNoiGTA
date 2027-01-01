// story_cast.js — who the story people are: a real, animated body for every mission giver
// and bystander, with the same face, hair and clothes each time they turn up.
// tpl: 0 Casual 1 Casual2 2 Farmer 3 Punk 4 Suit (men) · 6 Casual 7 Formal (women); 5 and 8 wear a hard hat
const GREY = 0xc9ccd1, WHITE = 0xe9e9ea, BLACK = 0x1a1614;
// Bác Xa home kit 24/25: body split down the middle, navy trim, gold number
const KIT_NAVY = 0x111a3a, KIT_GOLD = 0xe3b23c;
const KIT_FLIP = 0;                                       // 1 = swap the two halves
const CAST = {
  'Cô Lụa': { tpl: 6, shirt: 0xe0567a, pants: 0x2c2c34, hair: BLACK, add: ['cone'] },
  'John': { tpl: 1, shirt: 0x4fb3bf, pants: 0xc8b48a, hair: 0xd9a441, skin: 0xf3c9a5, add: ['bag'], sy: 1.06 },
  'Ông Tài': { tpl: 4, shirt: 0x6b7a8f, pants: 0x3b3f4a, hair: GREY },
  'Chú bảo vệ': { tpl: 1, shirt: 0x3f6fb0, pants: 0x25324a, hair: BLACK, add: ['cap'], cap: 0x25324a },
  'Nhóm khách': { tpl: 6, shirt: 0xf2a65a, pants: 0x42506b },
  'Cô Hạnh': { tpl: 6, shirt: 0xd8483c, pants: 0x2c2c34, hair: BLACK, add: ['bun'] },
  'Cô giáo': { tpl: 6, shirt: 0x6fa8dc, pants: 0x2c2c34, hair: BLACK, add: ['bun'] },
  'Béo': { tpl: 0, shirt: 0xffb84d, pants: 0x3d5a80, hair: BLACK, wide: 1.28 },
  'Minh': { tpl: 0, shirt: 0x4a90d0, pants: 0x2b2f38, hair: BLACK },
  'Còi': { tpl: 1, shirt: 0x7fd8ff, pants: 0x34495e, hair: BLACK, wide: 0.86 },
  'Bà Tư': { tpl: 6, shirt: 0x8d5a97, pants: 0x1f1f24, hair: GREY, add: ['bun'], sy: 0.93 },
  'Cô đồng nát': { tpl: 6, shirt: 0x7a6a4f, pants: 0x2c2c34, hair: GREY, add: ['bun'], sy: 0.93 },
  'Lớp trưởng': { tpl: 4, shirt: 0x2f5d9b, pants: 0x20262f, hair: BLACK },
  'Anh khách': { tpl: 4, shirt: 0x3a4454, pants: 0x20262f, hair: BLACK, add: ['bag'] },
  'Anh shipper': { tpl: 0, shirt: 0x2fa866, pants: 0x2b2f38, add: ['helmet'], cap: 0x2fa866 },
  'Thợ cần cẩu': { tpl: 5, shirt: 0xf2a03a, pants: 0x2b3a4a },   // tpl 5 wears a hard hat
  'Tùng': { tpl: 3, shirt: 0x3fa34d, pants: 0x1b1e26, hair: 0xe04b3a },
  'Cô ấy': { tpl: 7, shirt: 0xf7a8c4, pants: 0xf5f0ea, hair: 0x2a1a14 },
  'Cô bán hàng': { tpl: 6, shirt: 0x2f9e8f, pants: 0x2c2c34, hair: BLACK },
  'Cô hàng xóm': { tpl: 6, shirt: 0xcf5a2e, pants: 0x2c2c34, hair: BLACK, add: ['bun'] },
  'Thương lái': { tpl: 2, shirt: 0xa8632f, pants: 0x4a3b2c },
  'Chú mua tủ': { tpl: 2, shirt: 0x7d8f6a, pants: 0x3a3a3a, hair: GREY },
  'Đầu bếp': { tpl: 1, shirt: 0xf4f1ea, pants: 0x2b2f38, add: ['chef'] },
  'Chú rể': { tpl: 4, shirt: 0x23262e, pants: 0x23262e, hair: BLACK },
  'Thủ kho': { tpl: 1, shirt: 0x3f5f8f, pants: 0x2b2f38, add: ['cap'], cap: 0x3f5f8f },
  'Thợ bánh': { tpl: 1, shirt: 0xf4f1ea, pants: 0x55606e, add: ['chef'] },
  'Bà bán quà': { tpl: 6, shirt: 0xb5523b, pants: 0x1f1f24, hair: GREY, add: ['cone'], sy: 0.94 },
  // ch4m19 cast: every neighbour gets an exact entry — without one, lookOf() folds
  // 'Bà Tet' into 'Bà' (same bun, same shirt) and the two grandmas render identical.
  'Bà Tet': { tpl: 6, shirt: 0xc084c8, pants: 0x4a2c3a, hair: GREY, add: ['cone'], sy: 0.86, wide: 1.15 },
  'Bác hàng xóm': { tpl: 2, shirt: 0xd0885a, pants: 0x3d4a5c, hair: BLACK, add: ['towel'], sy: 1.02, wide: 1.05 },
  'Cô bán nem': { tpl: 6, shirt: 0x4a90a4, pants: 0x2c2c34, hair: BLACK, add: ['bun'], sy: 0.97, wide: 0.95 },
  'Bà': { tpl: 6, shirt: 0x5b7f5a, pants: 0x1f1f24, hair: WHITE, add: ['bun'], sy: 0.9 },
  'Mẹ': { tpl: 6, shirt: 0x7fd8ff, pants: 0x2c2c34, hair: BLACK, add: ['bun'] },
  'Em bé': { tpl: 0, shirt: 0xf2b632, pants: 0x3b5b8a, hair: BLACK, sy: 0.62, wide: 0.8 },
  'Hội fan': { tpl: 1, shirt: 0xd9342b, pants: 0x22304a, hair: BLACK, add: ['band', 'facestar'] },
  'Dân đỏ': { pants: 0x22304a, hair: BLACK, add: ['band', 'facestar'] },   // no tpl/shirt: bodies vary, passed shirt wins
  'Ông sổ giải mơ': { tpl: 2, shirt: 0x7b6a58, pants: 0x3a3a3a, hair: GREY, add: ['glasses'] },
  'Ông cụ': { tpl: 2, shirt: 0xe8e2d2, pants: 0x4b4b52, hair: WHITE, sy: 0.93 },
  'Ông Sửu': { tpl: 2, skin: 0xe8bd95, shirt: 0xe8e2d2, pants: 0x4b4b52, hair: WHITE, sy: 0.95, add: ['glasses'] },
  'Ông Dần': { tpl: 4, skin: 0xe8bd95, shirt: 0x7a5a3c, pants: 0x3a3a3a, hair: GREY, sy: 0.97 },
  'Cụ già': { tpl: 2, shirt: 0x8a7a5c, pants: 0x4b4b52, hair: WHITE, sy: 0.92 },
  'Lan': { tpl: 6, shirt: 0xe75480, pants: 0x35527a, hair: 0x241612 },
  'Em trai Lan': { tpl: 0, shirt: 0x6a4fb3, pants: 0x2b2f38, hair: BLACK, sy: 0.84, wide: 0.9 },
  'Thợ Cường': { tpl: 0, shirt: 0x3b4e63, pants: 0x2a2d33, add: ['cap'], cap: 0xc0392b },
  'Phế Lu': { tpl: 1, shirt: 0x3ad5a0, pants: 0x17171b, bald: true, skin: 0xf0c49c, add: ['shades', 'chain'], wide: 1.1 },
  'Trai làng': { skin: 0xcf9a6b, pants: 0x2f3440, hair: BLACK, tpl: 0, add: ['sandal', 'towel'] },
  'Thắm': { tpl: 6, skin: 0xf0c49c, shirt: 0x6b4a2f, pants: 0x2c2c34, hair: 0x241612, add: ['scarf'] },
  'Cu Tí': { tpl: 0, skin: 0xd9a878, shirt: 0xf2b632, pants: 0x3b5b8a, hair: BLACK, sy: 0.72, wide: 0.8 },
  'Ông Ba': { tpl: 2, skin: 0xd2a073, shirt: 0x3f6b8f, pants: 0x2c2f36, hair: GREY },
  'Con ông Ba': { tpl: 1, skin: 0xd9a878, shirt: 0x2c3e50, pants: 0x23262c, hair: BLACK },
  'Dân làng': { pants: 0x4a4036, add: ['sandal'] },
  'Thợ gốm': { tpl: 1, skin: 0xcf9a6b, shirt: 0x8a6a4a, pants: 0x3a3a44, hair: BLACK, add: ['sandal'] },
  'Chú Chiến': { tpl: 2, shirt: 0x6d4520, pants: 0x3a3a3a, hair: GREY },
  'Đại ca Khá Giả': { tpl: 4, shirt: 0x15161b, pants: 0x15161b, hair: BLACK, add: ['shades'], sy: 1.05, wide: 1.06 },
  'Đàn em đỏ': { tpl: 4, shirt: 0x17171b, pants: 0x17171b, hair: BLACK, add: ['shades', 'tie'], tie: 0xd8283f, sy: 1.04, wide: 1.03 },
  'Đàn em xanh': { tpl: 4, shirt: 0x17171b, pants: 0x17171b, hair: BLACK, add: ['shades', 'tie'], tie: 0x2f5d9b, sy: 1.0 },
  'Đàn em vàng': { tpl: 4, shirt: 0x17171b, pants: 0x17171b, hair: BLACK, add: ['shades', 'tie'], tie: 0xe3b23c, sy: 1.06, wide: 1.02 },
  'Hằng': { tpl: 7, shirt: 0xd4506a, pants: 0x2a2a33, hair: BLACK },
  'anh Phong': { tpl: 4, cop: true, hair: BLACK, add: ['copcap'], sy: 1.03 },
  'Hướng dẫn viên': { tpl: 1, shirt: 0x37b3a5, pants: 0x33404f, hair: BLACK, add: ['cap', 'bag'], cap: 0xf2c94c },
  'Khách Tây': { add: ['bag', 'cap'], cap: 0xd9d2c5 },   // no tpl/shirt: bodies vary, passed shirt wins
  'Khách bom hàng': { tpl: 7, shirt: 0xc94f9b, pants: 0x2c2c34, hair: BLACK, add: ['bun'] },
  // dep01 (ch1m1): ba khách bánh mì — mỗi người một kiểu, khóa tên đúng chữ hoa/thường
  // trong story_data.js ('cô Hồng', 'chú Bình', 'bác Sen' — lookOf so khớp phân biệt HOA/thường)
  'cô Hồng': { tpl: 6, shirt: 0xe0607a, pants: 0x2c2c34, hair: BLACK, add: ['bun'] },
  'chú Bình': { tpl: 4, shirt: 0x3f7fb5, pants: 0x2f3a4a, hair: GREY, add: ['cap'], cap: 0x2f3a4a },
  'bác Sen': { tpl: 6, shirt: 0xe0a23a, pants: 0x1f1f24, hair: GREY, add: ['bun'], sy: 0.95 },
  'Dân văn phòng': { tpl: 4, shirt: 0x5a7fb5, pants: 0x2b3240, hair: BLACK, add: ['bag'] },
  'Bác xe ôm': { tpl: 1, shirt: 0x8a9a5b, pants: 0x3a3f47, hair: BLACK, add: ['cap'], cap: 0x3a6ea8 },
};
const NAMES = Object.keys(CAST).sort((a, b) => b.length - a.length);      // 'Bà bán quà' before 'Bà'
export function lookOf(who) {
  const w = String(who || '');
  const k = NAMES.find((n) => w === n || w.startsWith(n + ' ') || w.startsWith(n + ',')) || NAMES.find((n) => n.length > 3 && w.includes(n));
  return k ? CAST[k] : null;
}

// texture sao vàng má — một canvas dùng chung mọi người, không dispose
let CHEEK = null;
function cheekTex(THREE) {
  if (CHEEK || typeof document === 'undefined') return CHEEK;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const q = cv.getContext('2d');
  q.fillStyle = '#ffff00'; q.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 29;
    const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r;
    i ? q.lineTo(x, y) : q.moveTo(x, y);
  }
  q.closePath(); q.fill();
  CHEEK = new THREE.CanvasTexture(cv); CHEEK.colorSpace = THREE.SRGBColorSpace;
  return CHEEK;
}

// head / chest pieces, in metres; the bones carry a scale of 100
function piece(THREE, kind, L) {
  const g = new THREE.Group(); g.scale.setScalar(0.01);
  const put = (geo, color, x, y, z, basic) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: basic ? color : 0, emissiveIntensity: basic ? 0.25 : 0 }));
    m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
  };
  if (kind === 'bun') put(new THREE.SphereGeometry(0.06, 10, 8), L.hair || BLACK, 0, 0.13, -0.13);
  if (kind === 'chef') { put(new THREE.CylinderGeometry(0.12, 0.115, 0.1, 14), 0xffffff, 0, 0.19, -0.01); put(new THREE.SphereGeometry(0.15, 14, 8), 0xffffff, 0, 0.27, -0.01).scale.y = 0.55; }
  if (kind === 'cap' || kind === 'copcap') {
    const c = kind === 'copcap' ? L.shirt : L.cap || 0x333333;
    put(new THREE.SphereGeometry(0.172, 16, 9, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 0.115, -0.015);
    put(new THREE.CylinderGeometry(0.105, 0.105, 0.014, 14, 1, false, -Math.PI / 2, Math.PI), kind === 'copcap' ? 0x1c1c20 : c, 0, 0.12, 0.12).scale.z = 1.25;
    if (kind === 'copcap') { put(new THREE.CylinderGeometry(0.2, 0.172, 0.05, 16), c, 0, 0.23, -0.01); put(new THREE.SphereGeometry(0.022, 8, 6), 0xd4a537, 0, 0.18, 0.165); }
  }
  if (kind === 'shades' || kind === 'glasses') {
    const c = kind === 'shades' ? 0x08080a : 0x4a3a2a;
    for (const x of [-0.042, 0.042]) put(kind === 'shades' ? new THREE.BoxGeometry(0.068, 0.042, 0.014) : new THREE.TorusGeometry(0.027, 0.005, 6, 14), c, x, 0.065, 0.135);
    put(new THREE.BoxGeometry(0.17, 0.008, 0.01), c, 0, 0.08, 0.13);
    for (const x of [-0.085, 0.085]) put(new THREE.BoxGeometry(0.006, 0.008, 0.12), c, x, 0.08, 0.075);
  }
  if (kind === 'chain') { const t = put(new THREE.TorusGeometry(0.105, 0.013, 8, 22), 0xe8b923, 0, 0.13, 0.075, true); t.rotation.x = 1.15; }
  if (kind === 'sandal') { put(new THREE.BoxGeometry(0.1, 0.28, 0.03), 0x2f6db5, 0, 0.12, 0.05); put(new THREE.BoxGeometry(0.1, 0.03, 0.05), 0xf0f0f0, 0, 0.17, 0.08); }
  if (kind === 'bag') put(new THREE.BoxGeometry(0.26, 0.3, 0.13), 0x7a5a33, 0, 0.02, -0.17);
  // đi bão: băng đô đỏ + sao vàng dán hai bên má (texture dùng chung, tạo lười)
  if (kind === 'band' || kind === 'facestar') {
    if (kind === 'band') {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.026, 6, 18), new THREE.MeshLambertMaterial({ color: 0xda251d }));
      t.rotation.x = Math.PI / 2; t.position.set(0, 0.115, 0); t.castShadow = true; g.add(t);
    } else {
      const tex = cheekTex(THREE);
      if (tex) for (const x of [-0.07, 0.07]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
        m.position.set(x, 0.045, 0.135); m.rotation.y = -Math.sign(x) * 0.4; g.add(m);
      }
    }
  }
  if (kind === 'scarf') {                                       // khăn mỏ quạ đen của Thắm
    const t = put(new THREE.TorusGeometry(0.088, 0.023, 8, 18), 0x141210, 0, 0.12, 0.05);
    t.rotation.x = 1.3;
    const e = put(new THREE.BoxGeometry(0.055, 0.15, 0.02), 0x141210, 0.035, -0.03, 0.095);
    e.rotation.x = 0.16;
  }
  if (kind === 'towel') {                                       // khăn tắm trắng vắt vai trai làng
    const a = put(new THREE.BoxGeometry(0.075, 0.3, 0.018), 0xece8dc, -0.085, 0.0, 0.075);
    a.rotation.z = 0.1; a.rotation.x = 0.08;
  }
  if (kind === 'tie') {
    const c = L.tie || 0xd8283f;
    put(new THREE.BoxGeometry(0.05, 0.045, 0.022), c, 0, 0.145, 0.088);
    const b = put(new THREE.BoxGeometry(0.055, 0.16, 0.016), c, 0, 0.045, 0.092);
    b.rotation.x = 0.1;
  }
  return g;
}

export function createCast(ctx, THREE, getLib, KIT) {
  const list = [];
  let serial = 0;
  // item 10: jersey-number textures shared per number — a fresh 256² canvas+
  // CanvasTexture per call (and disposed on undo) leaked GPU textures every
  // time a mission was entered/left
  const numTex = new Map();
  // group, or null when the character models are not there (tests without a browser)
  function make(shirt, bag, who, opts) {
    const lib = getLib && getLib();
    if (!lib || !lib.spawn) return null;
    opts = opts || {};
    let L = lookOf(who), n = serial++;
    if (shirt === KIT.copCloth || shirt === KIT.police) L = CAST['anh Phong'];
    if (!L) L = { tpl: [0, 6, 1, 7, 3, 6, 2][n % 7], shirt, add: bag ? ['bag'] : [] };
    if (L.tpl === undefined) L = Object.assign({}, L, { tpl: [0, 6, 2, 1, 6][n % 5], shirt });
    if (L.bald) L = Object.assign({}, L, { hair: L.skin });               // he sells hair tonic
    const look = Object.assign({}, L, L.cop ? { shirt: KIT.copCloth, pants: KIT.copPants } : null);
    const pal = lib.randomColors(Math.random);
    for (const k of ['skin', 'shirt', 'pants', 'hair']) if (look[k] !== undefined) pal[k] = look[k];
    const add = look.add || [];
    let char;
    try { char = lib.spawn(look.tpl, { palette: pal, hat: add.includes('cone') ? 'cone' : add.includes('helmet') ? 'helmet' : undefined, hatColor: look.cap, shadow: true, pose: opts.pose }); }
    catch (e) { return null; }
    // the cull sphere is worked out from the first pose, before the body is in place: people blinked out
    char.group.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    if (char.hat && add.includes('cone')) char.hat.position.y += 0.0005;       // clear of the hair
    const g = new THREE.Group();
    char.group.scale.set(look.wide || 1, look.sy || 1, look.wide || 1);
    g.add(char.group);
    const head = char.group.getObjectByName('Head'), chest = char.group.getObjectByName('Chest');
    for (const k of add) {
      if (k === 'cone' || k === 'helmet') continue;
      const on = k === 'chain' || k === 'bag' || k === 'tie' || k === 'scarf' || k === 'towel' ? chest : k === 'sandal' ? char.group.getObjectByName('HandR') : head;
      if (on) on.add(piece(THREE, k, look));
    }
    char.mixer.setTime(Math.random() * 3);                    // no two people breathe in step
    list.push({ g, char, arm: char.group.getObjectByName('UpperArmR') || null, x: 0, z: 0, seen: false, gone: 0, spd: 0, ry: 0, own: false, wave: false, k: 0, t: Math.random() * 6, sit: !!opts.sit });
    return g;
  }
  // kit halves: every pixel painted in the shirt colour takes `base` on one side
  // of the body's centre line and `other` on the other — sleeves follow their side
  function splitKit(plain, base, other, sm) {
    const m = plain.clone(), g = sm.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const mid = (g.boundingBox.max.x + g.boundingBox.min.x) * 0.5;         // centre line, front to back
    m.onBeforeCompile = (s) => {
      s.uniforms.uKit = { value: new THREE.Color(base) }; s.uniforms.uKit2 = { value: new THREE.Color(other) }; s.uniforms.uMid = { value: mid };
      s.vertexShader = 'varying float vKitX;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vKitX = position.x;');
      s.fragmentShader = 'varying float vKitX; uniform vec3 uKit, uKit2; uniform float uMid;\n' + s.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n if (distance(vColor.rgb, uKit) < 0.03) diffuseColor.rgb = mix(uKit2, uKit, ' + (KIT_FLIP ? '(1.0 - step(uMid, vKitX))' : 'step(uMid, vKitX)') + ');');
    };
    m.customProgramCacheKey = () => 'kit-half' + KIT_FLIP;
    return m;
  }
  // Minh in somebody else's shirt, with a number on the back; returns the undo
  function dressPlayer(shirt, number, stripe, pants) {
    const c = ctx.player && ctx.player.pchar;
    if (!c || !c.dress) return null;
    const was = c.palette.shirt, wasPants = c.palette.pants, chest = c.group.getObjectByName('Chest');
    c.dress(pants === undefined ? { shirt } : { shirt, pants });
    const plain = c.sm && c.sm.material;
    if (stripe !== undefined && plain && !Array.isArray(plain)) c.sm.material = splitKit(plain, shirt, stripe, c.sm);
    // navy collar + cuff trim: thin rings hung on the neck and sleeve-hem bones
    // (bone space is 100x like the tags: scale 0.01 puts sizes in world metres,
    //  position.y stays in bone units, e.g. 0.0011 = 11 cm down the arm)
    const rings = [], rm = new THREE.MeshLambertMaterial({ color: KIT_NAVY });
    const ring = (bone, r, tube, y) => {
      if (!bone) return;
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 20), rm);
      t.rotation.x = Math.PI / 2; t.scale.setScalar(0.01); t.position.y = y; bone.add(t); rings.push(t);
    };
    ring(c.group.getObjectByName('Neck'), 0.06, 0.013, 0.0);
    ring(c.group.getObjectByName('UpperArmL'), 0.055, 0.012, 0.0011);
    ring(c.group.getObjectByName('UpperArmR'), 0.055, 0.012, 0.0011);
    const tags = [];
    if (chest && typeof document !== 'undefined') {
      const tag = new THREE.Group(); tag.scale.setScalar(0.01); chest.add(tag); tags.push(tag);
      if (number) {                                          // gold number, centred on the back, readable
        const key = String(number);
        let map = numTex.get(key);
        if (!map) {
          const cv = document.createElement('canvas'); cv.width = cv.height = 256;
          const q = cv.getContext('2d'); q.fillStyle = '#' + KIT_GOLD.toString(16).padStart(6, '0');
          q.font = '900 190px system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(key, 128, 132);
          map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
          numTex.set(key, map);
        }
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map, transparent: true }));
        m.rotation.y = Math.PI; m.position.set(0, -0.01, -0.155); tag.add(m);
      }
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.024, 16), new THREE.MeshBasicMaterial({ color: KIT_GOLD }));
      dot.position.set(0.075, 0.07, 0.145); tag.add(dot);    // small badge on the front chest — no logo, no text
    }
    return () => {
      c.dress({ shirt: was, pants: wasPants });
      if (c.sm && c.sm.material !== plain) { c.sm.material.dispose(); c.sm.material = plain; }
      // item 10: never dispose the shared number texture — only the per-mesh bits
      for (const t of tags) { t.traverse((o) => { if (o.isMesh) { o.material.dispose(); o.geometry.dispose(); } }); t.parent && t.parent.remove(t); }
      for (const r of rings) { r.geometry.dispose(); r.parent && r.parent.remove(r); } rm.dispose();
    };
  }
  const waver = (g) => { const p = list.find((q) => q.g === g); if (p) p.wave = true; };
  const unwave = (g) => { const p = list.find((q) => q.g === g); if (p) { p.wave = false; if (p.arm) p.arm.rotation.set(0, 0, 0); } };
  // missions seat people: flip the pose flag so tick() keeps Sitting_Idle_Loop
  const sit = (g, on) => { const p = list.find((q) => q.g === g); if (!p) return; p.sit = !!on; try { p.char.setPose(on ? 'sit' : 'stand', 0.25); } catch (e) { /* headless */ } };
  function tick(dt) {
    if (!list.length || !(dt > 0)) return;
    const ps = ctx.player && ctx.player.state, at = ctx.player && ctx.player.group && ctx.player.group.position;
    const X = at ? at.x : ps ? ps.x : 0, Z = at ? at.z : ps ? ps.z : 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i], g = p.g, o = g.position;
      if (!g.parent) { if (p.seen || (p.gone += dt) > 30) { list.splice(i, 1); p.char.mixer.stopAllAction(); p.char.dispose(); } continue; }
      if (!p.seen) { p.seen = true; p.x = o.x; p.z = o.z; p.ry = g.rotation.y; }
      const mx = o.x - p.x, mz = o.z - p.z, v = Math.hypot(mx, mz) / dt;
      p.x = o.x; p.z = o.z;
      p.spd += ((v < 12 ? v : 0) - p.spd) * Math.min(1, dt * 6);
      if (g.rotation.y !== p.ry) p.own = true;                // the mission turns this one itself
      const dx = X - o.x, dz = Z - o.z, d2 = dx * dx + dz * dz;
      if (d2 > 90 * 90) { p.ry = g.rotation.y; continue; }
      const go = p.spd > 0.25;
      p.char.setPose(p.sit ? 'sit' : !go ? 'stand' : p.spd > 2.2 ? 'jog' : 'walk', 0.25); p.char.setSpeed(p.spd);
      if (!p.own && (go || d2 < 14 * 14 || p.wave)) {
        let a = (go ? Math.atan2(mx, mz) : Math.atan2(dx, dz)) - g.rotation.y;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        g.rotation.y += a * Math.min(1, dt * 4);
      }
      p.ry = g.rotation.y;
      p.char.update(dt);
      if (p.wave && p.arm) {                                  // the giver waves you over, then lowers the arm to talk
        p.t += dt; p.k += ((d2 < 26 * 26 && d2 > 3.2 * 3.2 ? 1 : 0) - p.k) * Math.min(1, dt * 3);
        if (p.k > 0.02) { p.arm.rotation.z = -(2.05 + 0.4 * Math.sin(p.t * 6.5)) * p.k + p.arm.rotation.z * (1 - p.k); p.arm.rotation.x = -0.25 * p.k + p.arm.rotation.x * (1 - p.k); }
      }
    }
  }
  return { make, dressPlayer, waver, unwave, sit, tick, list };
}
