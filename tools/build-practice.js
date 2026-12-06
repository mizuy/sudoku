#!/usr/bin/env node
// 解法ごとの練習問題集を作り、practice-data.js に書き出す。
//   node tools/build-practice.js [1問集あたりの問題数=20] [秒数=600] [シード=1]
// 同じシードなら同じ問題集になる（時間切れの位置が変わらない限り）。
'use strict';
const path=require('path'),fs=require('fs');
require(path.join(__dirname,'..','engine.js'));
require(path.join(__dirname,'..','practice.js'));
const ENG=globalThis.SudokuEngine,P=globalThis.SudokuPractice;
const N=+process.argv[2]||20,SEC=+process.argv[3]||600,SEED=+process.argv[4]||1;
const R=P.rng(SEED);
const bank={};for(const t of ENG.TECHS)bank[t.id]=[];
const full=id=>bank[id].length>=N&&bank[id].every(p=>p.exclusive);
const t0=Date.now();let puzzles=0,solved=0;
const log=()=>console.error(`${((Date.now()-t0)/1000|0)}s 問題${puzzles}（解けた${solved}） `+ENG.TECHS.map(t=>`${t.id}:${bank[t.id].filter(p=>p.exclusive).length}/${bank[t.id].length}`).join(' '));
let lastLog=0;
while(Date.now()-t0<SEC*1000&&!ENG.TECHS.every(t=>full(t.id))){
  const {p,sol}=P.puzzle(R);puzzles++;const used=new Set();
  const ok=P.harvest(p,sol,R,prob=>{
    const B=bank[prob.tech];if(used.has(prob.tech))return;// 1つの問題からは手筋ごとに1局面まで
    if(prob.lv===1&&R()<0.85)return;// Lv1 の局面は多すぎるので間引く
    if(P.verify(prob)){console.error('検算NG',prob.tech,P.verify(prob));return}
    if(B.length<N){B.push(prob);used.add(prob.tech);return}
    // いっぱいなら、同じレベルで他に効く手筋がいちばん多い問題と入れ替える
    let k=0;for(let j=1;j<B.length;j++)if(B[j].alsoWorks.length>B[k].alsoWorks.length)k=j;
    if(prob.alsoWorks.length<B[k].alsoWorks.length){B[k]=prob;used.add(prob.tech)}
  });
  if(ok)solved++;
  if(Date.now()-lastLog>15000){lastLog=Date.now();log()}
}
log();
// 並び: 同じレベルで他に効く手筋が少ない順、次に進む量が少ない（＝見つけにくい）順
for(const id in bank)bank[id].sort((a,b)=>(a.alsoWorks.length-b.alsoWorks.length)||(a.gain-b.gain));
const meta={generated:new Date().toISOString().slice(0,10),seed:SEED,perTech:N,puzzles,
 counts:Object.fromEntries(ENG.TECHS.map(t=>[t.id,{all:bank[t.id].length,exclusive:bank[t.id].filter(p=>p.exclusive).length}]))};
const out=`// 自動生成: node tools/build-practice.js ${N} ${SEC} ${SEED}\n// 手筋ごとの練習問題集。形式は practice.js の説明を参照。\n(function(root){root.SudokuPracticeData=${JSON.stringify({meta,bank})};})(typeof window!=='undefined'?window:globalThis);\n`;
fs.writeFileSync(path.join(__dirname,'..','practice-data.js'),out);
console.error('書き出し: practice-data.js',(out.length/1024|0)+'KB');
