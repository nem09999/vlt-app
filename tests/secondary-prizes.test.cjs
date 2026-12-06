'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),P=require('../lib/secondary-prizes.cjs');
const d={id:'01597',date:'2026-12-04'};
const mk=(winner,amount)=>'<thead><tr><th>Giải thưởng<th>Trùng khớp<th>Số lượng giải<th>Giá trị giải (đ)<tbody><tr><td>Jackpot<td><i></i><td>'+winner+'<td>'+amount+'</table>';
test('minified Đại Phát count 0 and published VND; correct draw only',()=>{const s='Kỳ 1597: Thứ Sáu, 04-12-2026<div>numbers</div><table>'+mk(0,'31.440.357.500');A.deepEqual(P.extract(s,'mega','DAI_PHAT',d),{Jackpot:{winners:0,publishedAmount:31440357500}});A.deepEqual(P.extract(s,'mega','DAI_PHAT',{...d,date:'2026-12-05'}),{});});
test('amount mismatch, missing or winner mismatch never published',()=>{const a={Jackpot:{winners:0,publishedAmount:10000}},b=structuredClone(a);A.deepEqual(P.agree('mega',a,b),a);b.Jackpot.winners=1;A.deepEqual(P.agree('mega',a,b),{});b.Jackpot.winners=0;b.Jackpot.publishedAmount=5;A.deepEqual(P.agree('mega',a,b),{});A.deepEqual(P.agree('mega',a,{}),{});});
test('two Jackpot categories are distinct',()=>{const a={'Jackpot 1':{winners:0,publishedAmount:100},'Jackpot 2':{winners:1,publishedAmount:40}},b=structuredClone(a);b['Jackpot 2'].winners=2;A.deepEqual(P.agree('power',a,b),{'Jackpot 1':a['Jackpot 1']});});
