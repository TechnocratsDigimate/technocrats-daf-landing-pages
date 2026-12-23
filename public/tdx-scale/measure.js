// Optional analytics only. No form fields, scores, arbitrary URL parameters or advertising tags.
(()=>{
 const by=id=>document.getElementById(id)
 const banner=by('scaleConsent')
 const query=new URLSearchParams(location.search)
 const channel=query.get('src')||query.get('utm_source')
 const campaign=query.get('utm_campaign')==='tdx_global_organic'?'tdx_global_organic':'scale100'
 const legacySources=['home','resources','footer','linkedin','instagram','youtube','partner','whatsapp','referral','blog']
 const globalMedia={facebook:'organic_social',instagram:'organic_social',youtube:'organic_video',x:'organic_social',reddit:'community',quora:'community',substack:'newsletter',partner:'referral',email:'email',whatsapp:'messaging',directory:'referral',linkedin:'organic_social'}
 const source=campaign==='tdx_global_organic'?(Object.hasOwn(globalMedia,channel)?channel:'direct'):(legacySources.includes(channel)?channel:'direct')
 const medium=campaign==='tdx_global_organic'?(Object.hasOwn(globalMedia,source)?globalMedia[source]:'organic'):'organic'
 const live=['technocratsdigimate.com','www.technocratsdigimate.com'].includes(location.hostname)
 const excluded=query.has('qa')||query.get('src')==='internal'
 const key='scale100analytics'
 const choice=()=>document.cookie.split('; ').find(c=>c.startsWith(key+'='))?.split('=')[1]
 const denied=()=>document.cookie.split('; ').includes('td_tracking_consent=rejected')
 const allowed=()=>live&&!excluded&&choice()==='yes'&&!denied()
 let loaded=false
 const seen=new Set()
 const id='G-BJE9N4D6Q2'
 const page='https://technocratsdigimate.com/scale'
 function tag(){window.dataLayer.push(arguments)}
 function start(){
  if(!allowed()||loaded)return
  loaded=true
  window.dataLayer=window.dataLayer||[]
  tag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'})
  tag('js',new Date())
  tag('config',id,{page_location:page,page_referrer:'',send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,campaign_source:source,campaign_medium:medium,campaign_name:campaign})
  const script=document.createElement('script')
  script.async=true
  script.src='https://www.googletagmanager.com/gtag/js?id='+id
  document.head.appendChild(script)
  window.scaleEvent('scale_visit')
 }
 window.scaleEvent=(event,assessment)=>{
  try{
   if(!loaded||!allowed()||assessment?.sample||/^TDX INTERNAL QA/i.test(assessment?.n||''))return
   if(!['scale_visit','scale_start','scale_complete','scale_pdf_success','scale_booking_click','scale_audit_click','scale_referral_copy'].includes(event))return
   if(event==='scale_complete'&&(assessment?.a?.length!==25||!assessment.a.every(v=>Number.isInteger(v)&&v>=0&&v<=4)))return
   const k=campaign+':'+event
   if(seen.has(k)||sessionStorage.getItem(k))return
   seen.add(k)
   sessionStorage.setItem(k,'1')
   tag('event',event,{send_to:id,page_location:page,page_referrer:'',scale_source:source,campaign_name:campaign})
  }catch{/* Keep the assessment usable with blocked storage. */}
 }
 function choose(value){
  document.cookie=key+'='+value+'; Max-Age=2592000; Path=/; SameSite=Lax; Secure'
  banner.hidden=true
  if(value==='yes')start()
  else if(loaded){tag('consent','update',{analytics_storage:'denied'});location.reload()}
 }
 by('scaleYes').onclick=()=>choose('yes')
 by('scaleNo').onclick=()=>choose('no')
 by('scaleSettings').onclick=()=>{banner.hidden=false;banner.scrollIntoView();by('scaleNo').focus()}
 banner.hidden=!!choice()||excluded||denied()||!live
 if(denied())by('scaleSettings').onclick=()=>{location.href='/privacy-policy'}
 start()
})()
