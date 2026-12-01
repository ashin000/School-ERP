import {useState} from 'react'
import {addDoc,doc,getAggregateFromServer,query,runTransaction,serverTimestamp,sum,where,type QueryDocumentSnapshot} from 'firebase/firestore'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {amount,money,page,register,type Profile} from './data'
import {family} from './catalog.mjs'
import {db} from './firebase'
import {Empty,ErrorBox} from './Register'
export function Fees({p}:{p:Profile}){
 const writable=!family(p.role)
 const [tab,setTab]=useState('fees'),[cursors,setCursors]=useState<(QueryDocumentSnapshot|undefined)[]>([undefined])
 const [invoice,setInvoice]=useState<QueryDocumentSnapshot>(),[receipt,setReceipt]=useState<QueryDocumentSnapshot>(),[adding,setAdding]=useState(false)
 const [err,setErr]=useState(''),[busy,setBusy]=useState(false)
 const filters=writable?[]:[where('studentId','in',p.students)]
 const cache=useQueryClient()
 const rows=useQuery({queryKey:[p.uid,'ledger',tab,cursors.at(-1)?.id||''],queryFn:()=>page(p,tab,filters,cursors.at(-1))})
 const report=useQuery({queryKey:[p.uid,'fee-report'],queryFn:async()=> (await getAggregateFromServer(query(register(p,'fees'),...filters),{assigned:sum('total'),collected:sum('paid')})).data()})
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget),value=(k:string)=>String(f.get(k)||'').trim()
  setErr('');setBusy(true)
  try{
   const n=amount(value('amount'))
   if(invoice){
    const reference=value('reference')
    if(!/^[A-Za-z0-9_-]{1,80}$/.test(reference))throw Error('Use a receipt reference with letters, digits, hyphen or underscore.')
    await runTransaction(db,async tx=>{
     const balance=(await tx.get(invoice.ref)).data()
     if(!balance || n>balance.total-balance.paid)throw Error('Payment exceeds the outstanding balance.')
     const ref=doc(register(p,'payments'),reference)
     // Immutable receipt IDs and rules reject replay across all invoices in the school.
     tx.set(ref,{feeId:invoice.id,studentId:balance.studentId,amount:n,method:value('method'),at:serverTimestamp(),actor:p.uid})
     tx.update(invoice.ref,{paid:balance.paid+n,last:reference,actor:p.uid,at:serverTimestamp()})
    })
   }else await addDoc(register(p,'fees'),{title:value('title'),studentId:value('student'),total:n,paid:0,last:'',actor:p.uid,at:serverTimestamp()})
   setInvoice(undefined);setAdding(false);await cache.invalidateQueries()
  }catch(e){setErr(String(e))}finally{setBusy(false)}
 }
 return <><header><div><small>Finance</small><h1>Fees and receipts</h1></div>{writable&&<button onClick={()=>{setAdding(true);setInvoice(undefined)}}>+ Assign fee</button>}</header>
 <ErrorBox error={report.error}/><div className="metrics">{[['Assigned',report.data?.assigned],['Collected',report.data?.collected],['Outstanding',report.data && report.data.assigned-report.data.collected]].map(([k,v])=><article key={k}><small>{k}</small><strong>{typeof v==='number'?money(v):'—'}</strong></article>)}</div>
 {(adding||invoice)&&<form className="panel" onSubmit={submit}><h2>{invoice?'Record payment · '+invoice.data().title:'Assign fee'}</h2><div className="grid">{invoice?<><label>Method<select name="method">{['Cash','UPI','Bank transfer','Card','Other'].map(x=><option key={x}>{x}</option>)}</select></label><label>Unique receipt / transaction reference<input name="reference" required maxLength={80}/></label></>:<><label>Fee description<input name="title" required maxLength={160}/></label><label>Student ID<input name="student" required/></label></>}<label>Amount (₹)<input type="number" name="amount" min=".01" step=".01" required/></label></div>{invoice&&<label><input type="checkbox" required/> I checked the payment against the cash book or bank statement.</label>}<ErrorBox error={err}/><footer><button disabled={busy}>Save</button><button type="button" className="secondary" onClick={()=>{setAdding(false);setInvoice(undefined)}}>Cancel</button></footer></form>}
 <section className="panel"><div className="tabs">{['fees','payments'].map(t=><button className={tab===t?'':'secondary'} key={t} onClick={()=>{setTab(t);setCursors([undefined]);setReceipt(undefined)}}>{t==='fees'?'Fee assignments':'Payment history'}</button>)}</div><ErrorBox error={rows.error}/>{rows.isPending?'Loading…':!rows.data?.length?<Empty/>:<table><thead><tr><th>{tab==='fees'?'Fee':'Receipt'}</th><th>Student</th><th>{tab==='fees'?'Outstanding':'Amount'}</th><th></th></tr></thead><tbody>{rows.data.slice(0,20).map(r=><tr key={r.id}><td>{r.data().title||r.id}</td><td>{r.data().studentId}</td><td>{money(tab==='fees'?r.data().total-r.data().paid:r.data().amount)}</td><td>{tab==='fees'?writable&&r.data().paid<r.data().total&&<button onClick={()=>{setInvoice(r);setAdding(false)}}>Record</button>:<button onClick={()=>setReceipt(r)}>Receipt</button>}</td></tr>)}</tbody></table>}
 <footer><button disabled={cursors.length===1} onClick={()=>setCursors(cursors.slice(0,-1))}>Previous</button>Page {cursors.length}<button disabled={(rows.data?.length??0)<=20} onClick={()=>setCursors([...cursors,rows.data![19]])}>Next</button></footer></section>
 {receipt&&<article className="panel printable"><small>{p.schoolId} · Fee receipt</small><h2>{money(receipt.data().amount)}</h2><p>Receipt {receipt.id} · {receipt.data().at?.toDate().toLocaleDateString()}</p><p>Student {receipt.data().studentId} · Fee {receipt.data().feeId}</p><p>{receipt.data().method} · Manually recorded by {receipt.data().actor}</p><button onClick={()=>print()}>Print / save PDF</button></article>}</>
}
