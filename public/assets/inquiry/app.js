'use strict';

const $=id=>document.getElementById(id);
const sample=[[1200,60,6,4],[1200,30,12,8]],labels=['Media spend (USD)','Unique inquiries','Qualified inquiries','Qualified prospects who attended a call'];
const names=['A','B'];
const money=x=>x==null?'—':x.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2});
const pct=x=>x==null?'—':(x*100).toFixed(1)+'%';
const ratio=(a,b)=>b?a/b:null;
for(const n of names){
 const card=document.createElement('article');
 card.innerHTML='<h2>Campaign '+n+'</h2>'+labels.map((l,i)=>'<div class="row"><label for="'+n+i+'">'+l+'</label><input type="number" min="'+(i?0:.01)+'" step="'+(i?1:.01)+'" inputmode="'+(i?'numeric':'decimal')+'" id="'+n+i+'" aria-label="Campaign '+n+' '+l+'" placeholder="—"></div>').join('')+'<div class="panel" id="out'+n+'"></div>';
 $('cards').append(card);
}
function calc(n){
 let inputs=labels.map((_,i)=>$(n+i)),out=$('out'+n);
 function warn(m){out.innerHTML='<p>'+m+'</p>';return null}
 if(inputs.some(x=>x.validity.badInput))return warn('Enter a valid number.');
 if(inputs.some(x=>!x.value)){out.textContent='Fill in all four values. Use 0 for no inquiries or calls.';return null}
 let [s,t,q,c]=inputs.map(x=>x.valueAsNumber);
 if(s<=0||inputs[0].validity.stepMismatch||s>1e12)return warn('Use positive spend with up to two decimal places (maximum $1 trillion).');
 if([t,q,c].some(x=>x<0||!Number.isSafeInteger(x)))return warn('Counts must be whole numbers of zero or more.');
 if(q>t)return warn('Qualified inquiries cannot exceed total inquiries.');
 if(c>q)return warn('Attendees cannot exceed qualified inquiries.');
 let cost=ratio(s,q),raw=ratio(s,t),held=ratio(s,c),rate=ratio(q,t);
 const row=(label,val)=>'<div class="row"><span>'+label+'</span><strong>'+val+'</strong></div>';
 out.innerHTML='<small>Cost per qualified inquiry</small><b>'+money(cost)+'</b>'+row('Qualification rate',pct(rate))+'<div class="bar"><div style="width:'+(100*rate)+'%"></div></div>'+row('Cost per inquiry',money(raw))+row('Cost per attended call',money(held));
 return {cost,raw,held};
}
function update(){
 let [a,b]=names.map(calc);
 function say(h,p){$('headline').textContent=h;$('note').textContent=p}
 if(!a||!b)return say('Complete both campaigns to compare.','A dash means there is no cost or rate to report yet.');
 if(!a.cost||!b.cost)return say((!a.cost&&!b.cost?'Neither campaign has a':'Campaign '+(!a.cost?'A':'B')+' has no')+' qualified inquiry yet.','A zero count leaves the cost undefined. Review targeting and pending inquiries before comparing campaigns.');
 const cents=x=>Number(x.toLocaleString('en-US',{useGrouping:false,minimumFractionDigits:2,maximumFractionDigits:2}).replace('.',''));
 let diff=cents(a.cost)-cents(b.cost);
 if(!diff)return say('The two qualified inquiry costs are tied to the cent.','Compare attended calls and closed business before choosing which campaign to test next.');
 let [win,other,w,l]=diff<0?[a,b,'A','B']:[b,a,'B','A'];
 let intro=cents(win.raw)>cents(other.raw)?'Campaign '+l+' has cheaper initial inquiries and a lower qualification rate. ':'';
 let advice=(!win.held||!other.held)?'Wait for attended calls from both campaigns before shifting spend.':(cents(win.held)>cents(other.held)?'Campaign '+l+' has cheaper attended calls. Check booking and attendance before shifting spend.':'Compare closed clients and revenue before shifting spend.');
 say('Campaign '+w+' costs '+money(Math.abs(diff)/100)+' less per qualified inquiry.',intro+advice);
}
function load(useSample){
 names.forEach((n,j)=>labels.forEach((_,i)=>$(n+i).value=useSample?sample[j][i]:''));
 $('state').textContent=useSample?'Illustrative example · USD':'Your numbers · USD';update();
}
$('clear').onclick=()=>{load(false);$('A0').focus()};$('sample').onclick=()=>load(true);
$('cards').addEventListener('input',()=>{$('state').textContent='Edited values · USD';update()});load(true);

function showExample(fit){
 const chart=$('chart');
 const prices=fit?[200,100]:[20,40];
 const message=fit?'B costs 50% less per qualified inquiry.':'A costs 50% less per lead.';
 for(const [i,side] of ['left','right'].entries()){
  const high=fit===(i===0);
  const stack=$(side+'Stack');
  stack.replaceChildren();
  for(let j=0;j<(high?6:3);j++){
   const slab=document.createElementNS(chart.namespaceURI,'use');
   slab.setAttribute('href','#block');
   slab.setAttribute('transform','translate(0 '+(-32*j)+') scale(1 .85)');
   stack.append(slab);
  }
  $(side+'Price').textContent='$'+prices[i];
  $(side+'Price').setAttribute('y',high?'56':'152');
 }
 $('annotation').setAttribute('transform',fit?'':'translate(540 0) scale(-1 1)');
 $('exampleText').textContent=message;
 chart.setAttribute('aria-label','Campaign A costs $'+prices[0]+' and B costs $'+prices[1]+(fit?' per qualified inquiry.':' per lead.'));
 for(const btn of document.querySelectorAll('[data-mode]'))btn.setAttribute('aria-pressed',String((btn.dataset.mode==='fit')===fit));
}
for(const b of document.querySelectorAll('[data-mode]')) b.onclick=()=>showExample(b.dataset.mode==='fit');
showExample(true);
$('print').onclick=()=>window.print();
function unlock(scroll){
 $('intro').hidden=true;
 $('tool').hidden=false;
 if(scroll){$('tool').focus({preventScroll:true});window.scrollTo(0,0)}
}
try{if(sessionStorage.getItem('tdxCalc')==='yes') unlock(false)}catch{}

$('privacy').onclick=()=>$('policy').showModal();
document.querySelector('#policy .close').onclick=()=>$('policy').close();

const form=$('gate');
const error=form.querySelector('.error');
const button=form.querySelector('button');
form.oninput=()=>{error.textContent=''};
let pending;
async function submissionId(email){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email));
 const key=Array.from(new Uint8Array(hash)).join('-');
 try{pending=JSON.parse(sessionStorage.getItem('tdxCalcPending'))||pending}catch{}
 if(pending?.key!==key) pending={key,id:'tdx-'+crypto.randomUUID()};
 try{sessionStorage.setItem('tdxCalcPending',JSON.stringify(pending))}catch{}
 return pending.id;
}
form.onsubmit=async event=>{
 event.preventDefault();
 if(button.disabled)return;
 const email=$('email').value.trim().toLowerCase();
 error.textContent='';
 button.disabled=true;
 try{
  const params=new URLSearchParams(location.search);
  const utm={};
  if(document.cookie.split(';').some(c=>c.trim()==='td_tracking_consent=accepted')){
   for(const key of ['utm_source','utm_medium','utm_campaign'])utm[key]=(params.get(key)||'').slice(0,100);
  }
  const body={formType:'tdx_calculator_access',eventId:await submissionId(email),answers:{email},utm};
  const response=await fetch('/api/leads',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
   signal:AbortSignal.timeout(16000)
  });
  const data=await response.json();
  if(!response.ok||data.ok!==true){
   error.textContent=response.status===400?'Please enter a valid work email address.':'We couldn’t confirm access. Please try again.';
   return;
  }
  try{sessionStorage.setItem('tdxCalc','yes');sessionStorage.removeItem('tdxCalcPending')}catch{}
  form.reset();
  unlock(true);
 }catch{
  error.textContent='We couldn’t confirm access. Check your connection and try again.';
 }finally{
  button.disabled=false;
 }
};
