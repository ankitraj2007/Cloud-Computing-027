'use client';
import {useState} from 'react';import Results from '@/components/Results';import {TEMPLATES} from '@/config';
export default function Home(){
 const [w,set]=useState({name:'My startup',users:200,storage:50,transfer:100,osControl:false,onCampus:false,shared:false,traffic:TEMPLATES['College ERP']});
 const [r,setR]=useState(),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 const up=(k,v)=>{set({...w,[k]:v});setR()};
 async function send(url){setBusy(true);setMsg('');try{const res=await fetch(url,{method:'POST',body:JSON.stringify(w)}),j=await res.json();
  if(!res.ok)setMsg(j.errors.join(' '));else if(j.id)location.href='/scenario/'+j.id;else setR(j)}catch{setMsg('Could not reach the server. Check your connection.')}setBusy(false)}
 return <><header><h1>Where should your startup run?</h1><p>Describe the workload. Get a service model, a deployment model and the monthly bill at ABES Cloud rates.</p></header>
 <section><div className="grid">{[['name','Scenario name'],['users','Users'],['storage','Storage (GB)'],['transfer','Data out (GB a month)']].map(([k,l])=><label key={k}>{l}<input type={k==='name'?'text':'number'} min="0" value={w[k]} onChange={e=>up(k,e.target.value)}/></label>)}</div>
  {[['osControl','Needs OS-level control'],['onCampus','Data must stay on campus'],['shared','Shared with other institutions']].map(([k,l])=><label className="check" key={k}><input type="checkbox" checked={w[k]} onChange={e=>up(k,e.target.checked)}/>{l}</label>)}
  <h3>Requests per second, hour by hour</h3>{Object.keys(TEMPLATES).map(t=><button className="ghost" key={t} onClick={()=>up('traffic',TEMPLATES[t])}>{t}</button>)}
  <div className="hours">{w.traffic.map((v,i)=><label key={i}><i style={{height:Math.max(0,v)/Math.max(1,...w.traffic)*70}}/><input aria-label={`Hour ${i}`} inputMode="numeric" value={v} onChange={e=>up('traffic',w.traffic.map((x,j)=>j===i?e.target.value:x))}/>{i}</label>)}</div>
  <button disabled={busy} onClick={()=>send('/api/estimate')}>Estimate costs</button> <button disabled={busy} className="ghost" onClick={()=>send('/api/scenarios')}>Save scenario</button>
  {msg&&<p role="alert" className="error">{msg}</p>}</section>
 {r&&<Results r={r}/>}</>}
