import {prepare} from '@/lib/scale/report.mjs'
import {resolveDeployment,destinations} from '@/lib/site/deploy-env'
import {receiverBody} from '@/lib/site/receiver-auth'
import {attributionSummary,readAttribution} from '@/lib/site/attribution'
import type {NextRequest} from 'next/server'

const attempts=new Map<string, number>()
const reply=(status:number)=>Response.json({ok:status===200},{status,headers:{'Cache-Control':'no-store'}})
export async function POST(req:NextRequest){
 const site=resolveDeployment(req.headers)
 if(!site.ok||site.env!=='production'||!['https://technocratsdigimate.com','https://www.technocratsdigimate.com'].includes(req.headers.get('origin') || ''))return reply(403)
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||Number(req.headers.get('content-length'))>2500)return reply(400)
 const dest=destinations(site.env)
 if(!dest.receiverSecret||!dest.webhookUrl)return reply(503)
 let payload
 try{
  const raw=await req.text()
  if(raw.length>2500)return reply(400)
  payload=prepare(JSON.parse(raw))
 }catch{return reply(400)}
 const now=Date.now()
 for(const [id,end] of attempts)if(end<now)attempts.delete(id)
 if(attempts.size>=30||attempts.has(payload.requestId))return reply(429)
 attempts.set(payload.requestId,now+60000)
 try{
  const url=new URL(dest.webhookUrl)
  if(url.protocol!=='https:'||url.hostname!=='script.google.com')return reply(503)
  url.searchParams.set('scale','ready')
  const ready=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!ready.ok||(await ready.json()).scale!=='scale_pdf_v1')return reply(503)
  const result=await fetch(dest.webhookUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:receiverBody({...payload,source:attributionSummary(readAttribution(req.cookies))},{secret:dest.receiverSecret,env:site.env}),signal:AbortSignal.timeout(25000)})
  if(!result.ok)return reply(503)
  const res=await result.json()
  return reply(res.scale==='sent'&&res.id===payload.requestId?200:res.scale==='limited'?429:503)
 }catch{return reply(503)}
}

// Report only broad service states. Never expose destination URLs, response bodies or credentials.
export async function GET(req:Request){
 const hold=(reason:string)=>Response.json({ok:false,reason},{status:503,headers:{'Cache-Control':'no-store'}})
 const site=resolveDeployment(req.headers)
 if(!site.ok||site.env!=='production')return hold('deployment')
 const dest=destinations(site.env)
 if(!dest.receiverSecret||!dest.webhookUrl)return hold('configuration')
 try{
  const url=new URL(dest.webhookUrl)
  if(url.protocol!=='https:'||url.hostname!=='script.google.com')return hold('destination')
  url.searchParams.set('scale','ready')
  const ready=await fetch(url,{next:{revalidate:30},signal:AbortSignal.timeout(15000)})
  if(!ready.ok)return hold(ready.status===401||ready.status===403?'access':'upstream')
  const type=ready.headers.get('content-type')||''
  if(!type.includes('application/json')){
   const output=(await ready.text()).slice(0,10000)
   if(/script function not found|function not found|doGet/i.test(output))return hold('version')
   return hold('unexpected-response')
  }
  const info=await ready.json()
  if(info?.scale==='unavailable')return hold('receiver-setup')
  return info?.scale==='scale_pdf_v1'?reply(200):hold('version')
 }catch{return hold('connection')}
}
