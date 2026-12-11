/* Mathlab — богино дуу (WebAudio-аар үүсгэнэ, файлгүй). Зөв: урамшуулсан аялгуу; алдаа: зөөлөн «дахин оролдъё»;
   шат ахих, эзэмших, худалдан авах, тоглоомын дуу. Дууг сурагч бүр өөрөө унтрааж болно (MP.Snd.on). */
(function () {
'use strict';
const Snd = globalThis.MP.Snd = { on: true };
let ctx = null;
const ac = () => { if (!ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; ctx = new A(); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
const F = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Гц
function tone(n, t, d, o) {
  o = o || {}; const c = ac(); if (!c) return; const s = c.currentTime + t, osc = c.createOscillator(), g = c.createGain();
  osc.type = o.w || 'triangle'; osc.frequency.setValueAtTime(F(n), s); if (o.glide) osc.frequency.exponentialRampToValueAtTime(F(n + o.glide), s + d);
  const v = (o.v || 0.16); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  osc.connect(g); g.connect(c.destination); osc.start(s); osc.stop(s + d + 0.05);
}
const seq = (L, o) => { if (!Snd.on) return; try { L.forEach(([n, t, d]) => tone(n, t, d, o)); } catch (e) { } };
Snd.ok = () => { const r = [[72, 0, .12], [76, .08, .12], [79, .16, .22]]; seq(Math.random() < .5 ? r : [[74, 0, .1], [78, .07, .1], [81, .14, .24]]); seq([[91, .16, .18]], { w: 'sine', v: .05 }); };
Snd.bad = () => seq([[64, 0, .16], [60, .14, .26]], { w: 'sine', v: .1 }); // зөөлөн, загнасан биш: «дахиад оролдъё»
Snd.hint = () => seq([[69, 0, .12], [72, .1, .16]], { w: 'sine', v: .08 });
Snd.level = () => seq([[67, 0, .12], [72, .1, .12], [76, .2, .12], [79, .3, .3]]);
Snd.mast = () => { seq([[72, 0, .14], [76, .12, .14], [79, .24, .14], [84, .36, .5]]); seq([[60, .36, .5], [64, .36, .5]], { w: 'sine', v: .07 }); };
Snd.coin = () => seq([[83, 0, .07], [88, .06, .2]], { w: 'square', v: .05 });
Snd.pop = () => seq([[76, 0, .08]], { w: 'sine', v: .09, glide: 7 });
Snd.boom = () => seq([[48, 0, .3]], { w: 'sawtooth', v: .06, glide: -12 });
Snd.morph = () => seq([[60, 0, .12], [64, .08, .12], [67, .16, .12], [72, .24, .12], [76, .32, .25]], { w: 'square', v: .05 });
Snd.note = (n, d) => seq([[n, 0, d || .3]], { w: 'triangle', v: .14 }); // морин хуурын тоглоом
Snd.night = () => seq([[76, 0, .4], [72, .35, .4], [67, .7, .7]], { w: 'sine', v: .07 });
})();
