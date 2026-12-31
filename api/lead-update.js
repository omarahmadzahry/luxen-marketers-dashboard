import { put, head } from '@vercel/blob';
import { isAuthed } from './_auth.js';
const STATUSES=['جديد','اشترك وقفل البيع','كنسل'];
const SETUP_KEYS=['account','linked','trainer_set','training','test','live'];
function safeKey(v){return String(v||'بدون-مصدر').trim().replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,80)||'بدون-مصدر';}
function addMonth(dateStr){const d=new Date(dateStr+'T12:00:00');d.setMonth(d.getMonth()+1);return d.toISOString().slice(0,10);}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
 if(!(await isAuthed(req)))return res.status(401).json({error:'unauthorized'});
 try{
  const body=typeof req.body==='string'?JSON.parse(req.body):(req.body||{});
  const phone=String(body.phone_normalized||body.phone||'').replace(/\D/g,'');
  const utmSource=String(body.utm_source||'بدون مصدر');
  if(!phone)return res.status(400).json({error:'phone required'});
  const pathname='leads/'+safeKey(utmSource)+'/'+phone+'.json';
  const meta=await head(pathname);
  const r=await fetch(meta.url+'?t='+Date.now());
  if(!r.ok)return res.status(404).json({error:'lead not found'});
  const record=await r.json();
  if(!Array.isArray(record.payments))record.payments=[];
  const today=new Date().toISOString().slice(0,10);
  if(body.commission_paid!==undefined)record.commission_paid=!!body.commission_paid;if(body.setup&&typeof body.setup==='object'){record.setup=record.setup||{};for(const k of SETUP_KEYS)if(k in body.setup)record.setup[k]=!!body.setup[k];}if(body.service_number!==undefined)record.service_number=String(body.service_number||'').slice(0,30);if(body.trainer_number!==undefined)record.trainer_number=String(body.trainer_number||'').slice(0,30);if(body.action==='renew'){
   if(body.action==='renew'){record.renewal_date=addMonth(record.renewal_date||today);
   record.status='اشترك وقفل البيع';
   record.payments.push({amount:Number(record.monthly_price)||0,date:today,type:'تجديد'});
  }else if(body.action==='cancel_subscription'){
   record.status='كنسل';
  }else{
   if(body.status!==undefined){if(!STATUSES.includes(body.status))return res.status(400).json({error:'invalid status'});record.status=body.status;}
   if(body.amount!==undefined)record.amount=record.status==='اشترك وقفل البيع'?(Number(body.amount)||0):null;
   if(body.monthly_price!==undefined)record.monthly_price=body.monthly_price===''||body.monthly_price===null?null:Number(body.monthly_price)||0;
   if(body.start_date!==undefined)record.start_date=body.start_date||null;
   if(body.renewal_date!==undefined)record.renewal_date=body.renewal_date||null;
   if(record.status==='اشترك وقفل البيع'){
    if(!record.start_date)record.start_date=today;
    if(!record.renewal_date)record.renewal_date=addMonth(record.start_date);
    if(record.amount&&!record.payments.some(p=>p.type==='أول دفعة'))record.payments.push({amount:record.amount,date:record.start_date,type:'أول دفعة'});
   }
   if(body.commission_paid!==undefined)record.commission_paid=!!body.commission_paid;
   if(body.setup&&typeof body.setup==='object'){record.setup=record.setup||{};for(const k of SETUP_KEYS)if(k in body.setup)record.setup[k]=!!body.setup[k];}
   if(body.service_number!==undefined)record.service_number=String(body.service_number||'').slice(0,30);
   if(body.trainer_number!==undefined)record.trainer_number=String(body.trainer_number||'').slice(0,30);
  }
  record.updated_at=new Date().toISOString();
  await put(pathname,JSON.stringify(record),{access:'public',contentType:'application/json',addRandomSuffix:false,allowOverwrite:true});
  return res.status(200).json({ok:true});
 }catch(e){return res.status(500).json({error:String(e&&e.message||e)});}
}
