// 数独の手筋エンジン
// 入力: ctx = {V: 確定値(0=空), C: 候補ビットマスク(bit d = 数字d)}
// 出力: 手筋ごとの find(ctx) が「手」の配列を返す
//   手 = {place:[[cell,digit]], elim:[[cell,digit]], focus:[cells], area:[cells], links:[[a,b,'s'|'w']], text}
(function(root){
'use strict';
const RW=i=>i/9|0, CL=i=>i%9, BX=i=>((i/27|0)*3+((i%9)/3|0));
const UNITS=[];
for(let k=0;k<9;k++){const R=[],C=[],B=[];for(let j=0;j<9;j++){R.push(k*9+j);C.push(j*9+k);B.push(((k/3|0)*3+(j/3|0))*9+(k%3)*3+j%3)}UNITS.push(R)}
for(let k=0;k<9;k++){const C=[];for(let j=0;j<9;j++)C.push(j*9+k);UNITS.push(C)}
for(let k=0;k<9;k++){const B=[];for(let j=0;j<9;j++)B.push(((k/3|0)*3+(j/3|0))*9+(k%3)*3+j%3);UNITS.push(B)}
const UOF=[];for(let i=0;i<81;i++)UOF.push([RW(i),9+CL(i),18+BX(i)]);
const SEE=new Uint8Array(81*81);
for(let a=0;a<81;a++)for(let b=0;b<81;b++)if(a!==b&&(RW(a)===RW(b)||CL(a)===CL(b)||BX(a)===BX(b)))SEE[a*81+b]=1;
const sees=(a,b)=>SEE[a*81+b]===1;
const pc=m=>{let c=0;while(m){m&=m-1;c++}return c};
const digs=m=>{const o=[];for(let d=1;d<=9;d++)if(m&1<<d)o.push(d);return o};
const nm=i=>`r${RW(i)+1}c${CL(i)+1}`;
const UN=u=>u<9?`${u+1}行目`:u<18?`${u-8}列目`:`ボックス${u-17}`;
function combos(a,n){const out=[];const cur=[];const rec=s=>{if(cur.length===n){out.push(cur.slice());return}for(let k=s;k<=a.length-(n-cur.length);k++){cur.push(a[k]);rec(k+1);cur.pop()}};rec(0);return out}
function step(C,o){const seen=new Set(),el=[];for(const [i,d] of o.elim||[]){const k=i*10+d;if(!seen.has(k)&&C[i]&1<<d){seen.add(k);el.push([i,d])}}
o.elim=el;o.place=o.place||[];o.focus=o.focus||[];o.area=o.area||[];o.links=o.links||[];return o}
const useful=s=>s.place.length||s.elim.length;
const cellsWith=(C,u,d)=>UNITS[u].filter(i=>C[i]&1<<d);
const seeAll=(i,arr)=>arr.every(j=>j!==i&&sees(i,j));
function push(out,s,cap){if(useful(s)){const key=s.place.map(x=>x.join(':')).join(',')+'|'+s.elim.map(x=>x.join(':')).join(',');if(!out._k)out._k=new Set();if(!out._k.has(key)){out._k.add(key);out.push(s)}}return out.length>=(cap||60)}
const DL=()=>(typeof performance!=='undefined'?performance.now():Date.now());

// ---------- Lv1 シングル ----------
function fullHouse({V,C}){const out=[];for(let u=0;u<27;u++){const E=UNITS[u].filter(i=>!V[i]);if(E.length!==1)continue;let m=0;for(const i of UNITS[u])if(V[i])m|=1<<V[i];const d=digs(~m&1022)[0];if(!d)continue;
push(out,step(C,{place:[[E[0],d]],area:UNITS[u],focus:[E[0]],text:`${UN(u)}で空きは${nm(E[0])}だけ。残りの${d}が入ります。`}))}return out}
function hiddenSingle({V,C}){const out=[];const order=[...Array(9).keys()].map(k=>18+k).concat([...Array(18).keys()]);
for(const u of order)for(let d=1;d<=9;d++){if(UNITS[u].some(i=>V[i]===d))continue;const cs=cellsWith(C,u,d);if(cs.length!==1)continue;
push(out,step(C,{place:[[cs[0],d]],area:UNITS[u],focus:[cs[0]],text:`${UN(u)}で${d}が入れるのは${nm(cs[0])}だけです。`}))}return out}
function nakedSingle({V,C}){const out=[];for(let i=0;i<81;i++)if(!V[i]&&pc(C[i])===1){const d=digs(C[i])[0];push(out,step(C,{place:[[i,d]],focus:[i],text:`${nm(i)}の候補は${d}だけです。`}))}return out}

// ---------- Lv2 交差 ----------
function pointing({C}){const out=[];for(let b=18;b<27;b++)for(let d=1;d<=9;d++){const cs=cellsWith(C,b,d);if(cs.length<2)continue;
for(const [key,uo] of [[RW,0],[CL,9]]){const ks=new Set(cs.map(key));if(ks.size!==1)continue;const line=uo+[...ks][0];
const el=UNITS[line].filter(i=>BX(i)!==b-18&&C[i]&1<<d).map(i=>[i,d]);
push(out,step(C,{elim:el,focus:cs,area:UNITS[b],text:`${UN(b)}の${d}は${UN(line)}にだけ並ぶので、${UN(line)}の他のボックスから${d}を消せます。`}))}}return out}
function claiming({C}){const out=[];for(let u=0;u<18;u++)for(let d=1;d<=9;d++){const cs=cellsWith(C,u,d);if(cs.length<2)continue;const bs=new Set(cs.map(BX));if(bs.size!==1)continue;const b=18+[...bs][0];
const el=UNITS[b].filter(i=>!UNITS[u].includes(i)&&C[i]&1<<d).map(i=>[i,d]);
push(out,step(C,{elim:el,focus:cs,area:UNITS[u],text:`${UN(u)}の${d}は${UN(b)}の中にしかないので、そのボックスの他の行・列から${d}を消せます。`}))}return out}

// ---------- Lv2 部分集合 ----------
const SUBN=['','シングル','ペア','トリプル','クアッド'];
function naked({V,C}){const out=[];for(let n=2;n<=4;n++)for(let u=0;u<27;u++){const E=UNITS[u].filter(i=>!V[i]&&C[i]);if(E.length<=n)continue;
for(const cs of combos(E.filter(i=>pc(C[i])<=n),n)){let um=0;for(const i of cs)um|=C[i];if(pc(um)!==n)continue;
const el=[];for(const i of E)if(!cs.includes(i))for(const d of digs(C[i]&um))el.push([i,d]);
push(out,step(C,{elim:el,focus:cs,area:UNITS[u],text:`ネイキッド${SUBN[n]}：${UN(u)}の${cs.map(nm).join('・')}は候補が{${digs(um).join(',')}}だけ。他のマスからこれらを消せます。`}))}}return out}
function hidden({V,C}){const out=[];for(let n=1;n<=4;n++)for(let u=0;u<27;u++){const E=UNITS[u].filter(i=>!V[i]);if(!E.length||E.some(i=>!C[i]))continue;
const D=[];for(let d=1;d<=9;d++)if(E.some(i=>C[i]&1<<d))D.push(d);if(D.length<=n)continue;
for(const ds of combos(D,n)){let dm=0;for(const d of ds)dm|=1<<d;const pos=E.filter(i=>C[i]&dm);if(pos.length!==n)continue;
const el=[];for(const i of pos)for(const d of digs(C[i]&~dm))el.push([i,d]);
push(out,step(C,{elim:el,focus:pos,area:UNITS[u],text:`ヒドゥン${SUBN[n]}：${UN(u)}で{${ds.join(',')}}が入れるのは${pos.map(nm).join('・')}だけ。そこから他の候補を消せます。`}))}}return out}

// ---------- Lv3 フィッシュ ----------
const FISH=['','','X-Wing','ソードフィッシュ','ジェリーフィッシュ'];
function fishN(n){return function({C}){const out=[];for(let d=1;d<=9;d++)for(const rowsBase of [true,false]){
const lines=[];for(let k=0;k<9;k++){const u=rowsBase?k:9+k;const cs=cellsWith(C,u,d);if(cs.length>=2&&cs.length<=n)lines.push({k,cs})}
if(lines.length<n)continue;for(const set of combos(lines,n)){const cov=new Set();for(const l of set)for(const i of l.cs)cov.add(rowsBase?CL(i):RW(i));if(cov.size!==n)continue;
const baseK=new Set(set.map(l=>l.k));const el=[];for(const ck of cov){const u=rowsBase?9+ck:ck;for(const i of UNITS[u]){const bk=rowsBase?RW(i):CL(i);if(!baseK.has(bk)&&C[i]&1<<d)el.push([i,d])}}
const focus=set.flatMap(l=>l.cs);const area=[];for(const ck of cov)area.push(...UNITS[rowsBase?9+ck:ck]);
push(out,step(C,{elim:el,focus,area,text:`${FISH[n]}（数字${d}）：${set.map(l=>(l.k+1)+(rowsBase?'行':'列')).join('・')}の${d}が${[...cov].sort().map(x=>(x+1)+(rowsBase?'列':'行')).join('・')}に収まるので、その${rowsBase?'列':'行'}の他から${d}を消せます。`}))}}return out}}

// ---------- 強リンク ----------
function strongLinks(C,d){const L=[];for(let u=0;u<27;u++){const cs=cellsWith(C,u,d);if(cs.length===2)L.push({a:cs[0],b:cs[1],u})}return L}
function twoLinkPatterns(C,d){const L=strongLinks(C,d).filter(l=>l.u<18);const res=[];
for(let x=0;x<L.length;x++)for(let y=x+1;y<L.length;y++){const A=L[x],B=L[y];const cs=new Set([A.a,A.b,B.a,B.b]);if(cs.size<4)continue;
for(const [p,pp] of [[A.a,A.b],[A.b,A.a]])for(const [q,qq] of [[B.a,B.b],[B.b,B.a]]){
// p と q が弱リンク（同じハウス）なら、pp と qq のどちらかが真
if(!sees(p,q))continue;res.push({A,B,p,q,pp,qq})}}return res}
function skyscraper({C}){const out=[];for(let d=1;d<=9;d++)for(const t of twoLinkPatterns(C,d)){const rowL=t.A.u<9&&t.B.u<9,colL=t.A.u>=9&&t.B.u>=9;if(!rowL&&!colL)continue;
const sameBase=rowL?CL(t.p)===CL(t.q):RW(t.p)===RW(t.q);if(!sameBase)continue;if(rowL?CL(t.pp)===CL(t.qq):RW(t.pp)===RW(t.qq))continue;
const el=[];for(let i=0;i<81;i++)if(C[i]&1<<d&&![t.p,t.q,t.pp,t.qq].includes(i)&&sees(i,t.pp)&&sees(i,t.qq))el.push([i,d]);
push(out,step(C,{elim:el,focus:[t.p,t.q,t.pp,t.qq],links:[[t.pp,t.p,'s'],[t.p,t.q,'w'],[t.q,t.qq,'s']],text:`スカイスクレイパー（数字${d}）：${nm(t.pp)}か${nm(t.qq)}のどちらかが${d}。両方から見えるマスの${d}を消せます。`}))}return out}
function kite({C}){const out=[];for(let d=1;d<=9;d++)for(const t of twoLinkPatterns(C,d)){const mixed=(t.A.u<9)!==(t.B.u<9);if(!mixed)continue;if(BX(t.p)!==BX(t.q)||RW(t.p)===RW(t.q)||CL(t.p)===CL(t.q))continue;
if(BX(t.pp)===BX(t.p)||BX(t.qq)===BX(t.p))continue;
const el=[];for(let i=0;i<81;i++)if(C[i]&1<<d&&![t.p,t.q,t.pp,t.qq].includes(i)&&sees(i,t.pp)&&sees(i,t.qq))el.push([i,d]);
push(out,step(C,{elim:el,focus:[t.p,t.q,t.pp,t.qq],links:[[t.pp,t.p,'s'],[t.p,t.q,'w'],[t.q,t.qq,'s']],text:`2-String Kite（数字${d}）：行と列の強リンクが同じボックスでつながります。${nm(t.pp)}か${nm(t.qq)}が${d}なので、両方から見えるマスの${d}を消せます。`}))}return out}
function emptyRect({C}){const out=[];for(let d=1;d<=9;d++){const L=strongLinks(C,d).filter(l=>l.u<18);
for(let b=0;b<9;b++){const cs=cellsWith(C,18+b,d);if(cs.length<2)continue;const br=(b/3|0)*3,bc=(b%3)*3;
for(let r=br;r<br+3;r++)for(let c=bc;c<bc+3;c++){if(!cs.every(i=>RW(i)===r||CL(i)===c))continue;if(cs.every(i=>RW(i)===r)||cs.every(i=>CL(i)===c))continue;
for(const l of L){for(const [p,q] of [[l.a,l.b],[l.b,l.a]]){let tgt=-1;
if(l.u>=9){// 列の強リンク：p が十字の行 r 上（ボックス外）、q の行とc列の交点
 if(RW(p)!==r||(CL(p)>=bc&&CL(p)<bc+3))continue;if(RW(q)>=br&&RW(q)<br+3)continue;tgt=RW(q)*9+c}
else{// 行の強リンク：p が十字の列 c 上（ボックス外）、r行とqの列の交点
 if(CL(p)!==c||(RW(p)>=br&&RW(p)<br+3))continue;if(CL(q)>=bc&&CL(q)<bc+3)continue;tgt=r*9+CL(q)}
if(tgt<0||!(C[tgt]&1<<d))continue;
push(out,step(C,{elim:[[tgt,d]],focus:[...cs,p,q],area:UNITS[18+b],links:[[q,p,'s']],text:`エンプティ・レクタングル（数字${d}）：ボックス${b+1}の${d}は${r+1}行と${c+1}列の十字に収まります。強リンク${nm(p)}–${nm(q)}と組み合わせて${nm(tgt)}の${d}を消せます。`}))}}}}}return out}

// ---------- Lv3 ウィング ----------
function xyWing({V,C}){const out=[];const bv=[];for(let i=0;i<81;i++)if(!V[i]&&pc(C[i])===2)bv.push(i);
for(const p of bv){const [x,y]=digs(C[p]);const A=bv.filter(a=>a!==p&&sees(a,p)&&(C[a]&1<<x)&&!(C[a]&1<<y));const B=bv.filter(b=>b!==p&&sees(b,p)&&(C[b]&1<<y)&&!(C[b]&1<<x));
for(const a of A)for(const b of B){const z=C[a]&~(1<<x);if(z!==(C[b]&~(1<<y)))continue;const zd=digs(z)[0];
const el=[];for(let i=0;i<81;i++)if(i!==a&&i!==b&&i!==p&&C[i]&z&&sees(i,a)&&sees(i,b))el.push([i,zd]);
push(out,step(C,{elim:el,focus:[p,a,b],links:[[a,p,'w'],[p,b,'w']],text:`XY-Wing：軸${nm(p)}{${x},${y}}とハサミ${nm(a)}・${nm(b)}。どちらかのハサミが${zd}になるので、両方から見えるマスの${zd}を消せます。`}))}}return out}
function xyzWing({V,C}){const out=[];const bv=[];for(let i=0;i<81;i++)if(!V[i]&&pc(C[i])===2)bv.push(i);
for(let p=0;p<81;p++){if(V[p]||pc(C[p])!==3)continue;const W=bv.filter(a=>sees(a,p)&&(C[a]&~C[p])===0);
for(const [a,b] of combos(W,2)){if(C[a]===C[b]||(C[a]|C[b])!==C[p])continue;const z=C[a]&C[b];const zd=digs(z)[0];
const el=[];for(let i=0;i<81;i++)if(![p,a,b].includes(i)&&C[i]&z&&sees(i,a)&&sees(i,b)&&sees(i,p))el.push([i,zd]);
push(out,step(C,{elim:el,focus:[p,a,b],text:`XYZ-Wing：軸${nm(p)}{${digs(C[p]).join(',')}}とハサミ${nm(a)}・${nm(b)}。${zd}はこの3マスのどれかに入るので、3マス全部から見えるマスの${zd}を消せます。`}))}}return out}
function wWing({V,C}){const out=[];const bv=[];for(let i=0;i<81;i++)if(!V[i]&&pc(C[i])===2)bv.push(i);
for(const [p,q] of combos(bv,2)){if(C[p]!==C[q]||sees(p,q))continue;const [a,b]=digs(C[p]);
for(const [x,y] of [[a,b],[b,a]]){// y の強リンクで橋渡し、x を消す
for(const l of strongLinks(C,y))for(const [u,v] of [[l.a,l.b],[l.b,l.a]]){if([p,q].includes(u)||[p,q].includes(v))continue;if(!sees(u,p)||!sees(v,q))continue;
const el=[];for(let i=0;i<81;i++)if(i!==p&&i!==q&&C[i]&1<<x&&sees(i,p)&&sees(i,q))el.push([i,x]);
push(out,step(C,{elim:el,focus:[p,q,u,v],links:[[p,u,'w'],[u,v,'s'],[v,q,'w']],text:`W-Wing：${nm(p)}と${nm(q)}は同じ{${a},${b}}。${y}の強リンク${nm(u)}–${nm(v)}でつながるので、どちらかが${x}。両方から見えるマスの${x}を消せます。`}))}}}return out}

// ---------- Lv4 一意性 ----------
function uniqueRect({V,C}){const out=[];
for(const [r1,r2] of combos([...Array(9).keys()],2))for(const [c1,c2] of combos([...Array(9).keys()],2)){
const cs=[r1*9+c1,r1*9+c2,r2*9+c1,r2*9+c2];if(cs.some(i=>V[i]))continue;if(new Set(cs.map(BX)).size!==2)continue;
const common=cs.reduce((m,i)=>m&C[i],1022);if(pc(common)<2)continue;
for(const [a,b] of combos(digs(common),2)){const ab=(1<<a)|(1<<b);const ex=cs.filter(i=>C[i]!==ab);const tag=`ユニーク・レクタングル`;
if(ex.length===1){const e=ex[0];push(out,step(C,{elim:[[e,a],[e,b]],focus:cs,text:`${tag}（型1）：${cs.map(nm).join('・')}が{${a},${b}}になると答えが2つになります。${nm(e)}から${a}と${b}を消せます。`}));continue}
if(ex.length!==2)continue;const [e1,e2]=ex;if(RW(e1)!==RW(e2)&&CL(e1)!==CL(e2))continue;
const shared=UOF[e1].filter(u=>UOF[e2].includes(u));
// 型2
if(C[e1]===C[e2]&&pc(C[e1])===3){const c=digs(C[e1]&~ab)[0];const el=[];for(let i=0;i<81;i++)if(!cs.includes(i)&&C[i]&1<<c&&sees(i,e1)&&sees(i,e2))el.push([i,c]);
push(out,step(C,{elim:el,focus:cs,text:`${tag}（型2）：${nm(e1)}か${nm(e2)}のどちらかが${c}。両方から見えるマスの${c}を消せます。`}))}
// 型4
for(const u of shared)for(const [x,y] of [[a,b],[b,a]]){const xs=cellsWith(C,u,x);if(xs.length===2&&xs.includes(e1)&&xs.includes(e2))
push(out,step(C,{elim:[[e1,y],[e2,y]],focus:cs,area:UNITS[u],text:`${tag}（型4）：${UN(u)}で${x}は${nm(e1)}・${nm(e2)}にしか入れません。だからこの2マスから${y}を消せます。`}))}
// 型3
const X=(C[e1]|C[e2])&~ab;if(pc(X)>=1)for(const u of shared){const others=UNITS[u].filter(i=>!V[i]&&C[i]&&!cs.includes(i));
for(let k=1;k<=3;k++)for(const set of combos(others,k)){let um=X;for(const i of set)um|=C[i];if(pc(um)!==k+1)continue;
const el=[];for(const i of others)if(!set.includes(i))for(const d of digs(C[i]&um))el.push([i,d]);
push(out,step(C,{elim:el,focus:[...cs,...set],area:UNITS[u],text:`${tag}（型3）：${nm(e1)}・${nm(e2)}の余分な候補{${digs(X).join(',')}}を1マスとみなすと、${set.map(nm).join('・')}と組になります。${UN(u)}の他のマスから{${digs(um).join(',')}}を消せます。`}))}}}}
return out}
function bug({V,C}){const out=[];let t=-1;for(let i=0;i<81;i++){if(V[i])continue;const n=pc(C[i]);if(n===2)continue;if(n===3&&t<0){t=i;continue}return out}if(t<0)return out;
let ans=0;for(const d of digs(C[t])){if(UOF[t].every(u=>cellsWith(C,u,d).length===3))ans=d}if(!ans)return out;
for(let u=0;u<27;u++)for(let d=1;d<=9;d++){const n=cellsWith(C,u,d).length;if(n===0||n===2)continue;if(n===3&&d===ans&&UOF[t].includes(u))continue;return out}
push(out,step(C,{place:[[t,ans]],focus:[t],text:`BUG+1：3候補のマスは${nm(t)}だけ。ここが${ans}以外だと答えが複数になるので、${nm(t)}＝${ans}です。`}));return out}

// ---------- Lv4 色・チェーン ----------
function coloring({C}){const out=[];for(let d=1;d<=9;d++){const L=strongLinks(C,d);const adj={};for(const l of L){(adj[l.a]=adj[l.a]||[]).push(l.b);(adj[l.b]=adj[l.b]||[]).push(l.a)}
const col={};for(const s0 of Object.keys(adj).map(Number)){if(s0 in col)continue;const comp=[s0];col[s0]=0;for(let k=0;k<comp.length;k++)for(const n of adj[comp[k]])if(!(n in col)){col[n]=1-col[comp[k]];comp.push(n)}
if(comp.length<3)continue;const g=[comp.filter(i=>col[i]===0),comp.filter(i=>col[i]===1)];
const links=L.filter(l=>comp.includes(l.a)).map(l=>[l.a,l.b,'s']);
for(const k of [0,1]){if(g[k].some(a=>g[k].some(b=>a<b&&sees(a,b))))push(out,step(C,{elim:g[k].map(i=>[i,d]),focus:comp,links,colors:g,text:`シンプルカラーリング（数字${d}、ラップ）：同じ色の2マスが同じハウスにあるので、その色は全部偽。そのマスから${d}を消せます。`}))}
const el=[];for(let i=0;i<81;i++)if(C[i]&1<<d&&!comp.includes(i)&&g[0].some(a=>sees(i,a))&&g[1].some(b=>sees(i,b)))el.push([i,d]);
push(out,step(C,{elim:el,focus:comp,links,colors:g,text:`シンプルカラーリング（数字${d}、トラップ）：どちらかの色が全部${d}。両方の色から見えるマスの${d}を消せます。`}))}}return out}

// 汎用の交互推論チェーン（BFS）。nodes: [{i,d}]、strong/weak 隣接、端の判定
function chainSearch(nodes,strongAdj,weakAdj,minNodes,maxNodes,onEnds,deadline){const N=nodes.length;
for(let s=0;s<N;s++){if(DL()>deadline)return;const dist=new Int16Array(2*N).fill(-1),par=new Int32Array(2*N).fill(-1);const q=[s*2];dist[s*2]=0;
for(let h=0;h<q.length;h++){const st=q[h],n=st>>1,p=st&1;if(dist[st]>=maxNodes-1)continue;const adj=p===0?strongAdj[n]:weakAdj[n];
for(const m of adj){const ns=m*2+(1-p);if(dist[ns]>=0)continue;dist[ns]=dist[st]+1;par[ns]=st;q.push(ns);
if(ns&1&&m!==s&&dist[ns]+1>=minNodes){const path=[];let x=ns;while(x>=0){path.push(x>>1);x=par[x]}path.reverse();if(new Set(path).size!==path.length)continue;if(onEnds(path))return}}}}}
function chainLinks(nodes,path){const L=[];for(let k=0;k+1<path.length;k++){const a=nodes[path[k]],b=nodes[path[k+1]];if(a.i!==b.i)L.push([a.i,b.i,k%2===0?'s':'w'])}return L}
function xChain({C}){const out=[];const dl=DL()+120;for(let d=1;d<=9;d++){const cs=[];for(let i=0;i<81;i++)if(C[i]&1<<d)cs.push(i);const nodes=cs.map(i=>({i,d}));const idx=new Map(cs.map((i,k)=>[i,k]));
const S=cs.map(()=>[]),W=cs.map(()=>[]);for(const l of strongLinks(C,d)){S[idx.get(l.a)].push(idx.get(l.b));S[idx.get(l.b)].push(idx.get(l.a))}
for(let a=0;a<cs.length;a++)for(let b=0;b<cs.length;b++)if(a!==b&&sees(cs[a],cs[b]))W[a].push(b);
let stop=false;chainSearch(nodes,S,W,4,8,path=>{const s=cs[path[0]],e=cs[path[path.length-1]];const on=path.map(k=>cs[k]);
const el=[];for(let i=0;i<81;i++)if(C[i]&1<<d&&!on.includes(i)&&sees(i,s)&&sees(i,e))el.push([i,d]);
stop=push(out,step(C,{elim:el,focus:on,links:chainLinks(nodes,path),text:`X-Chain（数字${d}）：${on.map(nm).join('→')}。両端の${nm(s)}か${nm(e)}が${d}なので、両方から見えるマスの${d}を消せます。`}),20);return stop},dl);if(stop)break}return out}
function xyChain({V,C}){const out=[];const bv=[];for(let i=0;i<81;i++)if(!V[i]&&pc(C[i])===2)bv.push(i);const nodes=[];const id=new Map();
for(const i of bv)for(const d of digs(C[i])){id.set(i*10+d,nodes.length);nodes.push({i,d})}
const S=nodes.map(()=>[]),W=nodes.map(()=>[]);nodes.forEach((n,k)=>{const o=digs(C[n.i]).find(x=>x!==n.d);S[k].push(id.get(n.i*10+o));for(const j of bv)if(j!==n.i&&C[j]&1<<n.d&&sees(j,n.i))W[k].push(id.get(j*10+n.d))});
// 始点は「入口の数字が偽→出口が真」：ノード (s, z) を偽側の始まりとして扱うため、端は同じ数字 z
chainSearch(nodes,S,W,6,16,path=>{const A=nodes[path[0]],B=nodes[path[path.length-1]];if(A.d!==B.d||A.i===B.i)return false;const on=[...new Set(path.map(k=>nodes[k].i))];
const el=[];for(let i=0;i<81;i++)if(C[i]&1<<A.d&&!on.includes(i)&&sees(i,A.i)&&sees(i,B.i))el.push([i,A.d]);
return push(out,step(C,{elim:el,focus:on,links:chainLinks(nodes,path),text:`XY-Chain：二択マス${on.map(nm).join('→')}の鎖。両端のどちらかが${A.d}なので、両方から見えるマスの${A.d}を消せます。`}),20)},DL()+120);return out}
function remotePair({V,C}){const out=[];const bv=[];for(let i=0;i<81;i++)if(!V[i]&&pc(C[i])===2)bv.push(i);const groups={};for(const i of bv)(groups[C[i]]=groups[C[i]]||[]).push(i);
for(const m in groups){const g=groups[m];if(g.length<4)continue;const [a,b]=digs(+m);
for(const s of g){const dist={[s]:0},par={};const q=[s];for(let h=0;h<q.length;h++){for(const n of g)if(!(n in dist)&&sees(n,q[h])){dist[n]=dist[q[h]]+1;par[n]=q[h];q.push(n)}}
for(const t of g){if(!(t in dist)||dist[t]<3||dist[t]%2!==1||t<s)continue;const path=[t];while(path[path.length-1]!==s)path.push(par[path[path.length-1]]);
const el=[];for(let i=0;i<81;i++)if(!path.includes(i)&&sees(i,s)&&sees(i,t)){if(C[i]&1<<a)el.push([i,a]);if(C[i]&1<<b)el.push([i,b])}
const links=[];for(let k=0;k+1<path.length;k++)links.push([path[k],path[k+1],'w']);
if(push(out,step(C,{elim:el,focus:path,links,text:`リモートペア：同じ{${a},${b}}の鎖。${nm(s)}と${nm(t)}は逆の数字になるので、両方から見えるマスの${a}と${b}を消せます。`}),20))return out}}}return out}

// ---------- Lv5 上級 ----------
function finnedFish({C}){const out=[];for(const n of [2,3])for(let d=1;d<=9;d++)for(const rowsBase of [true,false]){
const lines=[];for(let k=0;k<9;k++){const cs=cellsWith(C,rowsBase?k:9+k,d);if(cs.length>=1&&cs.length<=n+3)lines.push({k,cs})}
for(const set of combos(lines,n)){const U=new Set();for(const l of set)for(const i of l.cs)U.add(rowsBase?CL(i):RW(i));if(U.size<=n)continue;
for(const cov of combos([...U],n)){const cv=new Set(cov);const fins=set.flatMap(l=>l.cs).filter(i=>!cv.has(rowsBase?CL(i):RW(i)));if(!fins.length)continue;const fb=BX(fins[0]);if(fins.some(i=>BX(i)!==fb))continue;
const baseK=new Set(set.map(l=>l.k));const el=[];for(const ck of cov)for(const i of UNITS[rowsBase?9+ck:ck]){const bk=rowsBase?RW(i):CL(i);if(!baseK.has(bk)&&BX(i)===fb&&C[i]&1<<d)el.push([i,d])}
push(out,step(C,{elim:el,focus:set.flatMap(l=>l.cs),area:UNITS[18+fb],text:`フィン付き${FISH[n]}（数字${d}）：余分な候補（フィン）${fins.map(nm).join('・')}がボックス${fb+1}にまとまっています。フィンと同じボックスで、${FISH[n]}として消せるマスの${d}を消せます。`}),30)}}}return out}
function aic({V,C}){const out=[];const nodes=[],id=new Map();for(let i=0;i<81;i++)if(!V[i])for(const d of digs(C[i])){id.set(i*10+d,nodes.length);nodes.push({i,d})}
const S=nodes.map(()=>[]),W=nodes.map(()=>[]);
nodes.forEach((n,k)=>{const ds=digs(C[n.i]);if(ds.length===2)S[k].push(id.get(n.i*10+ds.find(x=>x!==n.d)));for(const x of ds)if(x!==n.d)W[k].push(id.get(n.i*10+x));
for(const u of UOF[n.i]){const cs=cellsWith(C,u,n.d);if(cs.length===2){const o=cs.find(j=>j!==n.i);const t=id.get(o*10+n.d);if(!S[k].includes(t))S[k].push(t)}}
for(let j=0;j<81;j++)if(j!==n.i&&C[j]&1<<n.d&&sees(j,n.i))W[k].push(id.get(j*10+n.d))});
chainSearch(nodes,S,W,4,10,path=>{const A=nodes[path[0]],B=nodes[path[path.length-1]];const on=path.map(k=>nodes[k]);const el=[];
if(A.d===B.d&&A.i!==B.i){for(let i=0;i<81;i++)if(C[i]&1<<A.d&&i!==A.i&&i!==B.i&&sees(i,A.i)&&sees(i,B.i)&&!on.some(o=>o.i===i&&o.d===A.d))el.push([i,A.d])}
else if(A.d!==B.d&&A.i===B.i){for(const d of digs(C[A.i]))if(d!==A.d&&d!==B.d)el.push([A.i,d])}
else if(A.d!==B.d&&sees(A.i,B.i)){el.push([A.i,B.d],[B.i,A.d])}
const txt=on.map(o=>`${nm(o.i)}(${o.d})`).join('→');
return push(out,step(C,{elim:el,focus:[...new Set(on.map(o=>o.i))],links:chainLinks(nodes,path),text:`AIC：${txt}。両端の「${nm(A.i)}＝${A.d}」か「${nm(B.i)}＝${B.d}」のどちらかが真なので、消せる候補があります。`}),20)},DL()+180);return out}
function alsXZ({V,C}){const out=[];const als=[];const seen=new Set();
for(let u=0;u<27;u++){const E=UNITS[u].filter(i=>!V[i]&&C[i]);for(let n=1;n<=Math.min(4,E.length-1);n++)for(const cs of combos(E,n)){let m=0;for(const i of cs)m|=C[i];if(pc(m)!==n+1)continue;const key=cs.join(',');if(seen.has(key))continue;seen.add(key);als.push({cs,m})}}
const dl=DL()+180;
for(let x=0;x<als.length;x++){if(DL()>dl)break;for(let y=x+1;y<als.length;y++){const A=als[x],B=als[y];const common=A.m&B.m;if(pc(common)<2)continue;if(A.cs.some(i=>B.cs.includes(i)))continue;
for(const X of digs(common)){const xa=A.cs.filter(i=>C[i]&1<<X),xb=B.cs.filter(i=>C[i]&1<<X);if(!xa.every(a=>xb.every(b=>sees(a,b))))continue;
for(const Z of digs(common)){if(Z===X)continue;const zc=[...A.cs,...B.cs].filter(i=>C[i]&1<<Z);const el=[];
for(let i=0;i<81;i++)if(C[i]&1<<Z&&!A.cs.includes(i)&&!B.cs.includes(i)&&zc.every(j=>sees(i,j)))el.push([i,Z]);
if(push(out,step(C,{elim:el,focus:[...A.cs,...B.cs],text:`ALS-XZ：組A{${A.cs.map(nm).join('・')}}と組B{${B.cs.map(nm).join('・')}}。${X}は両方には入れないので、${Z}がどちらかの組に入ります。全部の${Z}から見えるマスの${Z}を消せます。`}),20))return out}}}}return out}

const TECHS=[
{id:'fh',lv:1,fam:'シングル',name:'ラストワン',find:fullHouse},
{id:'hs',lv:1,fam:'シングル',name:'ヒドゥンシングル',find:hiddenSingle},
{id:'ns',lv:1,fam:'シングル',name:'ネイキッドシングル（確定）',find:nakedSingle},
{id:'pt',lv:2,fam:'交差',name:'ポインティング',find:pointing},
{id:'cl',lv:2,fam:'交差',name:'ボックス・ライン・リダクション',find:claiming},
{id:'nk',lv:2,fam:'部分集合',name:'ネイキッド ペア／トリプル／クアッド',find:naked},
{id:'hd',lv:2,fam:'部分集合',name:'隠れ候補（ヒドゥン 1〜4）',find:hidden},
{id:'x2',lv:3,fam:'フィッシュ',name:'X-Wing',find:fishN(2)},
{id:'x3',lv:3,fam:'フィッシュ',name:'ソードフィッシュ',find:fishN(3)},
{id:'x4',lv:3,fam:'フィッシュ',name:'ジェリーフィッシュ',find:fishN(4)},
{id:'sk',lv:3,fam:'単数字パターン',name:'スカイスクレイパー',find:skyscraper},
{id:'kt',lv:3,fam:'単数字パターン',name:'2-String Kite',find:kite},
{id:'er',lv:3,fam:'単数字パターン',name:'エンプティ・レクタングル',find:emptyRect},
{id:'xy',lv:3,fam:'ウィング',name:'XY-Wing',find:xyWing},
{id:'xz',lv:3,fam:'ウィング',name:'XYZ-Wing',find:xyzWing},
{id:'ww',lv:3,fam:'ウィング',name:'W-Wing',find:wWing},
{id:'ur',lv:4,fam:'一意性',name:'ユニーク・レクタングル',find:uniqueRect},
{id:'bg',lv:4,fam:'一意性',name:'BUG+1',find:bug},
{id:'co',lv:4,fam:'色・チェーン',name:'シンプルカラーリング',find:coloring},
{id:'xc',lv:4,fam:'色・チェーン',name:'X-Chain',find:xChain},
{id:'yc',lv:4,fam:'色・チェーン',name:'XY-Chain',find:xyChain},
{id:'rp',lv:4,fam:'色・チェーン',name:'リモートペア',find:remotePair},
{id:'ff',lv:5,fam:'上級',name:'フィン付きフィッシュ',find:finnedFish},
{id:'ai',lv:5,fam:'上級',name:'AIC（交互推論チェーン）',find:aic},
{id:'al',lv:5,fam:'上級',name:'ALS-XZ',find:alsXZ}];
// 易しい順に試して最初に見つかった手
function next(ctx,ids){for(const t of TECHS){if(ids&&!ids.includes(t.id))continue;const s=t.find(ctx);if(s.length)return {tech:t,step:s[0],all:s}}return null}
root.SudokuEngine={TECHS,next,UNITS,sees,pc,digs,nm,RW,CL,BX};
})(typeof window!=='undefined'?window:globalThis);
