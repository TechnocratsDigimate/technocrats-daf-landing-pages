const main=document.querySelector('main'), all=items.flat(),key='tdxScale1',url='https://calendly.com/punj-sunny/new-meeting'
let state={n:'',g:0,a:Array(25).fill(null),q:-1}
try{const s=JSON.parse(sessionStorage.getItem(key));if(s&&s.a.length===25)state=s}catch{}
function save(){try{sessionStorage.setItem(key,JSON.stringify(state))}catch{}}
function show(html){main.innerHTML=html;save();main.focus({preventScroll:true});window.scrollTo(0,0)}
function safe(s){const e=document.createElement('div');e.textContent=s;return e.innerHTML}
function art(){return `<svg viewBox="0 0 430 240" aria-hidden=true><defs><pattern id="grid" width="46" height="23" patternUnits="userSpaceOnUse"><path d="M0 0L46 23M0 23L46 0" stroke="#1b3041" fill="none"/></pattern></defs><rect width="430" height="240" fill="url(#grid)"/>${[0,1,2,3,4].map(i=>{let h=26+i*30;return `<g transform="translate(${12+77*i},${208-h})"><path d="M0 0l34 17v${h}l-34 -17z" fill="${i===4?'#ff312c':'#a2b3c2'}"/><path d="M34 17l58 -29v${h}l-58 29z" fill="${i===4?'#a41115':'#53697a'}"/><path d="M0 0l58 -29 34 17 -58 29z" fill="${i===4?'#ff7770':'#edf4fa'}"/><text x="43" y="-42" text-anchor="middle" font-family="monospace" font-weight="bold" font-size="18" fill="${i===4?'#ff5249':'#fff'}">${'SCALE'[i]}</text></g>`}).join('')}</svg>`}
function home(){show(`<div class=grid><aside><div class=tag><i>●</i> &nbsp; 100-point assessment</div><h1>Find your<br>growth gaps<i>.</i></h1><p>See how your business scores across five pillars and get a 30-day plan for what to fix first.</p>${art()}</aside><section><h2>Set your priority</h2><p>25 questions &nbsp; · &nbsp; About 5 minutes &nbsp; · &nbsp; Free</p><label for=company>Business name <span>(optional)</span></label><input id=company maxlength=70 placeholder="Your business" oninput="state.n=this.value;save()"><label>What matters most over the next 90 days?</label>${goals.map((g,i)=>`<button class="option goal" onclick="choose(${i})"><span class=dot></span>${g}</button>`).join('')}<button class="cta full" onclick="go(0)">${state.a.some(x=>x!==null)?'Review answers':'Start assessment'} &nbsp; →</button><p class=note>Free results and a printable plan. No sign-up required.</p>${state.a.every(x=>x===null)?'<button class="plain note" onclick="example()">Preview a sample report</button>':""}</section></div>`);document.querySelector('#company').value=state.n;choose(state.g)}
function example(){state.sample=true;state.prev=state.n;state.n='Sample business';state.a=[4,3,3,2,3,2,1,2,2,1,3,1,3,3,2,3,4,3,3,2,3,2,3,3,2];go(25)}
function leaveExample(){state={n:state.prev||'',g:state.g,a:Array(25).fill(null),q:-1};home()}
function choose(i){state.g=i;document.querySelectorAll('.goal').forEach((b,j)=>{b.classList.toggle('sel',i===j);b.setAttribute('aria-pressed',i===j)});save()}
function go(q){if(q<0&&state.sample)return leaveExample();state.q=q;if(q===-1)return home();if(q===25)return report()
const p=Math.floor(q/5)
show(`<section class=quiz><div class=row><small>0${p+1} / ${pillars[p]}</small><b>${q+1} of 25</b></div><div class=bar><div style="width:${4*(q+1)}%"></div></div><p class=note>Think about the last 90 days. Choose the strongest level you can support with evidence.</p><h2>${all[q][0]}</h2>${labels.map((l,i)=>`<button class="option answer" onclick="answer(${i})"><strong>0${i}</strong>${l}<em>${details[i]}</em></button>`).join('')}<div class="row actions"><button onclick="go(${q-1})">← Back</button><button class=cta id=next onclick="go(${q+1})">${q===24?'View my report':'Next'} →</button></div>${state.a.every(x=>x!==null)&&q!==24?'<button class="plain full" onclick="go(25)">Return to report</button>':''}</section>`);answer(state.a[q])}
function answer(i){if(state.q===0&&i!==null&&state.a[0]===null)window.scaleEvent?.("scale_start",state);state.a[state.q]=i;save();document.querySelectorAll('.answer').forEach((b,j)=>{b.classList.toggle('sel',i===j);b.setAttribute('aria-pressed',i===j)});document.querySelector('#next').disabled=i===null}
function clearAll(){if(confirm('Clear this assessment and start again?')){state={n:'',g:0,a:Array(25).fill(null),q:-1};home()}}
function report(){
 if(!state.reportViewed){window.scaleEvent?.("scale_complete",state);state.reportViewed=true}
let {a,g,n}=state,{total,scores,focus,risks,tasks,band}=score(a,g),low=focus[0],best=focus[4],perfect=total===100
const review=i=>a[i]===4?'Verify the latest evidence. Recheck this control if performance slips. ':a[i]===3?'Measure the result of your existing process. ':''
const brief=`My goal is to ${goals[g].toLowerCase()}. My TDX SCALE score is ${total}/100. I would like to review ${pillars[Math.floor(tasks[0]/5)].toLowerCase()}, especially this measure — ${all[tasks[0]][2]}.`
show(`<div class=report>${state.sample?'<div class="warn row">Illustrative answers <button onclick="leaveExample()">Exit sample</button></div>':''}<aside><div class="row"><div><div class=tag>Growth report · ${new Date().toLocaleDateString('en-GB')}</div><h1>${safe(n.trim()||'Your business')}</h1><p>${goals[g]} · ${band}</p></div><b class=score>${total}<span> / 100</span></b></div></aside><section><div class=cols><div><h2>Your five pillars</h2>${scores.map((s,i)=>`<div class=row><b>${pillars[i]}</b>${s}/20</div><div class=bar><div style="width:${s*5}%"></div></div>`).join('')}</div><div><h2>${perfect?'Validate your results':'Where to start'}</h2><p>${scores[best]===scores[low]?'All five pillars are level. Your goal sets the order for tied actions.':`Your strongest area is ${pillars[best].toLowerCase()} (${scores[best]}/20). ${pillars[low]} scores ${scores[low]}/20. Review the weakest practices there before increasing volume.`}</p><b>Track weekly</b><p>${metrics[g]}. Record today’s baseline, then compare it with day 30 using the same definitions.</p></div></div>
${risks.length?`<div class=warn><b>Resolve before expanding</b>${risks.map(i=>`<p>${all[i][1]}</p>`).join('')}</div>`:''}
<h2 style="margin-top:24px">Your 30-day plan</h2><p>Assign one owner per action. Use the targets below as starting points and adjust them to your baseline.</p>
${tasks.map((i,k)=>`<article><small>${['Days 1–7','Days 8–14','Days 15–30'][k]} · ${pillars[Math.floor(i/5)]} · ${a[i]}/4</small><h3>${all[i][2]}</h3><p>${review(i)}${all[i][1]}</p><b>Suggested target</b> &nbsp; ${all[i][3]}</article>`).join('')}
<p>On day 30, repeat the diagnostic using updated evidence. A higher self-assessment score alone does not prove revenue growth.</p>
<div class=noprint>${state.sample?'':emailForm()}<details><summary>Review all 25 answers and recommendations</summary>${all.map((t,i)=>`<article><small>${i+1} · ${labels[a[i]]} · ${a[i]}/4</small><h3>${t[0]}</h3><p>${t[1]}</p><button onclick="go(${i})">Edit answer</button></article>`).join('')}</details>
<div class="row wrap"><button onclick="print()">Print / Save PDF</button><button onclick="download()">Download full report</button><button class=plain onclick="go(-1)">Edit goal</button><button class=plain onclick="clearAll()">Start over</button></div></div></section>
<aside><h2>Review your next move with TDX</h2><p>Book a 15-minute discovery call with Gautam Punj. Bring your baseline and one decision you want to make.</p><div class=noprint><a class=cta onclick="window.scaleEvent?.('scale_booking_click',state)" href="${url}?utm_source=scale&amp;utm_medium=organic&amp;utm_campaign=scale100" target=_blank rel="noopener noreferrer">Book on Calendly ↗</a><p class=note>Choose a time and confirm on Calendly. Your answers are not sent. Copy this optional brief if you want to share it.</p><textarea style="color:#041523" aria-label="Optional consultation brief" readonly>${brief}</textarea><button onclick="copyBrief(this)">Copy brief</button></div></aside>
<section class=noprint data-offer><small>For businesses in India</small><h2>Where did your last 10 enquiries go?</h2><p>For ₹2,499, TDX reviews one sales funnel, recommends three fixes in priority order and walks you through them in 20 minutes. Start with a free 15-minute call to check fit and confirm scope. Booking the call carries no payment obligation.</p><a class=cta href="${url}?utm_source=scale&amp;utm_medium=organic&amp;utm_campaign=scale100&amp;utm_content=audit2499" onclick="window.scaleEvent?.('scale_audit_click',state)" target=_blank rel="noopener noreferrer">Discuss the ₹2,499 audit ↗</a><p class=note>Have a count of enquiries, replies, calls and sales ready. Keep customer names and contact details private.</p>
<article class=actions><h3>Would your co-founder score it differently?</h3><p>Compare answers independently. The link shares none of your results.</p><button onclick="copyScaleLink(this)">Copy assessment link</button></article></section></div>`)}
async function copyScaleLink(button){
 const link='https://technocratsdigimate.com/scale?src=referral'
 try{await navigator.clipboard.writeText(link);button.textContent='Link copied';window.scaleEvent?.('scale_referral_copy',state)}
 catch{button.replaceWith(document.createTextNode(link))}
}
async function copyBrief(b){const box=document.querySelector('textarea');try{await navigator.clipboard.writeText(box.value);b.textContent='Copied'}catch{box.select();b.textContent='Select Copy on your device'}}
function download(){
const r=document.querySelector('.report').cloneNode(true);r.querySelectorAll('button,textarea,.note,form,[data-offer]').forEach(x=>x.remove());r.querySelector('details').open=true;r.querySelector('a').removeAttribute("onclick");r.querySelector('a').textContent='Book on Calendly — '+url
const blob=new Blob(['<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>TDX SCALE Growth Report</title><style>'+document.querySelector('style').textContent+'</style><main><section><b>TDX SCALE™ / Growth Diagnostic</b></section>'+r.outerHTML+'</main>'],{type:'text/html;charset=utf-8'})
const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='TDX_SCALE_Report.html';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)}
go(state.q)

function emailForm(){
 if(typeof fetch==='function'&&typeof window.location!=='undefined'){
 fetch('/api/scale').then(r=>r.json()).then(data=>{
 const el=document.getElementById('pdf-request')
 if(el&&data.ok===true)el.hidden=false
 }).catch(()=>{})
 }

 return `<form hidden id="pdf-request" onsubmit="event.preventDefault();requestReport(this)" style="padding:22px;background:#f5f5f5;border-radius:16px">
 <h2>Email my personalised PDF</h2>
 <label>Work email<input type=email required maxlength=200 autocomplete=email name=recipient></label>
 <input hidden tabindex=-1 autocomplete=off name=website>
 <label><input style="width:auto" type=checkbox required name=permission> I request one PDF by email and agree that TDX may process my answers and record my email, business name, goal, scores and delivery status in its CRM. No marketing subscription.</label>
 <button class=cta>Send my PDF</button><p role=status class=note></p></form>`
}
async function requestReport(f){
 if(state.sample||!f.reportValidity())return
 const b=f.querySelector('button'),msg=f.querySelector('[role=status]')
 b.disabled=true;msg.textContent='Preparing your report…'
 try{
 const r=await fetch('/api/scale',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:f.elements.recipient.value,permission:f.elements.permission.checked,trap:f.elements.website.value,business:state.n,goal:state.g,answers:state.a})})
 const result=await r.json()
 if(r.ok&&result.ok===true){window.scaleEvent?.("scale_pdf_success",state);msg.textContent='Your PDF request was processed. Check your inbox and spam folder. One report per email per day.';return}
 msg.textContent=r.status===429?'Request limit reached. Please use Print / Save PDF below.':'Email delivery is unavailable. Use Print / Save PDF below.'
 }catch{msg.textContent='We could not confirm delivery. You can save the report below.'}
 b.disabled=false
}
