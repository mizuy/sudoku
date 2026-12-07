#!/usr/bin/env node
// practice-data.js の全問題を検算する。 node tools/check-practice.js
'use strict';
const path=require('path');
for(const f of ['engine.js','practice.js','practice-data.js'])require(path.join(__dirname,'..',f));
const P=globalThis.SudokuPractice,D=globalThis.SudokuPracticeData;
let bad=0,n=0;
for(const [id,list] of Object.entries(D.bank))for(const [k,prob] of list.entries()){n++;const e=P.verify(prob);if(e){bad++;console.log(id,k,e)}}
console.log(`${n}問中 NG ${bad}`);process.exit(bad?1:0);
