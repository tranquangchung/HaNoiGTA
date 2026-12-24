// 21_textures.js — procedural CanvasTextures (no external images), cached & shared.
// Facade atlas is a 4x4 grid of 256px cells: 0..3 = tube-house variants,
// 15 = plain stucco (roof/top faces). UVs are remapped per-face in 20_city.js.
import { mulberry32 } from '../core/00_const.js';

const cache = new Map();   // module-level: city + props share one texture set

export function makeTextures(THREE) {
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(key, w, h, draw, opt = {}) {
    if (cache.has(key)) return cache.get(key);
    const c = cv(w, h);
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = opt.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = opt.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.anisotropy = 4;
    cache.set(key, t);
    return t;
  }
  const speckle = (g, w, h, n, rng, a = 0.06) => {
    for (let i = 0; i < n; i++) {
      const d = rng() < 0.5;
      g.fillStyle = d ? `rgba(30,26,20,${a})` : `rgba(255,252,240,${a})`;
      g.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  };

  // ---- one tube-house facade cell (256px); draw=true adds windows, false = plain stucco ----
  function facadeCell(g, S, base, shutter, seed, drawWin) {
    const rng = mulberry32(seed);
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    speckle(g, S, S, 900, rng, 0.05);
    if (!drawWin) {   // plain cell: stucco + faint stains only
      for (let k = 0; k < 3; k++) {
        const x = rng() * S, w = 5 + rng() * 10, y = rng() * S * 0.5, h = S * (0.25 + rng() * 0.4);
        const gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgba(70,60,45,0.16)'); gr.addColorStop(1, 'rgba(70,60,45,0)');
        g.fillStyle = gr; g.fillRect(x, y, w, h);
      }
      return;
    }
    const gfH = Math.round(S * 0.24);                // ground-floor shopfront band (canvas bottom)
    const gf = S - gfH;                              // y of its top edge
    const floors = 4, fh = gf / floors;
    g.fillStyle = 'rgba(0,0,0,0.20)'; g.fillRect(0, gf - 3, S, 3);   // string course
    for (let f = 0; f < floors; f++) {
      const ry = f * fh;
      for (let cix = 0; cix < 2; cix++) {
        const ww = S * 0.24, wh = fh * 0.40;
        const wx = S * 0.17 + cix * S * 0.42, wy = ry + fh * 0.26;
        // stain streak below the window
        const sy = wy + wh + 3, sh = fh * 0.55;
        const sg = g.createLinearGradient(0, sy, 0, sy + sh);
        sg.addColorStop(0, 'rgba(64,54,40,0.22)'); sg.addColorStop(1, 'rgba(64,54,40,0)');
        g.fillStyle = sg; g.fillRect(wx - 2, sy, ww + 4, sh);
        // frame + glass
        g.fillStyle = '#39404a'; g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        const gg = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
        gg.addColorStop(0, '#7d97ad'); gg.addColorStop(0.55, '#41586e'); gg.addColorStop(1, '#2c3e50');
        g.fillStyle = gg; g.fillRect(wx, wy, ww, wh);
        g.fillStyle = 'rgba(255,255,255,0.28)';      // sky glint
        g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx + ww * 0.55, wy);
        g.lineTo(wx + ww * 0.8, wy); g.lineTo(wx + ww * 0.2, wy + wh); g.closePath(); g.fill();
        g.fillStyle = '#39404a';                     // mullions
        g.fillRect(wx + ww / 2 - 1, wy, 2, wh); g.fillRect(wx, wy + wh * 0.42, ww, 2);
        // shutters (or wooden boards)
        const shw = S * 0.075;
        if (rng() < 0.78) {
          g.fillStyle = shutter;
          g.fillRect(wx - 4 - shw, wy - 3, shw, wh + 6);
          g.fillRect(wx + ww + 4, wy - 3, shw, wh + 6);
          g.fillStyle = 'rgba(0,0,0,0.28)';
          for (let l = 0; l < 4; l++) {
            const ly = wy + 2 + l * (wh / 4);
            g.fillRect(wx - 4 - shw, ly, shw, 1.6); g.fillRect(wx + ww + 4, ly, shw, 1.6);
          }
        } else {
          g.fillStyle = 'rgba(90,70,50,0.85)';
          g.fillRect(wx - 4 - shw * 0.7, wy - 3, shw * 0.7, wh + 6);
          g.fillRect(wx + ww + 4, wy - 3, shw * 0.7, wh + 6);
        }
        // iron balcony railing on some floors
        if (f > 0 && rng() < 0.42) {
          const by = wy + wh + 4, bh = fh * 0.24;
          g.fillStyle = 'rgba(180,175,165,0.9)'; g.fillRect(wx - 8, by + bh, ww + 16, 3);
          g.fillStyle = '#2e3238';
          for (let b = 0; b <= 7; b++) g.fillRect(wx - 6 + b * (ww + 12) / 7, by, 1.6, bh);
          g.fillRect(wx - 6, by, ww + 12, 1.6);
        }
      }
    }
    // ground floor: roller shutter + doorway + sign strip (canvas bottom = street)
    g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, gf, S, gfH);
    const shX = S * 0.07, shW = S * 0.5, shY = gf + 10, shH = gfH - 18;
    g.fillStyle = rng() < 0.5 ? '#57656d' : '#6a5648'; g.fillRect(shX, shY, shW, shH);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let l = 0; l < shH; l += 4) g.fillRect(shX, shY + l, shW, 1.4);
    g.fillStyle = '#241d16'; g.fillRect(S * 0.63, gf + 8, S * 0.17, gfH - 14);      // doorway
    g.fillStyle = 'rgba(255,235,190,0.16)'; g.fillRect(S * 0.63, gf + 8, S * 0.17, 3);
    g.fillStyle = 'rgba(40,34,28,0.55)'; g.fillRect(S * 0.05, gf + 1, S * 0.9, 6);  // sign strip
    // long weathering streaks from the roof line
    for (let k = 0; k < 4; k++) {
      const x = rng() * S, w = 4 + rng() * 9, h = S * (0.3 + rng() * 0.55);
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(58,48,36,0.20)'); gr.addColorStop(1, 'rgba(58,48,36,0)');
      g.fillStyle = gr; g.fillRect(x, 0, w, h);
    }
    // hairline crack
    g.strokeStyle = 'rgba(40,34,26,0.4)'; g.lineWidth = 1;
    g.beginPath();
    let cx = rng() * S, cy = 0;
    g.moveTo(cx, cy);
    while (cy < S * 0.7) { cy += 8 + rng() * 14; cx += (rng() - 0.5) * 10; g.lineTo(cx, cy); }
    g.stroke();
  }

  const facadeAtlas = tex('facadeAtlas', 1024, 1024, (g) => {
    const S = 256;
    const V = [
      ['#f2e6cd', '#3f7a52', 11],   // cream + green shutters
      ['#f6e3ae', '#8a6248', 22],   // pale yellow + wood
      ['#f0d2d6', '#3f6f8a', 33],   // pink + blue
      ['#dcead6', '#5d6660', 44],   // pale mint + grey
    ];
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate((i % 4) * S, Math.floor(i / 4) * S);
      facadeCell(g, S, V[i][0], V[i][1], V[i][2], true);
      g.restore();
    }
    // cell 15 (row 3, col 3): plain stucco for top/bottom faces
    g.save(); g.translate(3 * S, 3 * S);
    facadeCell(g, S, '#e9e2d2', '#000', 55, false);
    g.restore();
  });
  const facadeRough = tex('facadeRough', 512, 512, (g) => {
    const S = 128, gfH = Math.round(S * 0.24), gf = S - gfH, floors = 4, fh = gf / floors;
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate((i % 4) * S, Math.floor(i / 4) * S);
      g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, S, S);                 // rough stucco ~0.79
      g.fillStyle = '#565656';                                          // smoother glass
      for (let f = 0; f < floors; f++) for (let c = 0; c < 2; c++)
        g.fillRect(S * 0.17 + c * S * 0.42, f * fh + fh * 0.26, S * 0.24, fh * 0.40);
      g.fillStyle = '#8f8f8f'; g.fillRect(0, gf, S, gfH);               // shutter/door mid
      g.fillStyle = '#3c3c3c'; g.fillRect(S * 0.63, gf + 8, S * 0.17, gfH - 14);
      g.restore();
    }
    g.save(); g.translate(3 * S, 3 * S);
    g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, S, S); g.restore();
  }, { linear: true });

  // ---- asphalt (tile = 8 m): noise, patches, cracks, one manhole ----
  const road = tex('road', 256, 256, (g, W, H) => {
    const rng = mulberry32(909);
    g.fillStyle = '#43474d'; g.fillRect(0, 0, W, H);
    speckle(g, W, H, 2600, rng, 0.09);
    for (let k = 0; k < 5; k++) {                       // cold patches
      const x = rng() * W, y = rng() * H, w = 24 + rng() * 60, h = 16 + rng() * 40;
      g.fillStyle = `rgba(46,49,54,${0.35 + rng() * 0.3})`;
      g.beginPath(); g.ellipse(x, y, w / 2, h / 2, rng() * 3, 0, 7); g.fill();
    }
    // no crack strokes: repeated tiles turn one crack into a black line
    // running down the middle of every road (checklist forbids it)
    const mx = W * 0.32, my = H * 0.64, mr = 15;        // manhole cover
    g.fillStyle = '#4c4f55'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    g.strokeStyle = '#33363b'; g.lineWidth = 2.4; g.stroke();
    g.fillStyle = '#3a3d42';
    for (let a = 0; a < 8; a++) {
      const an = (a / 8) * 6.283;
      g.fillRect(mx + Math.cos(an) * mr * 0.55 - 1.4, my + Math.sin(an) * mr * 0.55 - 1.4, 2.8, 2.8);
    }
    g.fillStyle = 'rgba(120,124,130,0.25)';             // worn centre sheen
    g.fillRect(0, H * 0.42, W, H * 0.16);
  });

  // ---- sidewalk tiles (tile = 4 m, 8x8 checks = 0.5 m pavers red/grey) ----
  const walk = tex('walk', 256, 256, (g, W, H) => {
    const rng = mulberry32(313);
    const n = 8, cell = W / n;
    for (let ty = 0; ty < n; ty++) for (let tx = 0; tx < n; tx++) {
      // warm muted terracotta/taupe pavers + strong per-paver jitter: the old
      // saturated red/cool-grey pair read as a chess board, not sidewalk tiles
      const base = (tx + ty) % 2 === 0 ? [141, 88, 66] : [126, 118, 108];
      const j = 0.72 + rng() * 0.5;
      g.fillStyle = `rgb(${(base[0] * j) | 0},${(base[1] * j) | 0},${(base[2] * j) | 0})`;
      g.fillRect(tx * cell, ty * cell, cell, cell);
    }
    speckle(g, W, H, 1600, rng, 0.08);
    g.fillStyle = 'rgba(48,44,40,0.65)';                // grout
    for (let k = 0; k <= n; k++) {
      g.fillRect(0, k * cell - 1, W, 3);
      g.fillRect(k * cell - 1, 0, 3, H);
    }
    for (let k = 0; k < 6; k++) {                       // grime patches
      g.fillStyle = `rgba(52,48,42,${0.10 + rng() * 0.14})`;
      g.beginPath(); g.ellipse(rng() * W, rng() * H, 8 + rng() * 20, 5 + rng() * 14, rng() * 3, 0, 7); g.fill();
    }
  });

  // ---- rusted steel (Long Bien truss): streaks, blobs, rivets ----
  const rust = tex('rust', 256, 256, (g, W, H) => {
    const rng = mulberry32(777);
    g.fillStyle = '#7c4a30'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 46; k++) {                      // vertical runnels
      const x = rng() * W, w = 2 + rng() * 7;
      g.fillStyle = rng() < 0.5 ? `rgba(74,42,26,${0.10 + rng() * 0.2})`
                                : `rgba(166,106,66,${0.08 + rng() * 0.16})`;
      g.fillRect(x, rng() * H * 0.3, w, H);
    }
    for (let k = 0; k < 26; k++) {                      // rust blooms
      const x = rng() * W, y = rng() * H, r = 5 + rng() * 16;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, `rgba(150,78,40,${0.3 + rng() * 0.3})`);
      gr.addColorStop(1, 'rgba(150,78,40,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(110,106,102,0.5)'; g.lineWidth = 1;   // scraped metal
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      const x = rng() * W, y = rng() * H;
      g.moveTo(x, y); g.lineTo(x + (rng() - 0.5) * 40, y + (rng() - 0.5) * 14); g.stroke();
    }
    g.fillStyle = '#5f3a26';                            // rivet rows
    for (const ry of [H * 0.12, H * 0.88]) for (let x = 6; x < W; x += 18) {
      g.beginPath(); g.arc(x, ry, 2.4, 0, 7); g.fill();
      g.fillStyle = 'rgba(200,150,110,0.5)'; g.fillRect(x - 1, ry - 2, 1.4, 1.4);
      g.fillStyle = '#5f3a26';
    }
  });

  // ---- water normal map (tile ~6 m), animated via offset ----
  const waterN = tex('waterN', 128, 128, (g, W, H) => {
    const rng = mulberry32(4242);
    const h = new Float32Array(W * H);
    const lat = (x, y) => {
      let v = 0, a = 0.55, f = 0.09;
      for (let o = 0; o < 3; o++) {
        const xi = Math.floor(x * f), yi = Math.floor(y * f);
        const fx = x * f - xi, fy = y * f - yi;
        const r2 = mulberry32(xi * 374761 + yi * 668265 + o * 91);
        const h00 = r2(), h10 = mulberry32(xi * 374761 + 1 + o * 91)(),
              h01 = mulberry32((xi + 1) * 374761 + yi * 668265 + o * 91)(),
              h11 = mulberry32((xi + 1) * 374761 + 668265 + (yi + 1) * 0 + o * 91)();
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        v += a * ((h00 * (1 - sx) + h10 * sx) * (1 - sy) + (h01 * (1 - sx) + h11 * sx) * sy);
        a *= 0.45; f *= 2.1;
      }
      return v;
    };
    void rng;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h[y * W + x] = lat(x, y);
    const img = g.createImageData(W, H);
    const st = 2.2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const xl = h[y * W + ((x - 1 + W) % W)], xr = h[y * W + ((x + 1) % W)];
      const yu = h[((y - 1 + H) % H) * W + x], yd = h[((y + 1) % H) * W + x];
      const nx = (xl - xr) * st, ny = (yu - yd) * st, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      const i = (y * W + x) * 4;
      img.data[i] = ((nx / l) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((nz / l) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, { linear: true });

  // ---- radial glow sprite (street lamps, additive Points) ----
  const glow = tex('glow', 64, 64, (g, W) => {
    const gr = g.createRadialGradient(W / 2, W / 2, 1, W / 2, W / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,244,214,1)');
    gr.addColorStop(0.35, 'rgba(255,214,140,0.5)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, W);
  }, { clamp: true });

  // ---- Vietnamese shop signs (CanvasTexture, clamp) ----
  const SIGN_DEFS = [
    ['PHỞ BÒ', '#b3402a', '#ffe9b0'], ['BÚN CHẢ', '#2c6e49', '#fff3d6'],
    ['CÀ PHÊ', '#4a2c17', '#e8c07a'], ['TẠP HÓA', '#1f5fa8', '#ffffff'],
    ['NEM CHẠ', '#b3541e', '#ffe9b0'], ['TRÀ ĐÁ', '#2e7d32', '#eaffea'],
    ['BIA HƠI', '#8a1f2d', '#ffd166'], ['QUẦN ÁO', '#5b3a8e', '#e8d9ff'],
  ];
  function sign(i) {
    const [text, bg, fg] = SIGN_DEFS[i % SIGN_DEFS.length];
    return tex('sign' + i, 256, 80, (g, W, H) => {
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10);
      g.fillStyle = fg;
      g.font = 'bold 34px "DejaVu Sans", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, W / 2, H / 2 + 2);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, H - 8, W, 8);
    }, { clamp: true });
  }

  // ---- kapok leaf-cluster card (alpha): irregular leaf blobs on transparent bg ----
  const leafCard = tex('leafCard', 256, 256, (g, W, H) => {
    const rng = mulberry32(777);
    g.clearRect(0, 0, W, H);
    const tones = ['#3f6b2e', '#4c8a3f', '#5d9b4a', '#356b2e', '#6ba156', '#2e5c26'];
    for (let k = 0; k < 160; k++) {
      const cx = 18 + rng() * (W - 36), cy = 18 + rng() * (H - 36);
      const r = 5 + rng() * 11;
      g.fillStyle = tones[(rng() * tones.length) | 0];
      g.globalAlpha = 0.75 + rng() * 0.25;
      g.beginPath();
      g.ellipse(cx, cy, r, r * (0.5 + rng() * 0.5), rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';   // ragged silhouette, not a square
    for (let k = 0; k < 70; k++) {
      g.beginPath();
      g.arc(rng() * W, rng() * H, 6 + rng() * 16, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }, { clamp: true });

  // ---- shop interior seen through the open front (map + night emissiveMap):
  // shelves with goods and ceiling light pools, so a lit shopfront is never a
  // solid yellow slab
  const shopfront = tex('shopfront', 256, 256, (g, W, H) => {
    const rng = mulberry32(4242);
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#3a2c1c'); grad.addColorStop(0.55, '#241a10'); grad.addColorStop(1, '#151009');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 3; k++) {                       // ceiling tube light pools
      const lx = W * (0.25 + 0.25 * k);
      const lg = g.createRadialGradient(lx, H * 0.16, 4, lx, H * 0.16, W * 0.3);
      lg.addColorStop(0, 'rgba(255,214,150,0.85)'); lg.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
    }
    const cols = ['#b5453c', '#3d6a96', '#c99a3e', '#4a8a58', '#d8d4ca', '#8a5a3a', '#6d5590'];
    for (let row = 0; row < 3; row++) {                 // shelf rows stacked with goods
      const sy = H * (0.34 + row * 0.22);
      g.fillStyle = '#4a3a28'; g.fillRect(0, sy, W, 5);
      for (let x = 4; x < W - 8; x += 10 + rng() * 14) {
        const bw = 7 + rng() * 10, bh = 8 + rng() * 14;
        g.fillStyle = cols[(rng() * cols.length) | 0];
        g.globalAlpha = 0.75 + rng() * 0.25;
        g.fillRect(x, sy - bh, bw, bh);
        g.globalAlpha = 1;
      }
    }
    g.fillStyle = '#2a2015'; g.fillRect(0, H * 0.84, W, 4);   // counter
    g.fillStyle = '#100c07'; g.fillRect(0, H * 0.86, W, H * 0.14);
  });

  return { facadeAtlas, facadeRough, road, walk, rust, waterN, glow, sign, SIGN_DEFS, leafCard, shopfront };
}

// ---- CC0 PBR sets (Poly Haven; the game loads the WebP copies in assets/lite/pbr/,
// built by tools/release/lite_assets.py) — loaded when first attached, shared per id.
// LOI #51: a material must never sample a texture whose image has not decoded —
// an empty texture reads as black, which is the black-road-over-slow-link bug.
// set() therefore hands out a flat tone-correct color (PBR_FLAT below) and
// attachTo(mat, tint, kinds) binds each map only once its jpg has decoded:
// `tint` is the color multiplier the material used before this change, applied
// when the albedo map lands so the loaded look is unchanged.
const pbrCache = new Map();
// Flat fallback albedos (sRGB hex): measured mean of each set's *_diff_1k.jpg
// (in-browser canvas probe, see BAO_CAO_Q1.md #51). rusty_metal_sheet keeps the
// site's own rust-brown: its diffuse was already dropped for being too dark.
const PBR_FLAT = {
  asphalt_proc: 0x737476,             // measured mean 115,116,118
  brick_pavement_02: 0x605446,        // map mean 79,72,65 x the tint in 20_city.js (linear)
  wood_planks_dirt: 0x735b45,         // measured mean 115,91,69
  rusty_metal_sheet: 0x9a5636,        // site rust-brown: photo mean 119,110,84 already dropped
  rusty_corrugated_iron: 0x562717,    // measured mean 86,39,23
  concrete_floor_damaged_01: 0x4f4335, // measured mean 79,67,53
  worn_plaster_wall: 0x62471e,        // map mean 117,108,92 x tint d8ae62 (linear)
};
export function makePBR(THREE, base = 'assets/lite/pbr') {
  const L = new THREE.TextureLoader();
  const KINDS = ['map', 'normalMap', 'roughnessMap', 'aoMap'];
  // occlusion (red) and roughness (green) share one texture
  const SUF = { map: 'diff', normalMap: 'nor', roughnessMap: 'orm', aoMap: 'orm' };
  function set(id) {
    if (pbrCache.has(id)) return pbrCache.get(id);
    const s = { id, flat: PBR_FLAT[id] === undefined ? 0x808080 : PBR_FLAT[id],
                ready: false, loaded: {}, tex: {}, mats: [] };
    pbrCache.set(id, s);
    const url = `${base}/${id}_`;
    const files = {};
    const push = (k) => {
      s.loaded[k] = true;
      for (const m of s.mats) {
        if (m.use.indexOf(k) < 0) continue;
        m.mat[k] = s.tex[k];
        if (k === 'map') m.mat.color.set(m.tint);
        m.mat.needsUpdate = true;
      }
      s.ready = KINDS.every((k) => s.loaded[k]);
    };
    // fetch a kind the first time some material asks for it
    const need = (k) => {
      if (s.tex[k]) return;
      const suf = SUF[k];
      if (files[suf]) { s.tex[k] = files[suf].t; files[suf].kinds.push(k); if (files[suf].done) push(k); return; }
      const f = files[suf] = { kinds: [k], done: false, t: null };
      const settled = (tt) => {
        // decode() settles right after onload in practice; push on either path
        const go = () => {
          f.done = true;
          if (tt !== f.t) { f.t = tt; setup(tt, k); for (const q of f.kinds) s.tex[q] = tt; }   // the retry's texture
          for (const q of f.kinds) push(q);
        };
        const im = tt.image;
        if (im && im.decode) im.decode().then(go, go);
        else go();
      };
      // one retry (house style, cf. LOI #39(a)); a second miss leaves the
      // kind unloaded forever and the material stays on its flat tone
      f.t = s.tex[k] = L.load(`${url}${suf}.webp`, settled, undefined,
        () => setTimeout(() => L.load(`${url}${suf}.webp`, settled, undefined, () => {}), 700));
      setup(f.t, k);
    };
    const setup = (tt, k) => {
      tt.colorSpace = k === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
      tt.anisotropy = 4;
    };
    s.attachTo = (mat, tint, kinds) => {
      const use = kinds || KINDS;
      const tx = tint === undefined ? 0xffffff : tint;
      s.mats.push({ mat, tint: tx, use });
      for (const k of use) need(k);
      for (const k of use) if (s.loaded[k]) { mat[k] = s.tex[k]; if (k === 'map') mat.color.set(tx); }
      mat.needsUpdate = true;
    };
    return s;
  }
  return { set };
}