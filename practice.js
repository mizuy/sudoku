// 解法練習の問題エンジン
// 目的: 手筋 T（レベル L）の練習問題を作る。
//   問題 = 盤面（確定値 + 候補）で、次の2つを満たすもの。
//   1. 「前提の手筋」を全部使っても、もう進めない（確定も候補消しもできない）。
//   2. T を使うと進む（確定できる、または候補を消せる）。
// 前提の手筋 = レベル L 未満の手筋すべて。Lv1 だけは同じレベル内の順番も使う
//   （ラストワン → ヒドゥンシングル → ネイキッドシングル。ラストワンのマスは他の2つでも必ず解けるため）。
// 「exclusive」= 同じレベルの他の手筋では進めない問題。T の練習にいちばん向いています。
//
// 使い方（ブラウザ）: engine.js の後に読み込む。
//   SudokuPractice.generate('x2', {timeLimit: 3000})   → 問題1つ（見つからなければ null）
//   SudokuPractice.toCtx(problem)                       → {V, C}（エンジンにそのまま渡せる）
//   SudokuPractice.check(problem, V, C)                 → T で進んだかの判定
// 使い方（Node）: tools/build-practice.js で問題集 practice-data.js を作る。
(function(root){
'use strict';
const ENG=root.SudokuEngine;
const {TECHS,pc,digs}=ENG;
const PEERS=[];
for(let i=0;i<81;i++){const r=i/9|0,c=i%9,s=new Set();for(let k=0;k<9;k++){s.add(r*9+k);s.add(k*9+c)}const br=r-r%3,bc=c-c%3;for(let a=0;a<3;a++)for(let b=0;b<3;b++)s.add((br+a)*9+bc+b);s.delete(i);PEERS.push([...s])}

// ---------- 乱数（シード付きにすると問題集を作り直せる） ----------
function rng(seed){if(seed==null)return Math.random;let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const shuf=(a,R)=>{for(let i=a.length-1;i>0;i--){const j=R()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

// ---------- 問題の生成（答えが1つ） ----------
function candMask(g,i){let m=1022;for(const p of PEERS[i])if(g[p])m&=~(1<<g[p]);return m}
function solve(g,limit,R){let cnt=0;const rec=()=>{let best=-1,bm=0,bn=10;for(let i=0;i<81;i++)if(!g[i]){const m=candMask(g,i),n=pc(m);if(!n)return false;if(n<bn){best=i;bm=m;bn=n;if(n===1)break}}
if(best<0){cnt++;return cnt>=limit}
const vs=digs(bm);if(R)shuf(vs,R);for(const v of vs){g[best]=v;if(rec())return true}g[best]=0;return false};rec();return cnt}
// できるだけヒントを減らした（極小）問題。難しい局面が出やすい
function puzzle(R){const sol=Array(81).fill(0);solve(sol,1,R);const p=sol.slice();
for(const i of shuf([...Array(81).keys()],R)){const v=p[i];p[i]=0;if(solve(p.slice(),2,null)!==1)p[i]=v}
return {p,sol}}

// ---------- 盤面の操作 ----------
function startCtx(p){const V=Int8Array.from(p),C=new Int32Array(81);for(let i=0;i<81;i++)if(!V[i])C[i]=candMask(V,i);return {V,C}}
function apply(ctx,step){const {V,C}=ctx;for(const [i,d] of step.place){if(V[i])continue;V[i]=d;C[i]=0;for(const p of PEERS[i])C[p]&=~(1<<d)}
for(const [i,d] of step.elim)C[i]&=~(1<<d)}
const clone=ctx=>({V:Int8Array.from(ctx.V),C:Int32Array.from(ctx.C)});

// 前提の手筋（T を除く、T より易しいもの）
function prereq(t){return TECHS.filter(x=>x.lv<t.lv||(t.lv===1&&x.lv===1&&TECHS.indexOf(x)<TECHS.indexOf(t)))}
const findSafe=(t,ctx)=>{try{return t.find(ctx)}catch(e){return []}};
// 答えと矛盾しないか（エンジンの誤りで変な問題を作らないため）
function sound(step,sol){return step.place.every(([i,d])=>sol[i]===d)&&step.elim.every(([i,d])=>sol[i]!==d)}
function consistent(ctx,sol){for(let i=0;i<81;i++){if(ctx.V[i]){if(ctx.V[i]!==sol[i])return false}else if(!(ctx.C[i]&1<<sol[i]))return false}return true}

// 盤面を問題として保存する形に
const enc=ctx=>({vals:Array.from(ctx.V).join(''),cands:Array.from(ctx.C,(m,i)=>ctx.V[i]?'':digs(m).join('')).join('.')});
function record(t,ctx,p,sol,steps,sameLv){return {tech:t.id,lv:t.lv,name:t.name,
 givens:p.join(''),...enc(ctx),sol:sol.join(''),
 exclusive:sameLv.length===0,alsoWorks:sameLv,
 steps:steps.slice(0,8).map(s=>({place:s.place,elim:s.elim,focus:s.focus,area:s.area,links:s.links,colors:s.colors,text:s.text})),
 gain:steps.reduce((n,s)=>n+s.place.length+s.elim.length,0)}}

// ---------- 1つの問題を最後まで解きながら、練習になる局面を集める ----------
// onFind(problem) を局面ごとに呼ぶ。false を返すと打ち切り。
// 毎回「進める中でいちばん易しいレベル」の手筋で1手進める。同じレベルに複数あれば乱数で選ぶ（局面を散らすため）。
function harvest(p,sol,R,onFind,want){const ctx=startCtx(p);const byLv=[1,2,3,4,5].map(l=>TECHS.filter(t=>t.lv===l));
for(let guard=0;guard<400;guard++){if(ctx.V.every(v=>v))return true;
let lv=0,hits=[];
for(const ts of byLv){hits=[];for(const t of ts){const s=findSafe(t,ctx).filter(x=>sound(x,sol));if(s.length)hits.push({t,s})}if(hits.length){lv=ts[0].lv;break}}
if(!hits.length)return false;// エンジンでは解けない
for(const h of hits){
 // Lv1 は手筋の順番も前提に含める
 if(lv===1&&hits[0].t!==h.t)continue;
 if(want&&!want(h.t))continue;
 const same=hits.filter(x=>x.t!==h.t).map(x=>x.t.id);
 const prob=record(h.t,ctx,p,sol,h.s,lv===1?[]:same);
 if(onFind(prob)===false)return false}
const pick=lv===1?hits[0]:hits[R()*hits.length|0];apply(ctx,pick.s[0])}
return false}

// 問題がちゃんと条件を満たすか確かめる（問題集の検算用）
function verify(prob){const t=TECHS.find(x=>x.id===prob.tech);const ctx=toCtx(prob);const sol=Array.from(prob.sol,Number);
if(!consistent(ctx,sol))return 'candidates-wrong';
for(const x of prereq(t))if(findSafe(x,ctx).length)return 'prereq-works:'+x.id;
const s=findSafe(t,ctx);if(!s.length)return 'target-fails';if(!s.every(x=>sound(x,sol)))return 'unsound';
return null}

function toCtx(prob){const V=Int8Array.from(prob.vals,Number),C=new Int32Array(81);prob.cands.split('.').forEach((s,i)=>{for(const ch of s)C[i]|=1<<+ch});return {V,C}}
// プレイヤーの盤面が問題の盤面より進んだか（T の手のどれか1つでも反映されていれば正解）
function check(prob,V,C){const s0=toCtx(prob);
for(const s of prob.steps){if(s.place.some(([i,d])=>V[i]===d&&!s0.V[i]))return true;if(s.elim.some(([i,d])=>!V[i]&&!(C[i]&1<<d)))return true}
return false}

// その場で1問作る（ブラウザ用）。exclusive を優先し、時間切れなら見つかった中で一番よいもの。
function generate(id,opt){opt=opt||{};const R=rng(opt.seed);const t0=Date.now(),lim=opt.timeLimit||4000;let best=null;
while(Date.now()-t0<lim){const {p,sol}=puzzle(R);
harvest(p,sol,R,prob=>{if(prob.tech!==id)return;if(!best||prob.exclusive&&!best.exclusive)best=prob;if(best.exclusive)return false},t=>t.id===id);
if(best&&best.exclusive)break}
return best}

root.SudokuPractice={generate,harvest,puzzle,verify,toCtx,check,prereq,rng,startCtx,apply,clone};
})(typeof window!=='undefined'?window:globalThis);
