import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const code=readFileSync('public/tdx-scale/measure.js','utf8')
function env(cookie='',search='?src=linkedin'){
 const elements={},store=new Map(),window={}
 const ctx={window,URLSearchParams,location:{hostname:'technocratsdigimate.com',search},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},document:{cookie,getElementById:id=>elements[id]??={},head:{appendChild(){}},createElement:()=>({})}}
 vm.runInNewContext(code,ctx)
 return {window,elements}
}
const s=env()
assert.equal(s.window.dataLayer,undefined)
s.elements.scaleYes.onclick()
const state={n:'Private test business',a:Array(25).fill(3)}
const track=s.window.scaleEvent
track('scale_complete',{...state,sample:true})
track('scale_complete',{...state,n:'TDX INTERNAL QA 21'})
track('scale_complete',{a:[1]})
track('scale_start',state)
track('scale_complete',state)
track('scale_complete',state)
const events=s.window.dataLayer.filter(e=>e[0]==='event')
assert.deepEqual(Array.from(events,e=>e[1]),['scale_visit','scale_start','scale_complete'])
assert.equal(events[1][2].scale_source,'linkedin')
assert(!JSON.stringify(events).includes(state.n))
assert.equal(env('scale100analytics=yes; td_tracking_consent=rejected').window.dataLayer,undefined)
assert.equal(env('scale100analytics=yes','?qa=1').window.dataLayer,undefined)
assert.equal(env('scale100analytics=yes','?src=email@example.org').window.dataLayer.at(-1)[2].scale_source,'direct')
for(const [source,medium] of Object.entries({facebook:'organic_social',instagram:'organic_social',youtube:'organic_video',x:'organic_social',reddit:'community',quora:'community',substack:'newsletter',partner:'referral',email:'email',whatsapp:'messaging',directory:'referral',linkedin:'organic_social'})){
 const e=env('scale100analytics=yes','?src='+source+'&utm_source='+source+'&utm_medium=unsafe&utm_campaign=tdx_global_organic')
 const config=e.window.dataLayer.find(v=>v[0]==='config')[2]
 assert.equal(config.campaign_name,'tdx_global_organic')
 assert.equal(config.campaign_source,source)
 assert.equal(config.campaign_medium,medium)
 assert.equal(e.window.dataLayer.at(-1)[2].scale_source,source)
 assert.equal(e.window.dataLayer.at(-1)[2].campaign_name,'tdx_global_organic')
}
const invalid=env('scale100analytics=yes','?src=private@example.com&utm_campaign=tdx_global_organic').window.dataLayer
assert.equal(invalid.at(-1)[2].scale_source,'direct')
assert(!JSON.stringify(invalid).includes('private@example.com'))
assert.equal(env('scale100analytics=yes','?src=linkedin&utm_campaign=private@example.com').window.dataLayer.at(-1)[2].campaign_name,'scale100')
assert.equal(env('scale100analytics=yes','?src=facebook&utm_campaign=tdx_global_organic&qa=1').window.dataLayer,undefined)
console.log('Consent, QA, sample, partial, deduplication, legacy and global campaign source allowlists passed')
