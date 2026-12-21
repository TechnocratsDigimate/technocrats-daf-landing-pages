import {createHash} from 'node:crypto'
const pillars=['Strategy','Customer acquisition','Automation','Leverage','Expansion']
const items=[
[
['We can name the buyer, their urgent problem and who approves the purchase.','Interview five recent buyers. Write down their exact problem and who approved the purchase.','Buyers describing the same problem / buyers interviewed','3 of 5'],
['We verify demand through buyer conversations or paid tests.','Offer a fixed-scope trial to five qualified buyers and record objections.','Paid trials / qualified offers','1 paid trial in 5 offers'],
['Our offer defines scope, exclusions, delivery time and acceptance criteria.','Rewrite one offer on a single page. Ask a buyer to explain what they will receive.','Proposals with all four terms / proposals reviewed','5 of 5'],
['We calculate delivery costs, including founder time, before quoting.','Cost the last three jobs at realistic labour rates. Divide direct cost by 0.5 to test a 50% margin price.','(Earned fees − delivery costs) / earned fees','50% gross margin'],
['We choose one measurable business outcome and review it weekly.','Set a baseline for net cash collected and assign a weekly review owner.','Weekly reviews completed / planned','4 of 4']
],[
['We can trace each paying customer back to the channel that brought them in.','Add a source field to intake and reconcile the last ten sales against receipts.','Sales with a known source / sales checked','9 of 10'],
['We qualify buyers for fit, urgency, budget and decision authority.','Use the same four questions on the next five discovery calls. Record the reason for each rejection.','Calls with all four answers / calls held','5 of 5'],
['Every qualified enquiry has an owner and a dated next action.','Review open enquiries and assign a person and follow-up date to each eligible opportunity.','Unassigned or overdue qualified enquiries','0 at daily review'],
['We measure which proposals become paid work and why others fail.','Review the last ten decided proposals. Separate paid wins, losses and unresolved decisions. Test one change to scope.','Paid wins / decided proposals','Improve on baseline over 10 decisions'],
['We compare acquisition costs with profit from new customers.','Add selling time and channel costs. Divide by new paying customers and compare with first-order gross profit.','Acquisition cost / first-order gross profit per buyer','Below 100%']
],[
['We measure the time spent on repetitive work before automating it.','Time ten handoffs. Separate waiting from active work and rank by monthly hours.','Monthly hours per task','Baseline for 3 tasks'],
['Our intake process prevents duplicate records and respects contact permissions.','Test duplicate, missing permission and opt-out cases on dummy records. Route unknowns to manual review.','Duplicate actions or unauthorised contacts','0 in 10 tests'],
['We have tested repeatable handoffs between sales and delivery.','Define required intake fields and run ten sample handoffs through the process.','Correctly routed handoffs / tested handoffs','10 of 10'],
['Failed workflows alert a named person who can recover the work manually.','Simulate a failed connector in a test copy and have the owner recover the task once.','Recovered tasks without duplicates / simulated failures','3 of 3'],
['We verify that automation saves time after maintenance and error correction.','Compare ten manual and assisted runs. Subtract upkeep from monthly time saved before expanding.','1 − assisted time / manual time','50% time saved with quality maintained']
],[
['Our core delivery process has a checklist someone else can follow.','Document one job from intake to acceptance and have another operator reproduce it.','Independent successful runs','1 complete run'],
['We reuse templates without losing client-specific detail.','Turn one recurring deliverable into a template with required evidence and a client-specific recommendation.','Preparation minutes per comparable job','20% below baseline'],
['Work can progress without the founder approving every routine decision.','Delegate one low-risk recurring decision with written limits and escalation rules.','Routine jobs completed without founder intervention','4 of 5'],
['We check first-pass acceptance and correct recurring quality issues.','Review five deliveries. Add a check for the most common revision request.','Accepted without revisions / reviewed deliveries','4 of 5'],
['We track delivery deadlines and available hours by role.','Map the next 30 days of commitments against available hours for each role. Reserve a buffer.','Committed hours / available hours by role','At most 80% per role']
],[
['We know which customers renew or buy again and why.','Group buyers by first purchase date. Review repeat purchases within one normal buying cycle.','Repeat buyers / eligible buyers','Establish a baseline for one mature cohort'],
['We identify repeat needs before proposing an additional service.','Ask five customers which problem keeps recurring after delivery. Record frequency and impact.','Customers sharing a repeat need','3 of 5'],
['We check payment collection and realised margins before expanding.','Reconcile invoices, refunds, receipts and labour on the latest completed work.','Overdue balance and gross margin','Zero overdue and at least 50% margin'],
['We estimate the impact of losing our largest customer or channel.','Remove the largest account from a monthly forecast. Identify costs you could cover and a backup channel.','Largest account fees / total fees','Document exposure and one fallback'],
['We test one expansion opportunity at a time with a clear stopping rule.','Design a 30-day test for one extra account. Stop if deadlines slip or the margin floor breaks.','On-time deliveries / items due during pilot','100% without margin erosion']
]]
const goals=['Win more customers','Improve margins','Reduce manual work','Grow recurring revenue']
const metrics=['Paid wins ÷ decided proposals','Gross profit ÷ earned fees','Hours of manual work per week','Active monthly recurring fees']
const priorities=[[1,0,2,3,4],[0,3,1,2,4],[2,3,0,1,4],[4,3,0,1,2]]
const labels=['Absent','Ad hoc','Defined','Consistent','Measured']
const details=['No evidence yet','Occasional, informal','Documented, uneven use','Used routinely','Tracked and improved']
function score(a,g){
 if(a.length!==25||Array.from(a).some(x=>!Number.isInteger(x)||x<0||x>4))throw Error('Complete all 25 responses')
 const sum=b=>b.reduce((s,x)=>s+x,0),total=sum(a),scores=pillars.map((_,i)=>sum(a.slice(i*5,i*5+5)))
 const focus=priorities[g].slice().sort((i,j)=>scores[i]-scores[j])
 const risks=[11,13,19,22].filter(i=>a[i]<2)
 const sorted=a.map((_,i)=>i).sort((i,j)=>a[i]-a[j]||focus.indexOf(Math.floor(i/5))-focus.indexOf(Math.floor(j/5)))
 const tasks=[...new Set([...risks,...sorted])].slice(0,3)
 return {total,scores,focus,risks,tasks,band:total<40?'Foundations':total<60?'Developing':total<80?'Repeatable':total<90?'Established':'Advanced'}
}

export function prepare(input,now=new Date()){
 const {email:address,permission,trap,business,goal,answers}=input
 if(typeof address!=='string'||permission!==true||trap!==''||typeof business!=='string'||business.length>70||!Number.isInteger(goal)||goal<0||goal>=goals.length||!Array.isArray(answers))throw Error('invalid')
 const email=address.trim().toLowerCase()
 if(email.length>200||!(/^[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63}$/).test(email)||email.includes('..'))throw Error('email')
 const result=score(answers,goal)
 const day=now.toISOString().slice(0,10)
 return {funnelType:'scale_pdf_v1',requestId:'scale-'+createHash('sha256').update(day+'|'+email).digest('hex'),email,business:business.trim(),goal:goals[goal],total:result.total,scores:result.scores,permission:'one_pdf_only',pdf:render(result,goal,day)}
}

// Only fixed assessment copy and calculated values are embedded in the attachment.
function render({scores,total,band,risks,tasks},goal,day){
 const pages=[]
 let stream=''
 const clean=s=>String(s).replace(/[–−]/g,'-').replace(/÷/g,'/').replace(/[’]/g,"'").replace(/[^ -~]/g,' ').replace(/[()\\]/g,'\\$&')
 const ink='0.02 0.06 0.10',red='0.82 0.10 0.10'
 function line(x,y,s,size=11,bold=false,color=ink){stream+=`BT ${color} rg /${bold?'B':'R'} ${size} Tf ${x} ${y} Td (${clean(s)}) Tj ET\n`}
 function para(y,s){let row='';for(const w of s.split(' ')){if((row+w).length>78){line(44,y,row);row='';y-=16}row+=w+' '}line(44,y,row)}
 function start(title,n){stream='0.02 0.06 0.10 rg 0 736 595 106 re f\n';line(44,803,'TDX   /   SCALE                                         '+day+'     /     0'+n,11,true,'1 1 1');line(44,760,title,25,true,'1 1 1');line(44,32,'Technocrats Digimate Pvt. Ltd.     /     technocratsdigimate.com/scale',10,true)}
 start('Growth diagnostic',1)
 line(44,674,total+' / 100',34,true,red);line(260,678,band,21,true)
 line(44,632,'Your priority   /   '+goals[goal],16,true)
 scores.forEach((s,i)=>{const y=575-i*46;line(44,y,pillars[i],12,true);stream+='0.9 0.92 0.94 rg 220 '+y+' 240 9 re f\n'+red+' rg 220 '+y+' '+s*12+' 9 re f\n';line(489,y,s+' / 20',12,true)})
 line(44,330,'Track weekly',16,true);line(44,305,metrics[goal],13)
 para(275,'Record the baseline now. Compare with day 30 using the same definitions. Your self-assessment is a planning guide, not a revenue forecast.')
 line(44,210,risks.length?'Resolve before expanding':'Quality check',15,true,red)
 if(risks.length)risks.forEach((i,k)=>line(44,180-k*24,items.flat()[i][2],10,true))
 else para(180,'Confirm your scores against actual sales, delivery and collection records before increasing commitments.')
 pages.push(stream)
 start('Your 30-day action plan',2)
 tasks.forEach((i,k)=>{const y=682-k*177,t=items.flat()[i];line(44,y,['DAYS 1-7','DAYS 8-14','DAYS 15-30'][k]+'   /   '+pillars[Math.floor(i/5)],12,true,red);line(44,y-29,t[2],12,true);para(y-56,t[1]);para(y-118,'Suggested target   /   '+t[3])})
 line(44,131,'Review your results with Gautam Punj',15,true)
 line(44,104,'15-minute discovery call   /   https://calendly.com/punj-sunny/new-meeting',11)
 pages.push(stream)
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [5 0 R 7 0 R] /Count 2 >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>']
 pages.forEach((p,i)=>objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents '+(6+2*i)+' 0 R >>','<< /Length '+p.length+' >>\nstream\n'+p+'endstream'))
 let pdf='%PDF-1.4\n',xref='xref\n0 9\n0000000000 65535 f \n'
 objects.forEach((o,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'})
 return Buffer.from(pdf+xref+'trailer\n<< /Root 1 0 R /Size 9 >>\nstartxref\n'+pdf.length+'\n%%EOF\n').toString('base64')
}
