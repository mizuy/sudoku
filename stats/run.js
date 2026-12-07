// レベル別ソルバーで解法の使用統計を取る
// 使い方: node run.js <各難易度の問題数> <出力json> [seed]
require('../engine.js');
const E = globalThis.SudokuEngine;
const { TECHS, UNITS, sees } = E;
const LV = [{ name: 'かんたん', clues: 40 }, { name: 'ふつう', clues: 33 }, { name: 'むずかしい', clues: 28 }, { name: 'エキスパート', clues: 24 }];

// ---- 乱数（seed付き）----
let seed = +(process.argv[4] || 12345);
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
Math.random = rnd;

// ---- アプリと同じ生成法 ----
const peers = [];
for (let i = 0; i < 81; i++) { const r = i / 9 | 0, c = i % 9, s = new Set(); for (let k = 0; k < 9; k++) { s.add(r * 9 + k); s.add(k * 9 + c) } const br = r - r % 3, bc = c - c % 3; for (let a = 0; a < 3; a++)for (let b = 0; b < 3; b++)s.add((br + a) * 9 + bc + b); s.delete(i); peers.push([...s]) }
const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] } return a };
function cands(g, i) { let m = 0; for (const p of peers[i]) if (g[p]) m |= 1 << g[p]; const out = []; for (let v = 1; v <= 9; v++)if (!(m & 1 << v)) out.push(v); return out }
function solve(g, limit, rand) { let cnt = 0; const rec = () => { let best = -1, bc = null; for (let i = 0; i < 81; i++)if (!g[i]) { const c = cands(g, i); if (!c.length) return false; if (!bc || c.length < bc.length) { best = i; bc = c; if (c.length === 1) break } } if (best < 0) { cnt++; return cnt >= limit } if (rand) shuf(bc); for (const v of bc) { g[best] = v; if (rec()) return true } g[best] = 0; return false }; rec(); return cnt }
function generate(clues) { const sol = Array(81).fill(0); solve(sol, 1, true); const p = sol.slice(); let left = 81; for (const i of shuf([...Array(81).keys()])) { if (left <= clues) break; const v = p[i]; p[i] = 0; if (solve(p.slice(), 2, false) !== 1) p[i] = v; else left-- } return { p, sol, clues: left } }

// ---- レベル別ソルバー ----
function init(p) { const V = Int8Array.from(p), C = new Int32Array(81); for (let i = 0; i < 81; i++)if (!V[i]) { let m = 1022; for (const q of peers[i]) if (V[q]) m &= ~(1 << V[q]); C[i] = m } return { V, C } }
function apply(ctx, s, sol) {
  for (const [i, d] of s.place) { if (ctx.V[i]) continue; if (sol[i] !== d) throw new Error('bad place'); ctx.V[i] = d; ctx.C[i] = 0; for (const q of peers[i]) ctx.C[q] &= ~(1 << d) }
  for (const [i, d] of s.elim) { if (sol[i] === d) throw new Error('bad elim'); ctx.C[i] &= ~(1 << d) }
}
const L1 = TECHS.filter(t => t.lv === 1);
const solvedCtx = ctx => ctx.V.every(v => v);
// exclude: 使わない手筋id。record: trueなら詰まり点ごとの使える手筋を返す。cap: 使う最高レベル
function layered(p, sol, exclude, record, cap) {
  cap = cap || 5;
  const ctx = init(p); const hits = []; let maxLv = 1;
  for (let guard = 0; guard < 2000; guard++) {
    // Lv1を使い切る
    let prog = true; while (prog) { prog = false; for (const t of L1) { const s = t.find(ctx); if (s.length) { for (const x of s) apply(ctx, x, sol); prog = true; break } } }
    if (solvedCtx(ctx)) return { solved: true, hits, maxLv };
    let found = null;
    for (let lv = 2; lv <= cap && !found; lv++) {
      const ok = [];
      for (const t of TECHS) { if (t.lv !== lv || (exclude && exclude.has(t.id))) continue; const s = t.find(ctx); if (s.length) { ok.push(t.id); if (!found) found = s[0]; if (!record) break } }
      if (ok.length) { hits.push({ lv, ok }); maxLv = Math.max(maxLv, lv) }
    }
    if (!found) return { solved: false, hits, maxLv };
    apply(ctx, found, sol);
  }
  return { solved: false, hits, maxLv };
}

// ---- 実行 ----
const N = +(process.argv[2] || 20), OUT = process.argv[3] || 'out.json';
const res = [];
const t0 = Date.now();
for (let li = 0; li < LV.length; li++) {
  for (let k = 0; k < N; k++) {
    const { p, sol, clues } = generate(LV[li].clues);
    const full = layered(p, sol, null, true);
    const used = {}; for (const h of full.hits) for (const id of h.ok) used[id] = (used[id] || 0) + 1;
    const need = [], needCap = [];
    if (full.solved) {
      // 実際に使えた手筋を1つずつ外して、まだ解けるか
      const cand = new Set(full.hits.flatMap(h => h.ok));
      for (const id of cand) { const r = layered(p, sol, new Set([id]), false); if (!r.solved) need.push(id) }
      // 必要レベル(maxLv)までの解法に限ったとき、外すと解けなくなるか
      for (const id of cand) { const r = layered(p, sol, new Set([id]), false, full.maxLv); if (!r.solved) needCap.push(id) }
    }
    res.push({ lv: li, clues, solved: full.solved, maxLv: full.maxLv, stucks: full.hits.length, hitsLv: full.hits.map(h => h.lv), used, need, needCap, p: p.join('') });
  }
  console.error(`lv${li} done ${N} in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
require('fs').writeFileSync(OUT, JSON.stringify({ techs: TECHS.map(t => ({ id: t.id, lv: t.lv, fam: t.fam, name: t.name })), levels: LV, res }));
