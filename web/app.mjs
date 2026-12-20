import {pack} from '../core.mjs';
const $=id=>document.getElementById(id);
function act(f){return async()=>{try{await f()}catch(e){$('status').textContent=e.message}}}
function input(){return JSON.parse($('input').value)}
function save(s){const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0)),u=URL.createObjectURL(new Blob([b],{type:'application/zip'}));const a=document.createElement('a');a.href=u;a.download='media-review.zip';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$('sample').onclick=()=>{$('input').value=JSON.stringify({pages:[{url:'https://example.com/video',html:'<video src="demo.mp4"><track kind="captions" src="en.vtt"></video>',tracks:{'en.vtt':'WEBVTT\n\n00:00.000 --> 00:00.500\nA very long caption example.'}}]},null,2)};
$('file').onchange=async()=>{try{const f=$('file').files[0];if(!f||f.size>524288)throw Error('HTML file exceeds limit');const v=input();v.pages[0].html=await f.text();$('input').value=JSON.stringify(v,null,2)}catch(e){$('status').textContent=e.message}};
$('local').onclick=act(()=>{const v=input();v.pages=v.pages.slice(0,1);const r=pack(v,1);$('status').textContent=JSON.stringify(r.report,null,2);save(r.zipBase64)});
async function post(path,session){const r=await fetch(path,{method:'POST',headers:{'content-type':'application/json',...(session?{'stripe-checkout-session':session}:{})},body:JSON.stringify(input())});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j}
$('checkout').onclick=act(async()=>{const r=await post('/v1/checkout');$('pay').href=r.checkoutUrl;$('pay').hidden=false;$('session').value=r.sessionId});
$('verify').onclick=act(async()=>{const r=await post('/v1/stripe-report',$('session').value);save(r.zipBase64);$('status').textContent='Report downloaded.'});
$('sample').click();
