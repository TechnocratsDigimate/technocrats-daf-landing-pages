// This standalone route does not inherit the site's tag loader.
// Load each destination directly once, only after an affirmative choice.
(()=>{
 const key='td_tracking_consent', analytics='G-BJE9N4D6Q2', pixel='357870675925394';
 const el=id=>document.getElementById(id);
 const live=['technocratsdigimate.com','www.technocratsdigimate.com'].includes(location.hostname);
 const tracked=new Set();
 let started=false;
 let choice=document.cookie.split('; ').find(c=>c.startsWith(key+'='))?.split('=')[1];
 const allowed=()=>choice==='accepted';
 window.tdxConsent=allowed;
 const tag=function(){window.dataLayer.push(arguments)};
 const permissions=value=>({ad_storage:value,analytics_storage:value,ad_user_data:value,ad_personalization:'denied'});
 function load(src){
  const script=document.createElement('script');
  script.async=true;script.src=src;document.head.appendChild(script);
 }
 function start(){
  if(started||!live||!allowed())return;
  started=true;
  window.dataLayer=window.dataLayer||[];
  window.gtag=tag;
  tag('consent','default',permissions('denied'));
  tag('consent','update',permissions('granted'));
  tag('js',new Date());
  tag('config',analytics,{allow_google_signals:false,allow_ad_personalization_signals:false});
  load('https://www.googletagmanager.com/gtag/js?id='+analytics);
  const fb=function(...args){if(fb.callMethod)fb.callMethod(...args);else fb.queue.push(args)};
  fb.queue=[];fb.push=fb;fb.loaded=true;fb.version='2.0';
  window.fbq=window._fbq=fb;
  fb('set','autoConfig',false,pixel);
  fb('init',pixel);
  fb('track','PageView');
  load('https://connect.facebook.net/en_US/fbevents.js');
 }
 function choose(next){
  choice=next;
  try{localStorage.setItem(key,choice)}catch{}
  document.cookie=key+'='+choice+'; Max-Age=31536000; Path=/; SameSite=Lax; Secure';
  el('cookies').hidden=true;
  if(!allowed()&&started){
   tag('consent','update',permissions('denied'));
   window.fbq('consent','revoke');
   location.reload();
  }else start();
 }
 el('allow').onclick=()=>choose('accepted');
 el('deny').onclick=()=>choose('rejected');
 el('settings').onclick=()=>{el('cookies').hidden=false;el('deny').focus()};
 window.addEventListener('storage',e=>{if(e.key===key&&started&&e.newValue!=='accepted')choose('rejected')});
 el('cookies').hidden=allowed()||choice==='rejected';
 window.tdxMeasure=(name,id)=>{
  if(!started||!allowed()||(id&&tracked.has(id)))return;
  if(id)tracked.add(id);
  try{
   tag('event',name,{send_to:analytics,form_name:'qualified_inquiry_calculator'});
   if(name==='calculator_start'||name==='calculator_complete')window.fbq('trackCustom',name);
   if(name==='generate_lead'&&id){
    // Ads imports the scoped GA4 key event. A second direct tag would double count.
    window.fbq('track','Lead',{content_name:'Qualified Inquiry Calculator'},{eventID:id});
   }
  }catch{/* Ad blockers must not interfere with access. */}
 };
 start();
})();
