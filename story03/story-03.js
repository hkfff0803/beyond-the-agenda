(function(){
"use strict";
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
/* ---------- Web Audio：全部合成，默认关闭 ---------- */
var audio=null,master=null,ambient=null,soundOn=false;
function initAudio(){if(audio)return;audio=new (window.AudioContext||window.webkitAudioContext)();master=audio.createGain();master.gain.value=.45;master.connect(audio.destination)}
function noiseBuffer(seconds){var len=Math.floor(audio.sampleRate*seconds),buf=audio.createBuffer(1,len,audio.sampleRate),d=buf.getChannelData(0),last=0;for(var i=0;i<len;i++){var w=Math.random()*2-1;last=(last+.02*w)/1.02;d[i]=last*3.2}return buf}
function startAmbient(){if(!audio||ambient)return;var src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();src.buffer=noiseBuffer(3);src.loop=true;filter.type="lowpass";filter.frequency.value=430;gain.gain.value=.035;src.connect(filter);filter.connect(gain);gain.connect(master);src.start();ambient={src:src,gain:gain}}
function stopAmbient(){if(ambient){try{ambient.src.stop()}catch(e){}ambient=null}}
function burst(type,freq,dur,vol){if(!soundOn||!audio)return;var t=audio.currentTime,src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();src.buffer=noiseBuffer(dur+.05);filter.type=type;filter.frequency.setValueAtTime(freq,t);if(type==="bandpass")filter.Q.value=.8;gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.001,t+dur);src.connect(filter);filter.connect(gain);gain.connect(master);src.start(t);src.stop(t+dur+.02)}
function tone(freq,dur,vol,type){if(!soundOn||!audio)return;var t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type=type||"sine";o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*.55),t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur)}
var sfx={paper:function(){burst("bandpass",1800,.14,.22)},stamp:function(){tone(75,.19,.42);burst("lowpass",700,.12,.35)},click:function(){tone(900,.04,.08,"square")}};
$("#soundToggle").addEventListener("click",function(){initAudio();if(audio.resume)audio.resume();soundOn=!soundOn;this.setAttribute("aria-pressed",String(soundOn));$("#soundCaption").textContent=soundOn?"声音 · 开":"声音 · 关";if(soundOn){startAmbient();sfx.click()}else stopAmbient()});
/* ---------- S0 只保留一个动作：把付息单递出去 ---------- */
var receipt=$("#receipt"),hero=$("#s0"),receiptDone=false;
function pushReceipt(){
  if(receiptDone)return;
  receiptDone=true;
  hero.classList.add("is-pushed");
  $("#receiptStatus").textContent="未支付";
  receipt.setAttribute("aria-label","付息单已递出，未支付");
  sfx.paper();
  setTimeout(sfx.stamp,360);
}
receipt.addEventListener("click",pushReceipt);
/* 第三幕：按全国食品价格同比涨幅换算，同一篮食品保留一位小数。 */
var budget=$("#foodBudget");
function showBudget(){
  var amount=Number(budget.value);
  var extra=amount*186/1000;
  $("#foodOld").textContent=amount;
  $("#foodNew").textContent=(amount+extra).toFixed(1);
  $("#foodCost").textContent="原来花 "+amount+" 克瓦查，一年后约需多付 "+extra.toFixed(1)+" 克瓦查。";
}
budget.hidden=false;
budget.addEventListener("input",showBudget);
showBudget();
/* ---------- 图片错误兜底 ---------- */
$$("img").forEach(function(img){img.addEventListener("error",function(){this.style.opacity="0";if(this.parentElement)this.parentElement.classList.add("image-missing")})});
})();
