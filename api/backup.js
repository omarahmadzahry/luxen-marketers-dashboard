import { list } from '@vercel/blob';
import { isAuthed } from './_auth.js';
async function readAll(prefix){try{const {blobs}=await list({prefix,limit:1000});const out=[];for(const b of blobs){if(!b.pathname.endsWith('.json'))continue;try{const r=await fetch(b.url+'?t='+Date.now());if(r.ok)out.push(await r.json());}catch(e){}}return out;}catch(e){return[];}}
export default async function handler(req,res){if(!(await isAuthed(req))){res.status(401).json({error:'unauthorized'});return;}
const makers=await readAll('settings/makers/');
const customers=await readAll('leads/');
const orders=await readAll('orders/');
const data={exported_at:new Date().toISOString(),makers,customers,orders};
const name='luxen-backup-'+new Date().toISOString().slice(0,10)+'.json';
res.setHeader('Content-Type','application/json; charset=utf-8');
res.setHeader('Content-Disposition','attachment; filename="'+name+'"');
res.status(200).send(JSON.stringify(data,null,2));}
