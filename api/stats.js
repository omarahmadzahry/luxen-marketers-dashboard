import { list } from '@vercel/blob';
import { isAuthed } from './_auth.js';
async function readAll(prefix){const out=[];let cursor;do{const page=await list({prefix,limit:1000,cursor});for(const blob of page.blobs){try{const r=await fetch(blob.url+'?t='+Date.now());if(r.ok)out.push(await r.json());}catch(e){}}cursor=page.cursor;}while(cursor);return out;}
const round=v=>Math.round(v*100)/100;
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!(await isAuthed(req)))return res.status(401).json({error:'unauthorized'});
 try{
  const leads=await readAll('leads/');
  const orders=await readAll('orders/');
  const settings=await readAll('settings/makers/');
  const by={};
  const entry=src=>{if(!by[src])by[src]={utm_source:src,name:src,leads:0,orders:0,subscribed:0,cancelled:0,new_count:0,commission_rate:20,payout_method:'',total_commission:0,commission_due:0,commission_paid:0,subscription_rate:0,last_lead_at:null,last_customer:null,customers:[]};return by[src];};
  for(const s of settings){if(s&&s.utm_source){const m=entry(s.utm_source);m.name=s.name||s.utm_source;m.payout_method=s.payout_method||'';if(Number.isFinite(Number(s.commission_rate)))m.commission_rate=Number(s.commission_rate);}}
  const now=new Date();const monthKey=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  let monthIncome=0;
  leads.sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
  for(const lead of leads){
   const m=entry(lead.utm_source||'بدون مصدر');
   const status=lead.status||'جديد';
   const amount=status==='اشترك وقفل البيع'?(Number(lead.amount)||0):null;
   const commission=status==='اشترك وقفل البيع'?round(amount*m.commission_rate/100):0;
   const payments=Array.isArray(lead.payments)?lead.payments:[];
   for(const p of payments){if(String(p.date||'').slice(0,7)===monthKey)monthIncome+=Number(p.amount)||0;}
   m.leads++;
   if(status==='اشترك وقفل البيع')m.subscribed++;else if(status==='كنسل')m.cancelled++;else m.new_count++;
   m.total_commission=round(m.total_commission+commission);
   if(lead.commission_paid)m.commission_paid=round(m.commission_paid+commission);else m.commission_due=round(m.commission_due+commission);
   m.customers.push({name:lead.name,phone:lead.phone,phone_normalized:lead.phone_normalized||String(lead.phone||'').replace(/\D/g,''),activity:lead.activity,country:lead.country,created_at:lead.created_at,utm_source:lead.utm_source||'بدون مصدر',status,amount,commission,commission_paid:!!lead.commission_paid,monthly_price:lead.monthly_price??null,start_date:lead.start_date||null,renewal_date:lead.renewal_date||null,payments,follow_up_date:lead.follow_up_date||null,follow_up_done:!!lead.follow_up_done,notes:lead.notes||'',setup:lead.setup||{},service_number:lead.service_number||'',trainer_number:lead.trainer_number||'',muse_email:lead.muse_email||'',password_location:lead.password_location||''});
   if(!m.last_lead_at||lead.created_at>m.last_lead_at){m.last_lead_at=lead.created_at;m.last_customer=lead.name;}
  }
  for(const o of orders)entry(o.utm_source||'بدون مصدر').orders++;
  const marketers=Object.values(by);
  for(const m of marketers)m.subscription_rate=m.leads?Math.round(m.subscribed*1000/m.leads)/10:0;
  marketers.sort((a,b)=>b.leads-a.leads||String(a.name).localeCompare(String(b.name)));
  const totalCommission=round(marketers.reduce((s,m)=>s+m.total_commission,0));
  const commissionDue=round(marketers.reduce((s,m)=>s+m.commission_due,0));
  const commissionPaid=round(marketers.reduce((s,m)=>s+m.commission_paid,0));
  monthIncome=round(monthIncome);
  return res.status(200).json({total_leads:leads.length,total_orders:orders.length,total_marketers:marketers.length,marketers,money:{month_income:monthIncome,total_commission:totalCommission,commission_due:commissionDue,commission_paid:commissionPaid,net_after_commissions:round(monthIncome-totalCommission)},updated_at:new Date().toISOString()});
 }catch(e){return res.status(500).json({error:String(e&&e.message||e)});}
}
