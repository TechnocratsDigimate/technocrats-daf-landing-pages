import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../../integrations/apps-script/lead-notifications.gs',import.meta.url),'utf8');
function setup(options={}) {
 const sent=[], state={}; let released=0;
 const ctx=vm.createContext({console:{log(){},error(){}},Date,JSON,
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){released++;}})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>state[k],setProperty:(k,v)=>state[k]=v})},
  MailApp:{getRemainingDailyQuota:()=>options.quota??100,sendEmail:msg=>{if(options.fail)throw Error('delivery');sent.push(msg);}}});
 vm.runInContext(source,ctx);
 return {send:ctx.notifyAiVisibilityLead_,sent,state,released:()=>released};
}
const snapshot={funnelType:'ai_visibility',requestId:'7293da82-6486-42f5-8612-75a4420b044f',consent:'snapshot_request_consent_v1',answers:{enquiryType:'free_snapshot',contactConsent:'snapshot_request_consent_v1',name:'QA',email:'qa@example.com',website:'https://example.com'}};
test('only consented AI enquiries notify the fixed destination',()=>{const x=setup(); assert.equal(x.send({...snapshot,notificationEmail:'attacker@example.com'}),'sent');assert.equal(x.sent[0].to,'gautam.punj@technocratsdigimate.com');assert.match(x.sent[0].subject,/Snapshot/);assert.equal(x.send({...snapshot,consent:''}),'not_applicable');assert.equal(x.send({...snapshot,funnelType:'other'}),'not_applicable');assert.equal(x.sent.length,1);});
test('strategy preferences and enquiry type are included',()=>{const x=setup();const p={...snapshot,consent:'demo_request_consent_v1',answers:{...snapshot.answers,enquiryType:'strategy_call',contactConsent:'demo_request_consent_v1',timezone:'America/New_York',preferredTime:'Tuesday 10 AM'}};assert.equal(x.send(p),'sent');assert.match(x.sent[0].subject,/Strategy/);assert.match(x.sent[0].body,/America\/New_York/);});
test('same request cannot send a second notification on the same UTC day',()=>{const x=setup();assert.equal(x.send(snapshot),'sent');assert.equal(x.send(snapshot),'duplicate');assert.equal(x.sent.length,1);assert.equal(x.released(),2);});
test('notification failures and exhausted quota do not throw',()=>{const x=setup({fail:true});assert.equal(x.send(snapshot),'failed');assert.equal(x.released(),1);assert.equal(setup({quota:0}).send(snapshot),'quota_limited');});
test('daily notification cap bounds free-quota use',()=>{const x=setup();x.state.TDX_AI_NOTIFICATION_STATE=JSON.stringify({day:new Date().toISOString().slice(0,10),sent:Array.from({length:50},(_,i)=>String(i))});assert.equal(x.send(snapshot),'quota_limited');assert.equal(x.sent.length,0);});
test('production receiver preserves its 21-column contract and acknowledges storage if notification fails',()=>{
 const rows=[];
 const ctx=vm.createContext({console:{log(){},error(){}},Date,JSON,
  SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:()=>({appendRow:row=>rows.push(row)})})},
  ContentService:{MimeType:{JSON:'application/json'},createTextOutput:raw=>({raw,setMimeType(){return this;}})}});
 vm.runInContext(readFileSync(new URL('../../integrations/apps-script/receiver-v2.gs',import.meta.url),'utf8'),ctx);
 ctx.notifyAiVisibilityLead_=()=>{throw Error('mail unavailable');};
 const result=ctx.doPost({postData:{contents:JSON.stringify({...snapshot,name:'QA',email:'qa@example.com',utm:{utm_source:'qa',utm_campaign:'test'}})}});
 assert.equal(JSON.parse(result.raw).success,true);assert.equal(rows.length,1);assert.equal(rows[0].length,21);assert.equal(rows[0][2],'QA');assert.equal(rows[0][14],'qa');assert.equal(rows[0][16],'test');assert.equal(rows[0][20],snapshot.consent);
});
function receiverV3(existing=[]) {
 const rows=[...existing], appended=[], sent=[];
 const sheet={getLastRow:()=>rows.length+1,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-2,r-2+n).map(x=>x.slice(0,w))}),appendRow:row=>{appended.push(row);rows.push(row);}};
 const ctx=vm.createContext({console:{log(){},error(){}},Date,JSON,
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:()=>sheet})},
  ContentService:{MimeType:{JSON:'application/json'},createTextOutput:raw=>({raw,setMimeType(){return this;}})}});
 vm.runInContext(readFileSync(new URL('../../integrations/apps-script/receiver-v3.gs',import.meta.url),'utf8'),ctx);
 ctx.notifyAiVisibilityLead_=b=>{sent.push(b);return 'sent';};
 const post=p=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(p)}}).raw);
 return {post,appended,sent};
}
const v3lead=(utm={utm_source:'meta'})=>({...snapshot,funnelType:'ai_visibility',name:'Lead',email:'lead@example.com',utm,answers:{...snapshot.answers,service:'Roofing',location:'Austin, TX',marketingConsent:'marketing_email_opt_in_v1'}});
test('receiver v3 keeps the A–U contract, leaves V–X empty and fills Y–AF for an accepted snapshot',()=>{
 const x=receiverV3(); const ack=x.post(v3lead());
 assert.equal(ack.success,true);assert.equal(ack.waitlist,undefined);assert.match(ack.deliveryDue,/^\d{4}-\d{2}-\d{2}$/);
 const row=x.appended[0];assert.equal(row.length,32);assert.equal(row[2],'Lead');assert.equal(row[14],'meta');assert.equal(row[20],snapshot.consent);
 assert.deepEqual([...row.slice(21,24)],['','','']);assert.equal(row[24],'accepted');assert.equal(row[26],'Roofing');assert.equal(row[27],'Austin, TX');assert.equal(row[28],'marketing_email_opt_in_v1');assert.equal(row[29],'new');
 assert.equal(x.sent[0].intakeStatus_,'accepted');
});
test('receiver v3 waitlists the 11th snapshot of the week, ignoring QA, older and non-accepted rows',()=>{
 const now=new Date(), old=new Date(now.getTime()-14*86400000);
 const pad=(d,s)=>{const r=Array(32).fill('');r[0]=d;r[24]=s;return r;};
 const existing=[...Array.from({length:9},()=>pad(now,'accepted')),pad(now,'qa'),pad(now,'waitlist'),pad(old,'accepted'),pad(now,'')];
 const x=receiverV3(existing);
 assert.equal(x.post(v3lead()).waitlist,undefined);
 const ack=x.post(v3lead());assert.equal(ack.success,true);assert.equal(ack.waitlist,true);assert.equal(ack.deliveryDue,undefined);
 assert.equal(x.appended[1][24],'waitlist');assert.equal(x.appended[1][25],'');assert.equal(x.appended[1][29],'waitlist');
 const qa=x.post(v3lead({utm_source:'qa'}));assert.equal(qa.waitlist,undefined);assert.equal(x.appended[2][24],'qa');
});
test('receiver v3 leaves non-snapshot leads without intake values',()=>{
 const x=receiverV3(); x.post({funnelType:'real_estate',name:'Other',answers:{}});
 assert.equal(x.appended[0].length,32);assert.deepEqual([...x.appended[0].slice(24,30)],['','','','','','']);
});
function receiverV4(existing=[], opts={}) {
 const rows=[...existing], appended=[], sent=[], cache=new Map(), props={...(opts.props||{})}, triggers=[];
 const mail={fail:opts.mailFail||0, quota:opts.quota??100, propsFail:opts.propsFail||0};
 const sheet={getLastRow:()=>rows.length+1,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-2,r-2+n).map(x=>x.slice(c-1,c-1+w)),setValue:v=>{rows[r-2][c-1]=v;}}),appendRow:row=>{const copy=[...row];appended.push(copy);rows.push(copy);}};
 const ctx=vm.createContext({console:{log(){},error(){}},Date,JSON,String,Number,Array,
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:k=>opts.noCache?null:(cache.get(k)??null),put:(k,v)=>cache.set(k,v)})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>{if(mail.propsFail>0){mail.propsFail--;throw Error('Properties service unavailable');}props[k]=v;}})},
  MailApp:{getRemainingDailyQuota:()=>mail.quota,sendEmail:m=>{if(mail.fail>0){mail.fail--;throw Error('Service invoked too many times');}sent.push(m);}},
  ScriptApp:{getProjectTriggers:()=>triggers,deleteTrigger:t=>triggers.splice(triggers.indexOf(t),1),newTrigger:h=>({timeBased:()=>({everyMinutes:m=>({create:()=>triggers.push({h,m,getHandlerFunction:()=>h})})})})},
  SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:()=>sheet})},
  ContentService:{MimeType:{JSON:'application/json'},createTextOutput:raw=>({raw,setMimeType(){return this;}})}});
 vm.runInContext(readFileSync(new URL('../../integrations/apps-script/receiver-v4.gs',import.meta.url),'utf8'),ctx);
 const post=p=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(p)}}).raw);
 return {post,appended,sent,rows,mail,props,triggers,reconcile:()=>JSON.parse(JSON.stringify(ctx.reconcileNotifications())),install:()=>ctx.installNotificationReconciler()};
}
const tdxLead=(id='1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',utm={utm_source:'qa'})=>({formType:'tdx_agency_enquiry',funnelType:'growth',consent:'contact_consent_accepted',requestId:id,name:'QA Test',email:'qa@example.com',utm,pagePath:'/agency-partners',answers:{name:'QA Test',email:'qa@example.com',businessName:'example.com',location:'Canada',businessType:'White-label performance marketing'}});
test('receiver v4 stores a request id once: retries are acknowledged as duplicates with no second row or email',()=>{
 const x=receiverV4(); const first=x.post(tdxLead()); const again=x.post(tdxLead());
 assert.equal(first.success,true);assert.equal(first.duplicate,undefined);assert.equal(again.success,true);assert.equal(again.duplicate,true);
 assert.equal(x.appended.length,1);assert.equal(x.appended[0].length,36);assert.equal(x.appended[0][32],'1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed');
 assert.equal(x.sent.length,1);
});
test('receiver v4 de-duplicates from the sheet when the cache has been evicted',()=>{
 const old=Array(33).fill('');old[0]=new Date();old[32]='1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';
 const x=receiverV4([old],{noCache:true});
 assert.equal(x.post(tdxLead()).duplicate,true);assert.equal(x.appended.length,0);
 assert.equal(x.post(tdxLead('2c9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed')).duplicate,undefined);assert.equal(x.appended.length,1);
});
test('receiver v4 notifies TDX journeys to the fixed inbox, labels QA, and skips unconsented requests',()=>{
 const x=receiverV4(); x.post({...tdxLead(),notificationEmail:'attacker@example.com'});
 assert.equal(x.sent[0].to,'gautam.punj@technocratsdigimate.com');assert.match(x.sent[0].subject,/^\[QA\] TDX enquiry: Agency/);assert.match(x.sent[0].body,/DO NOT CONTACT/);
 x.post({...tdxLead('3c9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'),consent:''});assert.equal(x.sent.length,1);assert.equal(x.appended.length,2,'unconsented row is still stored as before');
 for (const j of ['business','ai','strategic']) x.post({...tdxLead(`4${j.length}9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4be${j[0]}`),formType:`tdx_${j}_enquiry`});
 assert.equal(x.sent.length,4);
});
test('receiver v4 keeps the v3 A–AF contract for requests without an id',()=>{
 const x=receiverV4(); const ack=x.post(v3lead()); assert.equal(ack.success,true);
 const {requestId,...noId}=v3lead(); void requestId; x.post(noId);
 assert.equal(x.appended.length,2);assert.equal(x.appended[1][32],'');assert.equal(x.appended[1][24],'accepted');
});

// ── receiver v4 notification outbox ──
const ago=(ms)=>new Date(Date.now()-ms);
const JOURNEYS=['business','agency','ai','strategic'];
const journeyLead=(j,i)=>({...tdxLead(`5${i}9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed`),formType:`tdx_${j}_enquiry`});
test('receiver v4: every enquiry journey stores one row and sends one operator notification, recorded in AH',()=>{
 const x=receiverV4();
 JOURNEYS.forEach((j,i)=>x.post(journeyLead(j,i)));
 JOURNEYS.forEach((j,i)=>x.post(journeyLead(j,i))); // client retries of every journey
 assert.equal(x.rows.length,4,'one row per journey');assert.equal(x.sent.length,4,'one email per journey');
 assert.deepEqual(x.rows.map(r=>r[33]),['sent','sent','sent','sent']);
 assert.deepEqual(x.rows.map(r=>r[34]),JOURNEYS.map(j=>`tdx_${j}_enquiry`));
 assert.deepEqual(x.sent.map(m=>m.subject),['[QA] TDX enquiry: Business growth','[QA] TDX enquiry: Agency / white-label','[QA] TDX enquiry: AI & automation','[QA] TDX enquiry: Strategic partnership']);
});
test('receiver v4: a failed notification keeps the stored row, is reconciled later and never emails twice',()=>{
 const x=receiverV4([],{mailFail:1});
 const ack=x.post(tdxLead());
 assert.equal(ack.success,true,'lead acknowledged although mail failed');assert.equal(x.rows.length,1);assert.equal(x.rows[0][33],'failed x1');assert.equal(x.sent.length,0);
 let r=x.reconcile();assert.equal(r.sent,1);assert.equal(x.rows[0][33],'sent');assert.equal(x.sent.length,1);
 r=x.reconcile();assert.equal(r.checked,0,'sent rows are not retried');assert.equal(x.sent.length,1);
});
test('receiver v4: a row left pending by an interrupted request is picked up; a fresh pending row is left alone',()=>{
 const row=(id,at,status)=>{const r=Array(35).fill('');r[0]=at;r[13]=JSON.stringify({name:'QA',email:'qa@example.com'});r[14]='qa';r[20]='contact_consent_accepted';r[32]=id;r[33]=status;r[34]='tdx_business_enquiry';return r;};
 const x=receiverV4([row('6a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',ago(10*60000),'pending'),row('6b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',ago(10000),'pending')]);
 const r=x.reconcile();assert.equal(r.sent,1);assert.equal(x.rows[0][33],'sent');assert.equal(x.rows[1][33],'pending');
 assert.match(x.sent[0].body,/Reference: 6a9d6bcd/);
});
test('receiver v4: an id already notified is marked sent by the reconciler without a second email',()=>{
 const x=receiverV4(); x.post(tdxLead()); x.rows[0][33]='failed x1'; // status write lost after a successful send
 x.reconcile(); assert.equal(x.sent.length,1); assert.equal(x.rows[0][33],'sent');
});
test('receiver v4: repeated failures end as "dead xN" for manual follow-up; quota limits are retried without counting',()=>{
 const x=receiverV4([],{mailFail:99}); x.post(tdxLead());
 for(let i=0;i<6;i++) x.reconcile();
 assert.equal(x.rows[0][33],'dead x5');assert.equal(x.sent.length,0);
 const q=receiverV4([],{quota:0}); q.post(tdxLead('7a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'));
 assert.equal(q.rows[0][33],'quota_limited'); q.reconcile(); q.reconcile(); assert.equal(q.rows[0][33],'quota_limited');
 q.mail.quota=100; q.reconcile(); assert.equal(q.rows[0][33],'sent'); assert.equal(q.sent.length,1);
});
test('receiver v4: staging script properties prefix subjects and route to the configured inbox; requests cannot',()=>{
 const x=receiverV4([],{props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa-inbox@technocratsdigimate.com'}});
 x.post({...tdxLead(),notificationEmail:'attacker@example.com'});
 assert.equal(x.sent[0].to,'qa-inbox@technocratsdigimate.com');assert.match(x.sent[0].subject,/^\[STAGING\] \[QA\] TDX enquiry/);
});
test('receiver v4: the reconciler trigger installs once',()=>{
 const x=receiverV4(); x.install(); x.install();
 assert.equal(x.triggers.length,1); assert.equal(x.triggers[0].h,'reconcileNotifications'); assert.equal(x.triggers[0].m,15);
});

test('receiver v4: an email sent but not recorded (property write fails) is marked sent and never resent',()=>{
 const x=receiverV4([],{propsFail:1}); x.post(tdxLead());
 assert.equal(x.sent.length,1); assert.equal(x.rows[0][33],'sent','marked sent although the id was not recorded');
 x.reconcile(); x.reconcile(); assert.equal(x.sent.length,1,'no second email');
});
test('receiver v4: residual window — execution killed between send and any record gives exactly one extra email',()=>{
 // State after a hard termination right after MailApp.sendEmail returned: one email out, no id, row still pending.
 const row=Array(36).fill('');row[0]=ago(10*60000);row[13]=JSON.stringify({name:'QA',email:'qa@example.com'});row[14]='qa';row[20]='contact_consent_accepted';row[32]='8a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';row[33]='pending';row[34]='tdx_business_enquiry';
 const x=receiverV4([row]); x.sent.push({subject:'(email sent by the killed execution)'});
 x.reconcile(); x.reconcile();
 assert.equal(x.sent.length,2,'exactly one duplicate notification, documented in the README');
 assert.equal(x.rows[0][33],'sent');
});
test('receiver v4: the website integration status is stored in AJ, sanitised',()=>{
 const x=receiverV4();
 x.post({...tdxLead(),integrationStatus:'outbox_unavailable:EROFS'});
 x.post({...tdxLead('9a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'),integrationStatus:'=HYPERLINK("http://x")'});
 assert.equal(x.rows[0][35],'outbox_unavailable:EROFS'); assert.equal(x.rows[1][35],'HYPERLINKhttp:x','no formula can be injected');
});
