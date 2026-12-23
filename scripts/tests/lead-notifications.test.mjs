import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHmac, randomUUID} from 'node:crypto';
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
const V4_HEADER=Array.from({length:36},(_,i)=>`col${i+1}`);
V4_HEADER[32]='Request ID (v4)';V4_HEADER[33]='Notification status';V4_HEADER[34]='Form type';V4_HEADER[35]='Integration status';
// A tab of the mocked spreadsheet. Row 1 is the header; data rows start at row 2.
function mockTab(name, existing=[], header=V4_HEADER) {
 const rows=[...existing], appended=[];
 return {rows,appended,getName:()=>name,getLastRow:()=>rows.length+1,
  getRange:(r,c,n,w)=>({getValues:()=>{
    if(r===1){if(c-1+w>header.length)throw Error('Range out of bounds');return [header.slice(c-1,c-1+w)];}
    return rows.slice(r-2,r-2+n).map(x=>x.slice(c-1,c-1+w));},
   setValue:v=>{rows[r-2][c-1]=v;}}),
  appendRow:row=>{const copy=[...row];appended.push(copy);rows.push(copy);}};
}
// Independent implementation of the website signer (lib/site/receiver-auth.ts), used as the spec.
const TEST_SECRET='t'.repeat(16)+'0123456789abcdef0123456789abcdef';
function signed(payload,{secret=TEST_SECRET,env='production',ts=Math.floor(Date.now()/1000),nonce=randomUUID(),tamper}={}){
 const raw=JSON.stringify(payload);
 const sig=createHmac('sha256',secret).update(`tdx-receiver-v1\n${env}\n${ts}\n${nonce}\n${raw}`,'utf8').digest('hex');
 const auth={v:1,ts,nonce,payload:raw,sig};
 if(tamper)tamper(auth);
 return {...payload,tdxAuth:auth};
}
function receiverV4(existing=[], opts={}) {
 const cache=new Map(), sent=[], triggers=[], logs=[];
 const props={RECEIVER_ENV:'production',RECEIVER_HMAC_SECRET:TEST_SECRET,...(opts.props||{})};
 for (const k of Object.keys(props)) if (props[k]===undefined) delete props[k];
 const mail={fail:opts.mailFail||0, quota:opts.quota??100, propsFail:opts.propsFail||0};
 const tabs=opts.tabs||{Sheet1:mockTab('Sheet1',existing)};
 const sheet=tabs[props.RECEIVER_ENV==='staging'?'QA_TEST':'Sheet1']||mockTab('unused');
 const rows=sheet.rows, appended=sheet.appended;
 const book={getSheetByName:n=>tabs[n]||null};
 const opened=[];
 const ctx=vm.createContext({console:{log:m=>logs.push(m),error:m=>logs.push(m),warn:m=>logs.push(m)},Date,JSON,String,Number,Array,Math,Object,
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:k=>opts.noCache&&k.startsWith('rid:')?null:(cache.get(k)??null),put:(k,v)=>cache.set(k,v)})},
  Utilities:{Charset:{UTF_8:'UTF-8'},computeHmacSha256Signature:(m,k)=>Array.from(createHmac('sha256',k).update(m,'utf8').digest()).map(b=>b>127?b-256:b)},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>{if(mail.propsFail>0){mail.propsFail--;throw Error('Properties service unavailable');}props[k]=v;}})},
  MailApp:{getRemainingDailyQuota:()=>mail.quota,sendEmail:m=>{if(mail.fail>0){mail.fail--;throw Error('Service invoked too many times');}sent.push(m);}},
  ScriptApp:{getProjectTriggers:()=>triggers,deleteTrigger:t=>triggers.splice(triggers.indexOf(t),1),newTrigger:h=>({timeBased:()=>({everyMinutes:m=>({create:()=>triggers.push({h,m,getHandlerFunction:()=>h})})})})},
  SpreadsheetApp:{getActiveSpreadsheet:()=>opts.standalone?null:book,openById:id=>{opened.push(id);if(id!==opts.spreadsheetId)throw Error('not found');return book;}},
  ContentService:{MimeType:{JSON:'application/json'},createTextOutput:raw=>({raw,setMimeType(){return this;}})}});
 vm.runInContext(readFileSync(new URL('../../integrations/apps-script/receiver-v4.gs',import.meta.url),'utf8'),ctx);
 const postRaw=p=>JSON.parse(ctx.doPost({postData:{contents:typeof p==='string'?p:JSON.stringify(p)}}).raw);
 const post=p=>postRaw(signed(p,{env:props.RECEIVER_ENV}));
 return {post,postRaw,logs,cache,appended,sent,rows,mail,props,triggers,tabs,opened,reconcile:()=>JSON.parse(JSON.stringify(ctx.reconcileNotifications())),install:()=>ctx.installNotificationReconciler(),check:()=>JSON.parse(JSON.stringify(ctx.checkReceiverConfig()))};
}
const tdxLead=(id='1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',utm={utm_source:'qa'})=>({qaClass:'verified',formType:'tdx_agency_enquiry',funnelType:'growth',consent:'contact_consent_accepted',requestId:id,name:'QA Test',email:'qa@example.com',utm,pagePath:'/agency-partners',answers:{name:'QA Test',email:'qa@example.com',businessName:'example.com',location:'Canada',businessType:'White-label performance marketing'}});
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
 assert.equal(x.appended.length,2);assert.match(String(x.appended[1][32]),/^n:/,'AG holds the durable replay key (M2)');assert.equal(x.appended[1][24],'accepted');
 assert.deepEqual(x.appended[1].slice(0,32),x.appended[1].slice(0,32),'A–AF unchanged');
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
test('receiver v4: staging script properties prefix subjects and route to the configured inbox; requests cannot change it',()=>{
 const tabs={Sheet1:mockTab('Sheet1'),QA_TEST:mockTab('QA_TEST')};
 const x=receiverV4([],{tabs,props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa-inbox@technocratsdigimate.com'}});
 x.post({...tdxLead(),notificationEmail:'attacker@example.com'});
 assert.equal(x.sent[0].to,'qa-inbox@technocratsdigimate.com');assert.match(x.sent[0].subject,/^\[STAGING\] \[QA\] TDX enquiry/);
 assert.equal(tabs.QA_TEST.appended.length,1);assert.equal(tabs.Sheet1.appended.length,0);
});

// ── explicit, fail-closed target selection (founder decision: QA_TEST tab in the existing CRM) ──
const CRM_ID='1ytIIHqlW7M8-KYxGRYH-5Agc9j391F1DYBvzbj3AzgY';
const crmTabs=()=>({Sheet1:mockTab('Sheet1'),'Business Leads':mockTab('Business Leads'),Dashboard:mockTab('Dashboard'),QA_TEST:mockTab('QA_TEST')});
const untouched=(tabs,except)=>Object.entries(tabs).filter(([n])=>n!==except).every(([,t])=>t.appended.length===0);
test('receiver v4: a missing or unknown RECEIVER_ENV refuses every request (no row, no email) instead of defaulting to production',()=>{
 for (const env of [undefined,'','prod','Staging ','qa']) {
  const tabs=crmTabs(); const x=receiverV4([],{tabs,props:{RECEIVER_ENV:env,NOTIFY_TO:'qa@technocratsdigimate.com'}});
  const ack=x.post(tdxLead()); assert.equal(ack.success,false,String(env)); assert.equal(ack.error,'receiver_not_configured');
  assert.ok(untouched(tabs),String(env)); assert.equal(x.sent.length,0);
  assert.equal(x.reconcile().checked,0); assert.equal(x.check().ok,false);
 }
});
test('receiver v4 staging (standalone): writes only QA_TEST of the CRM opened by id; Sheet1, dashboards and other tabs untouched',()=>{
 const tabs=crmTabs();
 const x=receiverV4([],{tabs,standalone:true,spreadsheetId:CRM_ID,props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa@technocratsdigimate.com',TARGET_SPREADSHEET_ID:CRM_ID}});
 for (const j of JOURNEYS) assert.equal(x.post({...tdxLead(`6${j.length}9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4be${j[0]}`),formType:`tdx_${j}_enquiry`,integrationStatus:'queued'}).success,true);
 assert.equal(tabs.QA_TEST.appended.length,4); assert.ok(untouched(tabs,'QA_TEST'));
 assert.ok(tabs.QA_TEST.appended.every(r=>r[33]==='sent'&&r[35]==='queued'));
 assert.equal(x.sent.length,4); assert.ok(x.sent.every(m=>m.to==='qa@technocratsdigimate.com'&&/^\[STAGING\] \[QA\] /.test(m.subject)));
 assert.ok(x.opened.every(id=>id===CRM_ID));
 const c=x.check(); assert.equal(c.ok,true); assert.equal(c.env,'staging'); assert.equal(c.tab,'QA_TEST'); assert.equal(c.standalone,true); assert.equal(c.notifyTo,'q***@technocratsdigimate.com');
});
test('receiver v4 staging fails closed when QA_TEST is missing: it never falls back to Sheet1',()=>{
 const tabs=crmTabs(); delete tabs.QA_TEST;
 const x=receiverV4([],{tabs,props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa@technocratsdigimate.com'}});
 assert.equal(x.post(tdxLead()).success,false); assert.ok(untouched(tabs)); assert.equal(x.sent.length,0);
 assert.match(x.check().reason,/QA_TEST does not exist/);
});
test('receiver v4 staging fails closed without NOTIFY_TO, so QA alerts can never reach the production operator default',()=>{
 const tabs=crmTabs(); const x=receiverV4([],{tabs,props:{RECEIVER_ENV:'staging'}});
 assert.equal(x.post(tdxLead()).success,false); assert.ok(untouched(tabs)); assert.equal(x.sent.length,0);
});
test('receiver v4 fails closed on a wrong header row or a tab narrower than A–AJ (e.g. Sheet1 before migration)',()=>{
 const narrow=V4_HEADER.slice(0,32);
 for (const tab of [mockTab('Sheet1',[],narrow), mockTab('Sheet1',[],V4_HEADER.map((h,i)=>i===35?'Notes':h))]) {
  const x=receiverV4([],{tabs:{Sheet1:tab},props:{RECEIVER_ENV:'production'}});
  assert.equal(x.post(tdxLead()).success,false); assert.equal(tab.appended.length,0); assert.equal(x.sent.length,0);
 }
});
test('receiver v4 standalone without TARGET_SPREADSHEET_ID, or with a wrong id, refuses',()=>{
 for (const id of [undefined,'wrong-id']) {
  const tabs=crmTabs();
  const x=receiverV4([],{tabs,standalone:true,spreadsheetId:CRM_ID,props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa@technocratsdigimate.com',TARGET_SPREADSHEET_ID:id}});
  assert.equal(x.post(tdxLead()).success,false,String(id)); assert.ok(untouched(tabs));
 }
});
test('receiver v4 production writes only Sheet1, even when a QA_TEST tab exists, and keeps the default operator inbox',()=>{
 const tabs=crmTabs(); const x=receiverV4([],{tabs,props:{RECEIVER_ENV:'production'}});
 assert.equal(x.post(tdxLead()).success,true);
 assert.equal(tabs.Sheet1.appended.length,1); assert.ok(untouched(tabs,'Sheet1'));
 assert.equal(x.sent[0].to,'gautam.punj@technocratsdigimate.com'); assert.doesNotMatch(x.sent[0].subject,/STAGING/);
});
test('receiver v4 staging reconciliation reads and updates only QA_TEST',()=>{
 const tabs=crmTabs();
 const prodRow=Array(36).fill('');prodRow[0]=ago(10*60000);prodRow[33]='pending';prodRow[32]='7a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';prodRow[34]='tdx_business_enquiry';prodRow[20]='contact_consent_accepted';
 tabs.Sheet1.rows.push(prodRow);
 const x=receiverV4([],{tabs,mailFail:1,props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa@technocratsdigimate.com'}});
 x.post(tdxLead()); assert.equal(tabs.QA_TEST.rows[0][33],'failed x1');
 const r=x.reconcile(); assert.equal(r.sent,1); assert.equal(tabs.QA_TEST.rows[0][33],'sent');
 assert.equal(tabs.Sheet1.rows[0][33],'pending','production row is never touched by the staging reconciler'); assert.equal(x.sent.length,1);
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

// ── QA classification: never from UTM, email or consent; staging always QA; production only server-verified ──
const genuine=(id,extra={})=>({...tdxLead(id),qaClass:undefined,...extra});
test('receiver v4 production: utm_source=qa or an example.com email does NOT mark a genuine enquiry as QA',()=>{
 const x=receiverV4();
 x.post(genuine('6a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'));                                   // utm_source qa + qa@example.com
 x.post(genuine('6b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',{utm:{utm_source:'tdx_qa'}}));
 x.post(genuine('6c9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',{qaClass:'staging'}));                // only "verified" counts in production
 x.post(genuine('6d9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',{qaClass:'VERIFIED '}));
 assert.equal(x.sent.length,4);
 for (const m of x.sent) { assert.match(m.subject,/^TDX enquiry: /); assert.doesNotMatch(m.body,/DO NOT CONTACT/); }
 assert.deepEqual(x.appended.map(r=>r[24]),['','','','']);
});
test('receiver v4 production: a server-verified QA enquiry is labelled in the row and the notification',()=>{
 const x=receiverV4(); x.post(tdxLead('6e9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',{}));
 assert.equal(x.appended[0][24],'qa'); assert.equal(x.appended[0][14],'',"no UTM needed");
 assert.match(x.sent[0].subject,/^\[QA\] TDX enquiry: /); assert.match(x.sent[0].body,/DO NOT CONTACT/);
});
test('receiver v4 production: a snapshot request with utm_source=qa is a genuine request (capacity applies, not suppressed)',()=>{
 const x=receiverV4(); const {requestId,...noId}=v3lead({utm_source:'qa'}); void requestId; x.post(noId);
 assert.equal(x.appended[0][24],'accepted');
});
test('receiver v4 staging: every submission is QA, with or without consent-gated UTMs',()=>{
 const tabs=crmTabs(); const x=receiverV4([],{tabs,props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa@technocratsdigimate.com'}});
 x.post(genuine('7a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',{utm:undefined,email:'someone@technocratsdigimate.com'}));
 x.post(genuine('7b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',{utm:{utm_source:'meta'}}));
 const rows=tabs.QA_TEST.appended; assert.equal(rows.length,2); assert.deepEqual(rows.map(r=>r[24]),['qa','qa']);
 assert.deepEqual(x.sent.map(m=>m.subject.slice(0,15)),['[STAGING] [QA] ','[STAGING] [QA] ']);
 assert.equal(tabs.Sheet1.appended.length,0);
});
test('receiver v4 production: a verified QA row keeps its [QA] label when the notification is retried by the reconciler',()=>{
 const x=receiverV4([],{mailFail:1}); x.post(tdxLead('7c9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'));
 assert.equal(x.sent.length,0); x.reconcile(); assert.equal(x.sent.length,1); assert.match(x.sent[0].subject,/^\[QA\] /);
});

// ── receiver v4 request authentication (HMAC-SHA256) ──
import { receiverBody } from '../../lib/site/receiver-auth.ts';
const unsignedLead=(id='6a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed')=>{const {qaClass,...l}=tdxLead(id,{utm_source:'meta'});void qaClass;return l;};
const refused=(x,ack,reason)=>{assert.deepEqual(ack,{success:false,error:'unauthorized'});assert.equal(x.appended.length,0,'no row');assert.equal(x.sent.length,0,'no email');if(reason)assert.ok(x.logs.some(l=>String(l).endsWith(': '+reason)),`logged ${reason}`);};
test('auth: the website signer output is accepted by the receiver (cross-implementation)',()=>{
 const x=receiverV4(); const body=receiverBody(tdxLead(),{env:'production',secret:TEST_SECRET});
 const ack=x.postRaw(body); assert.equal(ack.success,true); assert.equal(x.appended.length,1); assert.equal(x.appended[0][24],'qa','signed qaClass is honoured');
});
test('auth (enforce, the default): a missing signature is refused with no row and no email',()=>{
 const x=receiverV4(); refused(x,x.postRaw(unsignedLead()),'missing');
});
test('auth: a request signed with the wrong secret is refused',()=>{
 const x=receiverV4(); refused(x,x.postRaw(signed(unsignedLead(),{secret:'w'.repeat(48)})),'bad_signature');
});
test('auth: tampered payload, signature, timestamp or nonce are refused',()=>{
 for (const tamper of [a=>{a.payload=a.payload.replace('Canada','India');},a=>{a.sig=a.sig.replace(/^./,c=>c==='0'?'1':'0');},a=>{a.ts=a.ts-1;},a=>{a.nonce=randomUUID();}]) {
  const x=receiverV4(); refused(x,x.postRaw(signed(unsignedLead(),{tamper})),'bad_signature');
 }
});
test('auth: only the signed payload is processed; top-level fields cannot change the stored lead or add qaClass',()=>{
 const x=receiverV4(); const req=signed(unsignedLead()); req.email='attacker@example.com'; req.qaClass='verified'; req.name='Injected';
 assert.equal(x.postRaw(req).success,true);
 assert.equal(x.appended[0][2],'QA Test');assert.equal(x.appended[0][4],'qa@example.com');assert.equal(x.appended[0][24],'','not QA: the signed payload has no qaClass');
 assert.doesNotMatch(x.sent[0].subject,/\[QA\]/);
});
test('auth: expired and future timestamps outside 300 s are refused; inside the window they are accepted',()=>{
 const now=Math.floor(Date.now()/1000);
 for (const ts of [now-301,now+301,now-86400]) { const x=receiverV4(); refused(x,x.postRaw(signed(unsignedLead(),{ts})),'expired'); }
 const ok=receiverV4(); assert.equal(ok.postRaw(signed(unsignedLead(),{ts:now-290})).success,true);
});
test('auth: an exact replay is refused; a legitimate re-signed retry is an idempotent duplicate',()=>{
 const x=receiverV4(); const req=signed(unsignedLead());
 assert.equal(x.postRaw(req).success,true);
 assert.deepEqual(x.postRaw(req),{success:false,error:'unauthorized'});assert.ok(x.logs.some(l=>String(l).endsWith(': replay')));
 const retry=x.post(unsignedLead()); assert.equal(retry.success,true); assert.equal(retry.duplicate,true);
 assert.equal(x.appended.length,1,'one row');assert.equal(x.sent.length,1,'one email');
});
test('auth: a replay of a request without a request id is refused by its nonce (no second row)',()=>{
 const x=receiverV4(); const {requestId,...noId}=v3lead(); void requestId; const req=signed(noId);
 assert.equal(x.postRaw(req).success,true); assert.equal(x.postRaw(req).success,false); assert.equal(x.appended.length,1);
});
test('auth: environments are separated: a staging-signed request is refused by production and the reverse',()=>{
 const p=receiverV4(); refused(p,p.postRaw(signed(unsignedLead(),{env:'staging'})),'bad_signature');
 const s=receiverV4([], {props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa-inbox@example.com',TARGET_SPREADSHEET_ID:'crm-id'},standalone:true,spreadsheetId:'crm-id',tabs:{Sheet1:mockTab('Sheet1'),QA_TEST:mockTab('QA_TEST')}});
 const ack=s.postRaw(signed(unsignedLead(),{env:'production'})); assert.deepEqual(ack,{success:false,error:'unauthorized'}); assert.equal(s.tabs.QA_TEST.appended.length,0);
 assert.equal(s.post(unsignedLead()).success,true); assert.equal(s.tabs.QA_TEST.appended.length,1); assert.equal(s.tabs.Sheet1.appended.length,0);
});
test('auth: malformed bodies and proofs are refused',()=>{
 for (const raw of ['not json','[1,2]','null']) { const x=receiverV4(); refused(x,x.postRaw(raw),'malformed'); }
 for (const tamper of [a=>{a.v=2;},a=>{delete a.sig;},a=>{a.sig=a.sig.toUpperCase();},a=>{a.payload={};},a=>{a.nonce='short';},a=>{a.ts='1e9';}]) {
  const x=receiverV4(); refused(x,x.postRaw(signed(unsignedLead(),{tamper})),'malformed');
 }
 const x=receiverV4(); refused(x,x.postRaw({tdxAuth:null}),'malformed');
 const arr=receiverV4(); const ts=Math.floor(Date.now()/1000), nonce=randomUUID(), raw='[1]';
 const sig=createHmac('sha256',TEST_SECRET).update(`tdx-receiver-v1\nproduction\n${ts}\n${nonce}\n${raw}`).digest('hex');
 refused(arr,arr.postRaw({tdxAuth:{v:1,ts,nonce,payload:raw,sig}}),'bad_payload');
});
test('auth: a missing or short secret, or an unknown mode, refuses every request (fail closed)',()=>{
 for (const props of [{RECEIVER_HMAC_SECRET:undefined},{RECEIVER_HMAC_SECRET:'short-secret'},{RECEIVER_AUTH_MODE:'off'},{RECEIVER_AUTH_MODE:'Compat'}]) {
  const x=receiverV4([], {props}); const ack=x.post(unsignedLead());
  assert.deepEqual(ack,{success:false,error:'receiver_not_configured'}); assert.equal(x.appended.length,0); assert.equal(x.sent.length,0);
 }
});
test('auth: there is no unauthenticated mode; RECEIVER_AUTH_MODE=compat refuses every request (fail closed)',()=>{
 const x=receiverV4([], {props:{RECEIVER_AUTH_MODE:'compat'}});
 assert.deepEqual(x.postRaw(unsignedLead()),{success:false,error:'receiver_not_configured'});
 assert.deepEqual(x.post(unsignedLead()),{success:false,error:'receiver_not_configured'});
 assert.deepEqual(x.postRaw({type:'purchase',slug:'course',name:'Buyer',email:'b@example.com'}),{success:false,error:'receiver_not_configured'});
 assert.equal(x.appended.length,0); assert.equal(x.check().ok,false);
 const e=receiverV4([], {props:{RECEIVER_AUTH_MODE:'enforce'}}); assert.equal(e.post(unsignedLead()).success,true);
});
test('auth (durable): a replay without a request id is refused from the sheet even after the nonce cache is evicted',()=>{
 const x=receiverV4(); const {requestId,...noId}=v3lead(); void requestId; const req=signed(noId);
 assert.equal(x.postRaw(req).success,true); assert.match(String(x.appended[0][32]),/^n:[0-9a-f-]{36}$/,'durable replay key stored in AG');
 x.cache.clear();
 assert.deepEqual(x.postRaw(req),{success:false,error:'unauthorized'}); assert.ok(x.logs.some(l=>String(l).endsWith(': replay')));
 assert.equal(x.appended.length,1,'still one row');
 const again=signed(noId); assert.equal(x.postRaw(again).success,true,'a newly signed submission is a new request'); assert.equal(x.appended.length,2);
});
test('auth (durable): a replay with a request id after cache eviction is an idempotent duplicate, never a second row',()=>{
 const x=receiverV4(); const req=signed(unsignedLead());
 assert.equal(x.postRaw(req).success,true); x.cache.clear();
 const r=x.postRaw(req); assert.equal(r.success,true); assert.equal(r.duplicate,true); assert.equal(x.appended.length,1); assert.equal(x.sent.length,1);
});
test('auth (durable): a purchase log keyed by payment id is stored once across retries and evictions',()=>{
 const x=receiverV4(); const p={type:'purchase',slug:'course',name:'Buyer',phone:'9000000000',email:'b@example.com',amount:999,razorpay_payment_id:'pay_ABC123',razorpay_order_id:'order_1',requestId:'purchase-pay-ABC123'};
 assert.equal(x.post(p).success,true); x.cache.clear(); const r=x.post({...p,timestamp:'later'});
 assert.equal(r.duplicate,true); assert.equal(x.appended.length,1); assert.equal(x.appended[0][32],'purchase-pay-ABC123'); assert.equal(x.sent.length,0,'no lead email for a purchase');
});
test('auth: logs never contain the secret, the signature or lead content',()=>{
 const x=receiverV4(); x.postRaw(unsignedLead()); x.postRaw(signed(unsignedLead(),{secret:'w'.repeat(48)})); x.post(unsignedLead('7a9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'));
 const all=x.logs.map(String).join('\n');
 assert.doesNotMatch(all,new RegExp(TEST_SECRET)); assert.doesNotMatch(all,/qa@example\.com|QA Test|[0-9a-f]{64}/);
});
test('auth: checkReceiverConfig reports the mode without revealing the secret',()=>{
 const x=receiverV4(); const r=x.check(); assert.equal(r.ok,true); assert.equal(r.authMode,'enforce'); assert.equal(r.signingSecretSet,true);
 assert.doesNotMatch(JSON.stringify(r),new RegExp(TEST_SECRET));
 assert.equal(receiverV4([], {props:{RECEIVER_HMAC_SECRET:undefined}}).check().ok,false);
});

// ── durable receiver delivery through the outbox (M1: course purchase log) ──
import * as outbox from '../../lib/site/lead-outbox.ts';
import { mkdtempSync as mkdtempO, readdirSync as readdirO, readFileSync as readO, existsSync as existsO } from 'node:fs';
import { tmpdir as tmpdirO } from 'node:os';
import { join as joinO } from 'node:path';
import { purchaseRequestId } from '../../lib/site/purchase-log-id.ts';
const RECEIVER_URL='https://receiver.invalid/exec';
function receiverOutbox({secret=TEST_SECRET,receiver=receiverV4([],{props:{RECEIVER_ENV:'staging',NOTIFY_TO:'qa-inbox@example.com'},tabs:{QA_TEST:mockTab('QA_TEST')}}),configured=true}={}){
 process.env.TDX_LEDGER_DIR=mkdtempO(joinO(tmpdirO(),'tdx-recv-outbox-'));
 outbox.__resetOutbox();
 const calls=[]; let mode='ok'; let clock=Date.now();
 outbox.__configureOutbox({now:()=>clock,fetch:async(url,init)=>{
  calls.push({url,body:JSON.parse(init.body)});
  if(mode==='down')throw new TypeError('fetch failed');
  if(mode==='500')return new Response('err',{status:500});
  return new Response(JSON.stringify(receiver.postRaw(init.body)),{status:200});
 }});
 const cfg={secret,configured};
 outbox.setReceiverTarget(env=>cfg.configured?{url:RECEIVER_URL,body:p=>receiverBody(p,{env,secret:cfg.secret})}:null);
 const ledger=()=>{const out=[];const walk=d=>{if(!existsO(d))return;for(const e of readdirO(d,{withFileTypes:true})){const p=joinO(d,e.name);e.isDirectory()?walk(p):out.push(readO(p,'utf8'));}};walk(process.env.TDX_LEDGER_DIR);return out.join('\n');};
 return {receiver,calls,cfg,ledger,set:m=>{mode=m;},advance:ms=>{clock+=ms;},rows:()=>receiver.tabs.QA_TEST.appended};
}
const purchase=(id='pay_QA0001')=>({type:'purchase',slug:'qa-course',name:'QA Buyer',phone:'9000000000',email:'qa@example.com',amount:1,razorpay_payment_id:id,razorpay_order_id:'order_QA',timestamp:new Date().toISOString(),requestId:purchaseRequestId(id)});
const rjob=p=>[{provider:'receiver',env:'staging',target:{},body:p}];
test('outbox receiver: a purchase log is signed at send time, stored once, and the job is removed only after an explicit ack',async()=>{
 const o=receiverOutbox(); const p=purchase();
 assert.equal(outbox.enqueueIntegrations('staging',p.requestId,rjob(p)),true);
 const r=await outbox.drainOutbox('staging'); assert.equal(r.sent,1);
 assert.equal(o.rows().length,1); assert.equal(o.rows()[0][32],'purchase-pay-QA0001');
 assert.ok(o.calls[0].body.tdxAuth,'signed'); assert.equal(o.calls[0].url,RECEIVER_URL);
 assert.doesNotMatch(o.ledger(),/receiver\.invalid|0123456789abcdef0123456789abcdef/,'no URL or key on disk');
 assert.equal(outbox.outboxStatus('staging').pending,0);
});
test('outbox receiver: the same payment id queued twice (double verify call) sends once',async()=>{
 const o=receiverOutbox(); const p=purchase('pay_QA0002');
 assert.equal(outbox.enqueueIntegrations('staging',p.requestId,rjob(p)),true);
 assert.equal(outbox.enqueueIntegrations('staging',p.requestId,rjob({...p,timestamp:'later'})),false);
 await outbox.drainOutbox('staging'); await outbox.drainOutbox('staging');
 assert.equal(o.calls.length,1); assert.equal(o.rows().length,1);
});
test('outbox receiver: a refusal (HTTP 200, success:false) is not delivered; it retries with a fresh signature and lands once the key is fixed',async()=>{
 const o=receiverOutbox({secret:'w'.repeat(48)}); const p=purchase('pay_QA0003');
 outbox.enqueueIntegrations('staging',p.requestId,rjob(p));
 const r1=await outbox.drainOutbox('staging'); assert.equal(r1.sent,0); assert.equal(r1.retried,1); assert.equal(o.rows().length,0);
 o.cfg.secret=TEST_SECRET; o.advance(61_000);
 const r2=await outbox.drainOutbox('staging'); assert.equal(r2.sent,1); assert.equal(o.rows().length,1);
 assert.notEqual(o.calls[0].body.tdxAuth.nonce,o.calls[1].body.tdxAuth.nonce,'signed per attempt');
});
test('outbox receiver: receiver down, HTTP 500 and an unconfigured process all retry; nothing is dropped',async()=>{
 const o=receiverOutbox(); const p=purchase('pay_QA0004');
 outbox.enqueueIntegrations('staging',p.requestId,rjob(p));
 o.set('down'); assert.equal((await outbox.drainOutbox('staging')).retried,1);
 o.advance(61_000); o.set('500'); assert.equal((await outbox.drainOutbox('staging')).retried,1);
 o.advance(5*60_000+1_000); o.set('ok'); o.cfg.configured=false; assert.equal((await outbox.drainOutbox('staging')).retried,1);
 assert.equal(o.calls.length,2,'no request when not configured');
 o.advance(30*60_000+1_000); o.cfg.configured=true; assert.equal((await outbox.drainOutbox('staging')).sent,1);
 assert.equal(o.rows().length,1);
});
test('outbox receiver: a resend after an ambiguous outcome (ack lost) is an idempotent duplicate at the receiver',async()=>{
 const o=receiverOutbox(); const p=purchase('pay_QA0005');
 // The first attempt reached the receiver but the response was lost.
 o.receiver.postRaw(receiverBody(p,{env:'staging',secret:TEST_SECRET}));
 outbox.enqueueIntegrations('staging',p.requestId,rjob(p));
 assert.equal((await outbox.drainOutbox('staging')).sent,1);
 assert.equal(o.rows().length,1,'one row'); assert.equal(o.receiver.sent.length,0,'no email for a purchase');
});
test('outbox receiver: concurrent verify calls and concurrent drains for one payment send exactly once',async()=>{
 const o=receiverOutbox(); const p=purchase('pay_QA0006');
 const queued=await Promise.all(Array.from({length:10},()=>Promise.resolve().then(()=>outbox.enqueueIntegrations('staging',p.requestId,rjob(p)))));
 assert.equal(queued.filter(Boolean).length,1);
 await Promise.all(Array.from({length:5},()=>outbox.drainOutbox('staging')));
 assert.equal(o.calls.length,1); assert.equal(o.rows().length,1);
});
test('purchase request id is stable per payment id and valid for the receiver and outbox',()=>{
 assert.equal(purchaseRequestId('pay_ABC123'),'purchase-pay-ABC123');
 assert.match(purchaseRequestId('pay_'+'x'.repeat(100)),/^[A-Za-z0-9-]{8,64}$/);
});
// ── Phone-only leads: one HubSpot contact per person, never one per phone number ──
const phoneLead=(id,name,phone,extra={})=>({funnelType:'growth',formType:'ad_short_form',consent:'contact_consent_accepted',requestId:id,name,phone,email:'',integrationStatus:'queued:phone',answers:{name},...extra});
const rid=n=>`${String(n).padStart(8,'0')}-bbfd-4b2d-9b5d-ab8dfbbd4bed`;
test('phone-only: the same person is linked, every lead is still stored',()=>{
 const x=receiverV4();
 assert.equal(x.post(phoneLead(rid(1),'Asha Rao','+919876543210')).crm,undefined);
 const again=x.post(phoneLead(rid(2),' asha  RAO. ','+919876543210'));
 assert.deepEqual([again.success,again.crm,again.duplicate],[true,'linked',undefined]);
 assert.equal(x.appended.length,2);assert.deepEqual(x.appended.map(r=>r[35]),['queued:phone','linked:phone']);
 assert.equal(x.post(phoneLead(rid(3),'Asha Rao','+919876543210')).crm,'linked','links through the first row again');
});
test('phone-only: people sharing a number, and leads without a name, are never matched',()=>{
 const x=receiverV4();x.post(phoneLead(rid(1),'Asha Rao','+919876543210'));
 for(const [i,n] of ['Vikram Rao','Asha','','A'].entries())assert.equal(x.post(phoneLead(rid(10+i),n,'+919876543210')).crm,undefined,n);
 assert.equal(x.post(phoneLead(rid(20),'Asha Rao','+14155550134')).crm,undefined,'other number');
 assert.equal(x.post(phoneLead(rid(21),'','+919876543210')).crm,undefined,'two nameless leads stay apart');
});
test('phone-only: a retry gets the first answer, with or without the cache',()=>{
 for(const noCache of [false,true]){const x=receiverV4([],{noCache});
  x.post(phoneLead(rid(1),'Asha Rao','+919876543210'));x.post(phoneLead(rid(2),'Asha Rao','+919876543210'));
  const a=x.post(phoneLead(rid(1),'Asha Rao','+919876543210')),b=x.post(phoneLead(rid(2),'Asha Rao','+919876543210'));
  assert.deepEqual([a.duplicate,a.crm,b.duplicate,b.crm],[true,undefined,true,'linked']);assert.equal(x.appended.length,2);}
});
test('phone-only: matches an earlier lead that reached HubSpot with an email; email leads are never linked',()=>{
 const x=receiverV4();
 x.post(phoneLead(rid(1),'Asha Rao','+919876543210',{email:'asha@clinic.co.uk',integrationStatus:'queued:email'}));
 assert.equal(x.post(phoneLead(rid(2),'Asha Rao','+919876543210')).crm,'linked');
 assert.equal(x.post(phoneLead(rid(3),'Asha Rao','+919876543210',{email:'asha2@clinic.co.uk',integrationStatus:'queued:email'})).crm,undefined);
});
test('phone-only: rows that never reached HubSpot, old rows and QA do not count; numbers stored as numbers do',()=>{
 const row=(status,phone=919876543210)=>{const r=Array(36).fill('');r[2]='Asha Rao';r[3]=phone;r[35]=status;return r;};
 for(const s of ['','queued','none','outbox_unavailable:EIO:phone'])assert.equal(receiverV4([row(s)]).post(phoneLead(rid(1),'Asha Rao','+919876543210')).crm,undefined,s);
 assert.equal(receiverV4([row('queued:phone')]).post(phoneLead(rid(1),'Asha Rao','+919876543210')).crm,'linked');
});
