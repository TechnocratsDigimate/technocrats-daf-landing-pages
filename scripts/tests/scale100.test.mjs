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
console.log('Consent, QA, sample, partial, deduplication and source allowlist passed')
