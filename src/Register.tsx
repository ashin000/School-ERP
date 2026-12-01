import {useState} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {useForm} from 'react-hook-form'
import {z} from 'zod'
import {type QueryDocumentSnapshot} from 'firebase/firestore'
import {access,manages} from './catalog.mjs'
import {save,page,scope,type Module,type Profile} from './data'
export function Empty({text='No records yet.'}:{text?:string}){return <div className="empty">{text}</div>}
export function ErrorBox({error}:{error:unknown}){return error?<p role="alert">{error instanceof Error?error.message:String(error)}</p>:null}
export function Register({p,m}:{p:Profile,m:Module}){
 const [pages,setPages]=useState<(QueryDocumentSnapshot|undefined)[]>([undefined])
 const [edit,setEdit]=useState<QueryDocumentSnapshot|null|false>(false),[filter,setFilter]=useState('')
 const [detail,setDetail]=useState<QueryDocumentSnapshot>()
 const cache=useQueryClient()
 const result=useQuery({queryKey:[p.uid,p.schoolId,m.id,pages.at(-1)?.id??''],queryFn:()=>page(p,m.id,scope(p,m),pages.at(-1))})
 const can=manages(p.role,m)
 const rows=result.data?.slice(0,20)??[]
 return <><header><div><small>{m.group}</small><h1>{m.label}</h1></div>{(can||(m.id==='leave'&&!['Parent','Student'].includes(p.role))||m.id==='complaints'||(m.id==='submissions'&&p.role==='Student'))&&<button onClick={()=>setEdit(null)}>+ Add record</button>}</header>
 {edit!==false?<Editor p={p} m={m} old={edit||undefined} close={()=>setEdit(false)} done={()=>{setEdit(false);setDetail(undefined);cache.invalidateQueries()}}/>:<>
 <div className="panel"><label>Filter this page<input type="search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Name or reference"/></label>
 <ErrorBox error={result.error}/>{result.isPending?<p>Loading records…</p>:rows.length===0?<Empty/>:<div className="scroll"><table><thead><tr><th>Record</th><th>Class</th><th>Last updated</th><th></th></tr></thead><tbody>{rows.filter(r=>(r.data().title+r.id).toLowerCase().includes(filter.toLowerCase())).map(r=><tr key={r.id}><td><button className="link" onClick={()=>setDetail(r)}>{r.data().title}</button></td><td>{r.data().classId||'—'}</td><td>{r.data().updated?.toDate().toLocaleDateString()}</td><td>{can&&<button className="secondary" onClick={()=>setEdit(r)}>Edit</button>}</td></tr>)}</tbody></table></div>}
 <footer><button disabled={pages.length===1} onClick={()=>setPages(pages.slice(0,-1))}>Previous</button>Page {pages.length}<button disabled={(result.data?.length??0)<=20} onClick={()=>setPages([...pages,rows[19]])}>Next</button></footer></div>
 {detail&&<section className="panel printable"><small>{m.label} · {detail.id}</small><h2>{detail.data().title}</h2><dl>{Object.entries(detail.data().fields).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{String(v)||'—'}</dd></div>)}</dl>{m.id==='marks'&&<p>Score {Math.round(detail.data().fields['Obtained marks']*100/detail.data().fields['Maximum marks'])}%</p>}{m.id==='payroll'&&<p>Net salary ₹{detail.data().fields.Basic+detail.data().fields.Allowances-detail.data().fields.Deductions}</p>}<button onClick={()=>print()}>Print / save PDF</button> <button className="secondary" onClick={()=>setDetail(undefined)}>Close</button></section>}</>}</>
}
function Editor({p,m,old,close,done}:{p:Profile,m:Module,old?:QueryDocumentSnapshot,close:()=>void,done:()=>void}){
 const data=old?.data()
 const {register,handleSubmit,formState:{isSubmitting}}=useForm<Record<string,string>>()
 const [error,setError]=useState('')
 return <form className="panel" onSubmit={handleSubmit(async v=>{
  try{
   const title=z.string().trim().min(1).max(160).parse(v.title)
   const fields=Object.fromEntries(m.fields.map((f,i)=>[f.name,f.type==='number'?Number(v['f'+i]):(v['f'+i]??'')]))
   await save(p,m,{title,classId:v.classId?.trim()||'',studentId:v.studentId?.trim()||'',fields},old);done()
  }catch(e){setError(String(e))}
 })}><h2>{old?'Edit record':'New record'}</h2><div className="grid"><label>Name or title<input {...register('title')} defaultValue={data?.title} required maxLength={160}/></label>
 {(m.scope==='class'||m.scope==='student')&&<label>Class / section ID<input {...register('classId')} defaultValue={data?.classId??(access(p,m)==='class'?p.classes[0]:'')} required/></label>}
 {m.scope==='student'&&<label>Student ID<input {...register('studentId')} defaultValue={data?.studentId??(p.role==='Student'?p.students[0]:'')} required/></label>}
 {m.fields.map((f,i)=><label key={f.name}>{f.name}{f.type.includes('|')?<select {...register('f'+i)} defaultValue={data?.fields[f.name]}>{f.type.split('|').map(x=><option key={x}>{x}</option>)}</select>:<input {...register('f'+i)} defaultValue={data?.fields[f.name]} type={f.type} maxLength={2000} min={f.type==='number'?0:undefined} step={f.type==='number'?'any':undefined}/>}</label>)}</div><ErrorBox error={error}/><footer><button disabled={isSubmitting}>Save record</button><button type="button" className="secondary" onClick={close}>Cancel</button></footer></form>
}
