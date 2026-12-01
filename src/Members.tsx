import {useState} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {doc,collection,query,where,getDocs,limit,startAfter,writeBatch,serverTimestamp,type QueryDocumentSnapshot} from 'firebase/firestore'
import {db} from './firebase'
import {register,type Profile} from './data'
import {roles} from './catalog.mjs'
import {ErrorBox,Empty} from './Register'
export function Members({p}:{p:Profile}){
 const [history,setHistory]=useState<(QueryDocumentSnapshot|undefined)[]>([undefined]),[edit,setEdit]=useState<QueryDocumentSnapshot|null|false>(false),[error,setError]=useState(''),[saving,setSaving]=useState(false)
 const cache=useQueryClient(),cursor=history.at(-1)
 const list=useQuery({queryKey:[p.uid,'members',cursor?.id||''],queryFn:async()=>(await getDocs(query(collection(db,'users'),where('schoolId','==',p.schoolId),...(cursor?[startAfter(cursor)]:[]),limit(21)))).docs})
 const assignable=roles.filter(r=>!['School Admin','Super Admin'].includes(r)),old=edit?edit.data():{}
 return <><header><div><small>Management</small><h1>Account access</h1></div><button onClick={()=>setEdit(null)}>Assign account</button></header>
 {edit!==false&&<form className="panel" key={edit?.id||'new'} onSubmit={async e=>{e.preventDefault();setSaving(true);setError('');const f=new FormData(e.currentTarget),val=(k:string)=>String(f.get(k)||'').trim(),ids=(k:string)=>Array.from(new Set(val(k).split(',').map(x=>x.trim()).filter(Boolean)));try{
 const uid=val('uid'),a=doc(register(p,'membershipHistory')),b=writeBatch(db)
 if([ids('students'),ids('classes')].some(x=>x.length>30||x.some(id=>id.includes('/'))))throw Error('Enter up to 30 slash-free IDs per list.')
 b.set(doc(db,'users',uid),{role:val('role'),schoolId:p.schoolId,name:val('name'),active:f.has('active'),students:ids('students'),classes:ids('classes'),revision:a.id})
 b.set(a,{uid,actor:p.uid,at:serverTimestamp()});await b.commit();setEdit(false);await cache.invalidateQueries()
 }catch(e){setError(String(e))}finally{setSaving(false)}}}><h2>{edit?'Edit access':'Assign school access'}</h2><p>Create the email/password user in Firebase Authentication first. Verify guardianship and class assignments before granting access.</p><div className="grid"><label>Authentication UID<input name="uid" required defaultValue={edit?.id} readOnly={!!edit}/></label><label>Display name<input name="name" defaultValue={old.name} required maxLength={160}/></label><label>Role<select name="role" defaultValue={old.role||'Student'}>{assignable.map(r=><option key={r}>{r}</option>)}</select></label><label>Verified student IDs (comma separated)<input name="students" defaultValue={old.students?.join(', ')}/></label><label>Assigned class IDs (comma separated)<input name="classes" defaultValue={old.classes?.join(', ')}/></label></div><label><input name="active" type="checkbox" defaultChecked={old.active??true}/> Active</label><ErrorBox error={error}/><footer><button disabled={saving}>Save access</button><button type="button" className="secondary" onClick={()=>setEdit(false)}>Cancel</button></footer></form>}
 <section className="panel"><ErrorBox error={list.error}/>{list.isPending?'Loading accounts…':list.data?.length?<table><thead><tr><th>Member</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>{list.data.slice(0,20).map(r=><tr key={r.id}><td>{r.data().name}</td><td>{r.data().role}</td><td>{r.data().active?'Active':'Inactive'}</td><td>{assignable.includes(r.data().role)&&<button onClick={()=>setEdit(r)}>Edit</button>}</td></tr>)}</tbody></table>:<Empty/>}<footer><button disabled={history.length===1} onClick={()=>setHistory(history.slice(0,-1))}>Previous</button>Page {history.length}<button disabled={(list.data?.length||0)<=20} onClick={()=>setHistory([...history,list.data![19]])}>Next</button></footer></section></>
}
