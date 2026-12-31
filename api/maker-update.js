import { put } from '@vercel/blob';
import { isAuthed } from './_auth.js';
function safeKey(v){return String(v||'بدون-مصدر').trim().replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,80)||'بدون-مصدر';}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'method not allowed'});
 if(!(await isAuthed(req)))return res.status(401).json({error:'unauthorized'});
 try{
  const body=typeof req.body==='string'?JSON.parse(req.body):(req.body||{});
  const utmSource=String(body.utm_source||'').trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'');
  const name=String(body.name||utmSource).trim().slice(0,80);
  const rate=body.commission_rate===undefined?20:Number(body.commission_rate);
  if(!utmSource||!name||!Number.isFinite(rate)||rate<0||rate>100)return res.status(400).json({error:'بيانات الصانع ناقصة أو نسبة العمولة لازم تكون بين 0 و100'});
  await put('settings/makers/'+safeKey(utmSource)+'.json',JSON.stringify({utm_source:utmSource,name,commission_rate:rate,payout_method:String(body.payout_method||'').trim().slice(0,120),updated_at:new Date().toISOString()}),{access:'public',contentType:'application/json',addRandomSuffix:false,allowOverwrite:true});
  return res.status(200).json({ok:true,utm_source:utmSource,name,commission_rate:rate});
 }catch(e){return res.status(500).json({error:String(e&&e.message||e)});}
}
