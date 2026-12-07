// run.js の出力をまとめて、ページ用の集計 JSON を作る
const fs=require('fs');
const files=process.argv.slice(2,-1), OUT=process.argv.at(-1);
let techs,levels,res=[];
for(const f of files){const d=JSON.parse(fs.readFileSync(f));techs=d.techs;levels=d.levels;res.push(...d.res)}
const groups=[...levels.map((l,i)=>({key:l.name,f:r=>r.lv===i})),{key:'全体',f:()=>true}];
const techRows=[],levelRows=[];
for(const g of groups){const rs=res.filter(g.f);const n=rs.length;
  const stuckAt=[0,0,0,0,0,0];for(const r of rs)for(const h of r.hitsLv||[])stuckAt[h]++;
  for(const t of techs){if(t.lv<2)continue;let cnt=0,used=0,need=0,needc=0;
    for(const r of rs){const c=r.used[t.id]||0;cnt+=c;if(c)used++;if(r.need.includes(t.id))need++;if(r.needCap.includes(t.id))needc++}
    techRows.push({difficulty:g.key,id:t.id,technique:t.name,level:t.lv,family:t.fam,puzzles:n,uses:cnt,
      uses_per_100:+(cnt/n*100).toFixed(2),used_pct:+(used/n*100).toFixed(2),needed_pct:+(need/n*100).toFixed(2),needed_puzzles:need,needed_in_level_pct:+(needc/n*100).toFixed(2),
      stuck_pct:stuckAt[t.lv]?+(cnt/stuckAt[t.lv]*100).toFixed(1):0})}
  const m=[0,0,0,0,0,0];let un=0;for(const r of rs){if(!r.solved)un++;else m[r.maxLv]++}
  const row={difficulty:g.key,puzzles:n,avg_clues:+(rs.reduce((a,r)=>a+r.clues,0)/n).toFixed(1)};
  for(let k=1;k<=5;k++)row['lv'+k+'_pct']=+(m[k]/n*100).toFixed(2);row.unsolved_pct=+(un/n*100).toFixed(2);
  for(let k=2;k<=5;k++)row['stuck_lv'+k]=stuckAt[k];
  levelRows.push(row)}
const code=fs.readFileSync(__dirname+'/run.js','utf8'),acode=fs.readFileSync(__filename,'utf8');
const meta=[{label:'run.js',value:code,type:'code',lang:'javascript'},{label:'agg.js',value:acode,type:'code',lang:'javascript'},{label:'Input',value:'engine.js（アプリの手筋エンジン）と、アプリと同じ生成法のランダム問題 '+res.length+' 問'}];
fs.writeFileSync(OUT+'_tech.json',JSON.stringify({rows:techRows,meta}));
fs.writeFileSync(OUT+'_level.json',JSON.stringify({rows:levelRows,meta}));
console.log(levelRows);console.log(techRows.filter(r=>r.difficulty==='全体').map(r=>[r.technique,r.uses_per_100,r.used_pct,r.needed_pct,r.needed_in_level_pct,r.stuck_pct].join(' ')).join('\n'));
