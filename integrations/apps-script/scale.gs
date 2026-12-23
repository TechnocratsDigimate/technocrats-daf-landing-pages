// In the existing receiver project. Dispatch only after successful v4 authentication.
function scaleReply_(state,id) {
  return ContentService.createTextOutput(JSON.stringify({scale:state,id:id||''})).setMimeType(ContentService.MimeType.JSON);
}
function scaleTab_(){
  if(receiverEnv_()!=='production')throw Error('Isolation');
  const tab=targetSheet_().getParent().getSheetByName('SCALE Leads');
  const headers=["Request ID","Received UTC","Email","Business","Priority","Score /100","Strategy","Acquisition","Automation","Leverage","Expansion","Consent","Send","PDF status","Updated UTC","Source"];
  if(!tab||tab.getRange(1,1,1,16).getValues()[0].join('|')!==headers.join('|'))throw Error('Check SCALE headers');
  return tab;
}
// Signed by the website and re-checked here: plain text only, so it can never be read as a formula.
function scaleSource_(v){
  const s=typeof v==='string'&&/^[A-Za-z0-9 _.|:~()[\]&,/+-]{1,400}$/.test(v)?v:'';
  return '/scale'+(s?' | '+s:'');
}
function doGet(e){
  try{
    if(e.parameter.scale==='ready'){authConfig_();scaleTab_();return scaleReply_('scale_pdf_v1');}
  }catch(ignore){}
  return scaleReply_('unavailable');
}
function processScale_(p){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(8000))return scaleReply_('limited');
  try{
    const tab=scaleTab_();
    if(p.permission!=='one_pdf_only'||!/^scale-[a-f0-9]{64}$/.test(p.requestId)||!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]+$/.test(p.email)||!/^JVBERi0/.test(p.pdf)||p.pdf.length>65000||!Array.isArray(p.scores)||p.scores.length!==5)return scaleReply_('invalid');
    const rows=tab.getLastRow()-1;
    const data=rows?tab.getRange(2,1,rows,14).getValues():[];
    const today=new Date().toISOString().slice(0,10);
    let count=0;
    for(let j=data.length-1;j>=0;j--){
      const r=data[j];
      if(r[0]===p.requestId)return scaleReply_(r[13]==='SENT'?'sent':'review',p.requestId);
      if(r[1]&&new Date(r[1]).toISOString().slice(0,10)===today){
        count++;
        if(String(r[2]).toLowerCase()===p.email)return scaleReply_('limited');
      }
    }
    if(count>=50)return scaleReply_('limited');
    const row=rows+2;
    const company=String(p.business||'').replace(/[\r\n\t]/g,' ').trim().slice(0,70);
    const clean=/^[=+@-]/.test(company)?"'"+company:company;
    const stamp=new Date().toISOString();
    tab.getRange(row,1,1,16).setValues([[p.requestId,stamp,p.email,clean,p.goal,p.total].concat(p.scores,['One PDF only v1','NO','PENDING',stamp,scaleSource_(p.source)])]);
    SpreadsheetApp.flush();
    const status=s=>{tab.getRange(row,14,1,2).setValues([[s,new Date().toISOString()]]);SpreadsheetApp.flush();};
    if(MailApp.getRemainingDailyQuota()<2){status('QUOTA HOLD');return scaleReply_('limited');}
    try{
      const attachment=Utilities.newBlob(Utilities.base64Decode(p.pdf),'application/pdf','TDX_SCALE_Growth_Report.pdf');
      MailApp.sendEmail({to:p.email,subject:'Your TDX SCALE growth report',name:'Technocrats Digimate',body:'Your TDX SCALE score is '+p.total+'/100. Your personalised action plan is attached.\n\nReview it with Gautam Punj at https://calendly.com/punj-sunny/new-meeting\n\nYou requested this one-time report. You have not been subscribed to marketing.',attachments:[attachment]});
    }catch(ignore){status('CHECK DELIVERY');return scaleReply_('review');}
    status('SENT');
    return scaleReply_('sent',p.requestId);
  }catch(ignore){return scaleReply_('review');}
  finally{lock.releaseLock();}
}
