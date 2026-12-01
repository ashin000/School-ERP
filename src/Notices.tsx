import {useState} from 'react'
import {Link} from 'react-router-dom'
import {collection,doc,addDoc,deleteDoc,getDoc,getCountFromServer,getDocs,limit,orderBy,query,serverTimestamp,setDoc,startAfter,type QueryDocumentSnapshot} from 'firebase/firestore'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {leads,roles} from './catalog.mjs'
import {db} from './firebase'
import {type Profile} from './data'
import {Empty,ErrorBox} from './Register'
const feeds=(p:Profile)=>['school','user_'+p.uid,'role_'+p.role,...p.classes.map(c=>'class_'+c)]
const notices=(p:Profile,a:string)=>collection(db,'schools',p.schoolId,'feeds',a,'notices')
const markers=(p:Profile,a:string)=>collection(db,'schools',p.schoolId,'inboxes',p.uid,'feeds',a,'read')
const label=(s:string)=>s==='school'?'School-wide':s.startsWith('user_')?'Personal':s.replace(/^(class|role)_/,'')
export function useUnread(p:Profile){return useQuery({queryKey:[p.uid,'unread'],queryFn:async()=>Object.fromEntries(await Promise.all(feeds(p).map(async a=>{
 const [total,read]=await Promise.all([getCountFromServer(notices(p,a)),getCountFromServer(markers(p,a))])
 return [a,Math.max(0,total.data().count-read.data().count)] as const
})))})}
export function NoticeMenu({p}:{p:Profile}){
 const unread=useUnread(p)
 return <details className="bell"><summary>Inbox <b>{unread.data?Object.values(unread.data).reduce((a,b)=>a+b,0):'…'}</b></summary><div><ErrorBox error={unread.error}/>{Object.entries(unread.data||{}).map(([a,n])=><Link key={a} to={'/notices?feed='+encodeURIComponent(a)}>{label(a)} <b>{n}</b></Link>)}</div></details>
}
export function Notices({p,initial}:{p:Profile,initial:string}){
 const audiences=feeds(p),[a,setA]=useState(audiences.includes(initial)?initial:'school')
 const [pages,setPages]=useState<(QueryDocumentSnapshot|undefined)[]>([undefined]),[compose,setCompose]=useState(false),[target,setTarget]=useState('school'),[err,setErr]=useState(''),[busy,setBusy]=useState(false)
 const cache=useQueryClient(),unread=useUnread(p),cursor=pages.at(-1)
 const result=useQuery({queryKey:[p.uid,'notices',a,cursor?.id||''],queryFn:async()=>{
  const rows=(await getDocs(query(notices(p,a),orderBy('at','desc'),...(cursor?[startAfter(cursor)]:[]),limit(16)))).docs
  return {more:rows.length>15,rows:await Promise.all(rows.slice(0,15).map(async n=>({n,read:(await getDoc(doc(markers(p,a),n.id))).exists()})))}
 }})
 async function act(fn:()=>Promise<unknown>){setErr('');setBusy(true);try{await fn();await cache.invalidateQueries()}catch(e){setErr(String(e))}finally{setBusy(false)}}
 return <><header><div><small>Communication</small><h1>Notification center</h1></div>{leads.includes(p.role)&&<button onClick={()=>setCompose(!compose)}>{compose?'Close':'Compose notice'}</button>}</header>
 {compose&&<form className="panel" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act(async()=>{
 const key=target==='school'?'school':target+'_'+String(f.get('recipient')).trim()
 if(key.includes('/'))throw Error('Invalid audience identifier.')
 await addDoc(notices(p,key),{title:f.get('title'),body:f.get('body'),category:f.get('category'),at:serverTimestamp(),actor:p.uid});setCompose(false)
 })}}><h2>New notice</h2><div className="grid"><label>Audience<select value={target} onChange={e=>setTarget(e.target.value)}>{['school','user','role','class'].map(x=><option key={x}>{x}</option>)}</select></label>{target!=='school'&&<label>{target==='role'?'Role':'Recipient ID'}{target==='role'?<select name="recipient">{roles.map(r=><option key={r}>{r}</option>)}</select>:<input required name="recipient"/>}</label>}<label>Category<select name="category">{['Announcement','Academic','Attendance','Finance','Event','Management'].map(x=><option key={x}>{x}</option>)}</select></label></div><label>Title<input required maxLength={160} name="title"/></label><label>Message<textarea required maxLength={3000} name="body"/></label><button disabled={busy}>Publish</button></form>}
 <ErrorBox error={err||result.error||unread.error}/><section className="panel"><label>Audience<select value={a} onChange={e=>{setA(e.target.value);setPages([undefined])}}>{audiences.map(k=><option value={k} key={k}>{label(k)} ({unread.data?.[k]??'…'} unread)</option>)}</select></label>{result.isPending?<p>Loading notices…</p>:!result.data?.rows.length?<Empty text="No announcements in this feed."/>:result.data.rows.map(({n,read})=><article className="notice" key={n.id}><small>{n.data().category} · {n.data().at?.toDate().toLocaleDateString()} · {read?'Read':'Unread'}</small><h2>{n.data().title}</h2><p>{n.data().body}</p><button className="secondary" disabled={busy} onClick={()=>act(()=>read?deleteDoc(doc(markers(p,a),n.id)):setDoc(doc(markers(p,a),n.id),{at:serverTimestamp()}))}>Mark {read?'unread':'read'}</button></article>)}<footer><button disabled={pages.length===1} onClick={()=>setPages(pages.slice(0,-1))}>Previous</button>Page {pages.length}<button disabled={!result.data?.more} onClick={()=>setPages([...pages,result.data!.rows[14].n])}>Next</button></footer></section></>
}
