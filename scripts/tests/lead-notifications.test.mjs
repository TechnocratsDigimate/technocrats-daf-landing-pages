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
