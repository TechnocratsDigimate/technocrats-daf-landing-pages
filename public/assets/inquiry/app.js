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
let example=false, started=false, completed=false, registered=false;
function update(){
 let [a,b]=names.map(calc);
 const ready=Boolean(a&&b&&!example);
 $('nextSteps').hidden=!ready;
 $('plan').hidden=!registered;
 $('planInfo').hidden=$('planButton').hidden=registered;
 if(ready){
  if(!completed){completed=true;window.tdxMeasure?.('calculator_complete')}
  $('advice').textContent=[a,b].map((v,i)=>{
   const prefix='Campaign '+names[i]+' — ';
   if(!v.raw)return prefix+'Check the landing page and test the inquiry form before buying more clicks.';
   if(!v.cost)return prefix+'Review rejected inquiries and include the most common disqualifier in the ad.';
   if(!v.held)return prefix+'Check response times and offer qualified prospects a specific meeting slot.';
   return prefix+'At '+money(v.held)+' per attended call, a 25% close rate would mean '+money(4*v.held)+' in ad spend per client. Check this against your actual close rate.';
  }).join(' ');
 }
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
 example=useSample;
 names.forEach((n,j)=>labels.forEach((_,i)=>$(n+i).value=useSample?sample[j][i]:''));
 $('state').textContent=useSample?'Illustrative example · USD':'Your numbers · USD';update();
}
$('clear').onclick=()=>{load(false);$('A0').focus()};$('sample').onclick=()=>load(true);
$('cards').addEventListener('input',e=>{
 if(example){
  example=false;
  for(const field of $('cards').querySelectorAll('input'))if(field!==e.target)field.value='';
 }
 if(!started&&e.target.value!==''){started=true;window.tdxMeasure?.('calculator_start')}
 $('state').textContent='Your numbers · USD';update();
});load(false);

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
try{if(sessionStorage.getItem('tdxPlan')==='yes'){registered=true;unlock(false)}}catch{}

$('privacy').onclick=()=>$('policy').showModal();
document.querySelector('#policy .close').onclick=()=>$('policy').close();

const signup=$('signup');
let mode='access';
const waiting={};
async function requestId(kind,contact){
 const storage='tdxCalcPending-'+kind;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(contact));
 const key=Array.from(new Uint8Array(digest)).join('-');
 try{waiting[kind]=JSON.parse(sessionStorage.getItem(storage))||waiting[kind]}catch{}
 if(waiting[kind]?.key!==key)waiting[kind]={key,id:'tdx-'+crypto.randomUUID()};
 try{sessionStorage.setItem(storage,JSON.stringify(waiting[kind]))}catch{}
 return waiting[kind].id;
}
function setMode(next){
 mode=next;
 const later=next==='reminder';
 $('signupTitle').textContent=later?'Remind me in one hour':'Get your action plan';
 $('instructions').textContent=later?
  'We’ll send one reminder in about an hour. Submit with this email before then and we’ll skip it.':
  $('later').hidden?'We save your work email to unlock your plan here. Your figures stay in your browser. No newsletter.':'We save your work email to show your plan here and send one calculator link. No newsletter.';
 $('submitEmail').textContent=later?'Email me one reminder':'Show my plan';
 $('switchMode').textContent=later?'Compare without email':'Email me a reminder instead';
 $('gate').querySelector('.error').textContent='';
}
function openGate(kind){
 $('alternative').hidden=true;
 setMode(kind);
 $('switchMode').hidden=kind!=='reminder';
 signup.showModal();
 $('email').focus();
 window.tdxMeasure?.('form_start');
}
$('openGate').onclick=()=>unlock(true);
$('planButton').onclick=()=>openGate('access');
$('later').onclick=()=>openGate('reminder');
$('switchMode').onclick=()=>{signup.close();unlock(true)};
$('compare').onclick=e=>{if($('tool').hidden){e.preventDefault();unlock(true)}};
$('closeGate').onclick=()=>{
 signup.close();
 if(!$('tool').hidden){window.tdxMeasure?.('form_dismiss');return}
 $('alternative').hidden=false;
 $('alternative').scrollIntoView({block:'nearest'});
 $('hideAlternative').focus({preventScroll:true});
 window.tdxMeasure?.('form_dismiss');
};
$('hideAlternative').onclick=()=>{$('alternative').hidden=true;$('openGate').focus()};
async function submit(kind,form){
 const isPhone=kind==='whatsapp';
 const field=isPhone?$('mobile'):$('email');
 const value=isPhone?field.value.replace(/[\s()-]/g,''):field.value.trim().toLowerCase();
 const error=form.querySelector('.error');
 error.textContent='';
 if(isPhone&&(!/^\+[1-9]\d{7,14}$/.test(value)||!$('waOk').checked)){
  error.textContent='Include + and your country code, then confirm your choice.';return;
 }
 const button=form.querySelector('button');
 if(button.disabled)return;
 const controls=[button,field,...(isPhone?[$('waOk')]:[$('switchMode'),$('closeGate')])];
 controls.forEach(c=>c.disabled=true);
 try{
  const eventId=await requestId(kind,value);
  const utm={};
  if(window.tdxConsent?.()){
   const params=new URLSearchParams(location.search);
   for(const key of ['utm_source','utm_medium','utm_campaign','utm_content'])utm[key]=(params.get(key)||'').slice(0,100);
  }
  const body={formType:'tdx_calculator_'+kind,eventId,utm,
   consentStatus:isPhone?'one_whatsapp_requested':kind==='reminder'?'one_hour_reminder_requested':'calculator_access_only',
   answers:isPhone?{whatsapp:value}:{email:value,fulfillment:kind==='access'?'email_receipt':'remind_in_one_hour'}};
  const response=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(18000)});
  const data=await response.json();
  if(!response.ok||data.ok!==true){
   error.textContent=response.status===400?'Check your contact details and try again.':'We couldn’t confirm your request. Please retry.';
   return;
  }
  if(!data.duplicate&&!data.replayed&&!data.isolated){
   window.tdxMeasure?.(kind==='access'?'generate_lead':kind+'_requested',eventId);
  }
  form.reset();
  if(isPhone){
   form.hidden=true;
   $('waResult').textContent=data.accepted?'Your link has been queued for WhatsApp.':'Your request is saved, but we could not confirm the message. You can open the calculator above.';
  }else{
   signup.close();
   if(kind==='reminder'){
    $('accessStatus').textContent='Reminder requested. If you open the calculator with the same email in the next hour, we’ll skip it.';
   }else{
    try{sessionStorage.setItem('tdxPlan','yes')}catch{}
    registered=true;update();$('plan').focus();
   }
  }
 }catch{
  error.textContent='We couldn’t confirm your request. Check your connection and try again.';
 }finally{controls.forEach(c=>c.disabled=false)}
}
signup.oncancel=e=>{if($('submitEmail').disabled)e.preventDefault()};
$('gate').onsubmit=e=>{e.preventDefault();submit(mode,$('gate'))};
$('wa').onsubmit=e=>{e.preventDefault();submit('whatsapp',$('wa'))};
$('chat')?.addEventListener('click',()=>window.tdxMeasure?.('whatsapp_click'));
document.querySelectorAll('.book').forEach(link=>link.addEventListener('click',()=>window.tdxMeasure?.('booking_click')));
