import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {prepare} from '../../lib/scale/report.mjs'
const input={answers:Array(25).fill(4),email:'Sample@example.org',permission:true,trap:'',business:'=test',goal:1}
const mock={rows:[["Request ID","Received UTC","Email","Business","Priority","Score /100","Strategy","Acquisition","Automation","Leverage","Expansion","Consent","Send","PDF status","Updated UTC","Source"]],quota:10,sent:0,fail:false}
const tab={getLastRow:()=>mock.rows.length,getRange:(r,c,h,w)=>({getValues:()=>mock.rows.slice(r-1,r+h-1).map(row=>row.slice(c-1,c+w-1)),setValues:([v])=>{mock.rows[r-1]??=[];mock.rows[r-1].splice(c-1,v.length,...v)}})}
const env={receiverEnv_:()=>'production',targetSheet_:()=>({getParent:()=>({getSheetByName:()=>tab})}),SpreadsheetApp:{flush(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},ContentService:{createTextOutput:v=>({setMimeType:()=>JSON.parse(v)}),MimeType:{}},MailApp:{getRemainingDailyQuota:()=>mock.quota,sendEmail:msg=>{assert.equal(msg.attachments[0].slice(0,5).toString(),'%PDF-');if(mock.fail)throw Error();mock.sent++}},Utilities:{base64Decode:b=>Buffer.from(b,'base64'),newBlob:b=>b}}
vm.runInNewContext(readFileSync('integrations/apps-script/scale.gs','utf8'),env)
for(let goal=0;goal<4;goal++)for(let total=0;total<=100;total++){
 const r=prepare({...input,goal,answers:input.answers.map((_,i)=>Math.min(4,Math.max(0,total-4*i)))})
 assert.equal(r.total,total);assert.equal(r.scores.reduce((s,x)=>s+x),total);assert.ok(r.pdf.startsWith('JVBERi0'))
}
const p=prepare(input)
assert.equal(env.processScale_(p).scale,'sent')
assert.equal(env.processScale_(p).scale,'sent')
assert.equal(mock.sent,1);assert.equal(mock.rows.length,2);assert.equal(mock.rows[1][3],"'=test");assert.equal(mock.rows[1][12],'NO')
mock.fail=true
const f=prepare({...input,email:'failure@example.org'})
assert.equal(env.processScale_(f).scale,'review')
assert.equal(env.processScale_(f).scale,'review')
assert.equal(mock.rows[2][13],'CHECK DELIVERY')
mock.quota=0
assert.equal(env.processScale_(prepare({...input,email:'quota@example.org'})).scale,'limited')
assert.equal(mock.rows[3][13],'QUOTA HOLD')
for(const x of [{permission:false},{answers:[]},{answers:Array(25).fill(5)},{goal:4},{email:'a@example.org,b@example.org'},{trap:'bot'}])assert.throws(()=>prepare({...input,...x}))
console.log('404 scores and PDF payloads, CRM deduplication, delivery exceptions, consent and input checks passed')
