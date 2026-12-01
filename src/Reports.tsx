import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {getDocs,query,where,limit,orderBy,startAfter,type QueryDocumentSnapshot} from 'firebase/firestore'
import {catalog,family,leads} from './catalog.mjs'
import {scope,register,save,type Profile} from './data'
import {Empty,ErrorBox} from './Register'
const find=(id:string)=>catalog.find(m=>m.id===id)!
export function Reports({p}:{p:Profile}){
 const personal=family(p.role),[mode,setMode]=useState('marks'),[params,setParams]=useState<{student:string;filter:string;cls:string}>()
 const r=useQuery({enabled:!!params,queryKey:[p.uid,'academicReport',mode,params],queryFn:async()=>{
 const {student,filter,cls}=params!
 if(personal&&!p.students.includes(student))throw Error('Choose a verified student.')
 if(p.role==='Teacher'&&!p.classes.includes(cls))throw Error('Choose an assigned class.')
 const filters=[where('studentId','==',student)]
 if(p.role==='Teacher')filters.push(where('classId','==',cls))
 if(mode==='marks')filters.push(where('fields.Exam','==',filter))
 else filters.push(where('fields.Date','>=',filter+'-01'),where('fields.Date','<=',filter+'-31'))
 const rows=(await getDocs(query(register(p,mode),...filters,limit(101)))).docs
 if(rows.length>100)throw Error('Report exceeds the 100-entry limit. Review the register.')
 return rows.map(row=>row.data())
 }})
 const scores=r.data?.reduce((tot,v)=>({got:tot.got+Number(v.fields['Obtained marks']||0),max:tot.max+Number(v.fields['Maximum marks']||0),attended:tot.attended+({Present:1,Late:1,'Half-day':0.5}[String(v.fields.Status)]||0)}),{got:0,max:0,attended:0})
 return <><header><div><small>Academics</small><h1>Student reports</h1></div></header><form className="panel" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setParams({student:String(f.get('student')).trim(),filter:String(f.get('filter')).trim(),cls:String(f.get('cls')||'')})}}><div className="grid"><label>Report<select value={mode} onChange={e=>{setParams(undefined);setMode(e.target.value)}}><option value="marks">Exam report card</option><option value="attendance">Monthly attendance</option></select></label><label>Student ID{personal?<select name="student">{p.students.map(s=><option key={s}>{s}</option>)}</select>:<input required name="student"/>}</label>{p.role==='Teacher'&&<label>Assigned class<select name="cls">{p.classes.map(c=><option key={c}>{c}</option>)}</select></label>}<label>{mode==='marks'?'Exam name':'Month'}<input key={mode} required type={mode==='marks'?'text':'month'} name="filter"/></label></div><button>Generate report</button></form><ErrorBox error={r.error}/>{r.isFetching?<p>Preparing report…</p>:params&&r.data&&(r.data.length?<section className="panel printable"><small>{p.schoolId} · {params.filter}</small><h2>{mode==='marks'?'Exam report card':'Monthly attendance'}</h2><p>Student {params.student} · Class {r.data[0].classId}</p><table><thead><tr>{(mode==='marks'?['Subject','Score','Maximum','Remarks']:['Date','Status','Correction']).map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{r.data.map((v,i)=><tr key={i}>{(mode==='marks'?['Subject','Obtained marks','Maximum marks','Teacher remarks']:['Date','Status','Correction reason']).map(k=><td key={k}>{v.fields[k]}</td>)}</tr>)}</tbody></table><p>{mode==='marks'?scores!.got+' / '+scores!.max+' · '+(100*scores!.got/scores!.max).toFixed(1)+'%':scores!.attended+' of '+r.data.length+' recorded days attended · '+(100*scores!.attended/r.data.length).toFixed(1)+'%'}</p><button onClick={()=>print()}>Print / save PDF</button></section>:<Empty text="No entries matched this report."/> )}</>
}
export function ClassAttendance({p}:{p:Profile}){
 const [cls,setCls]=useState(''),[date,setDate]=useState(''),[cursor,setCursor]=useState<(QueryDocumentSnapshot|undefined)[]>([undefined]),[choices,setChoices]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[results,setResults]=useState<Record<string,string>>({})
 const pos=cursor.at(-1)
 const r=useQuery({enabled:!!cls,queryKey:[p.uid,'roll',cls,pos?.id||''],queryFn:async()=>(await getDocs(query(register(p,'students'),where('classId','==',cls),...(pos?[startAfter(pos)]:[]),limit(21)))).docs})
 async function submit(){
 setBusy(true);try{for(const row of r.data?.slice(0,20)||[]){
 const status=choices[row.id];if(!status||results[row.id]==='Saved')continue
 try{await save(p,find('attendance'),{title:row.data().title,studentId:row.id,classId:cls,fields:{Date:date,Status:status,'Correction reason':''}});setResults(prev=>({...prev,[row.id]:'Saved'}))}
 catch(e){setResults(prev=>({...prev,[row.id]:String(e)}))}
 }}finally{setBusy(false)}
 }
 return <><header><div><small>Academics</small><h1>Class attendance</h1></div></header><form className="panel" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setCls(String(f.get('class')).trim());setDate(String(f.get('date')));setCursor([undefined]);setChoices({});setResults({})}}><div className="grid"><label>Class / section ID{p.role==='Teacher'?<select required name="class">{p.classes.map(c=><option key={c}>{c}</option>)}</select>:<input name="class" required/>}</label><label>Date<input type="date" required name="date"/></label></div><button disabled={busy}>Load roster</button></form><ErrorBox error={r.error}/>{r.data&&<section className="panel"><h2>{cls} · {date}</h2>{!r.data.length?<Empty/>:<><button className="secondary" disabled={busy} onClick={()=>setChoices(Object.fromEntries(r.data!.slice(0,20).map(s=>[s.id,'Present'])))}>Mark page present</button><table><thead><tr><th>Student</th><th>Status</th><th>Result</th></tr></thead><tbody>{r.data.slice(0,20).map(s=><tr key={s.id}><td>{s.data().title}</td><td><select aria-label={'Status for '+s.id} value={choices[s.id]||''} disabled={busy||results[s.id]==='Saved'} onChange={e=>setChoices({...choices,[s.id]:e.target.value})}><option value="">Choose…</option>{['Present','Absent','Late','Half-day','Leave'].map(k=><option key={k}>{k}</option>)}</select></td><td>{results[s.id]}</td></tr>)}</tbody></table><button disabled={busy||!Object.values(choices).some(Boolean)} onClick={submit}>Save marked attendance</button></>}<footer><button disabled={busy||cursor.length===1} onClick={()=>setCursor(cursor.slice(0,-1))}>Previous</button>Page {cursor.length}<button disabled={busy||r.data.length<=20} onClick={()=>setCursor([...cursor,r.data![19]])}>Next</button></footer></section>}</>
}
export function Audit({p}:{p:Profile}){
 const [cursors,setCursors]=useState<(QueryDocumentSnapshot|undefined)[]>([undefined]),cursor=cursors.at(-1)
 const r=useQuery({queryKey:[p.uid,'audit',cursor?.id||''],queryFn:async()=>(await getDocs(query(register(p,'audit'),orderBy('at','desc'),...(cursor?[startAfter(cursor)]:[]),limit(21)))).docs})
 return <><header><div><small>Management</small><h1>Audit history</h1></div></header><section className="panel"><ErrorBox error={r.error}/>{r.data?.length?<table><thead><tr><th>Time</th><th>Register</th><th>Record</th><th>Actor</th></tr></thead><tbody>{r.data.slice(0,20).map(d=><tr key={d.id}><td>{d.data().at.toDate().toLocaleString()}</td><td>{d.data().module}</td><td>{d.data().recordId}</td><td>{d.data().actor}</td></tr>)}</tbody></table>:<Empty text={r.isPending?'Loading…':'No changes recorded.'}/>}<footer><button disabled={cursors.length===1} onClick={()=>setCursors(cursors.slice(0,-1))}>Previous</button>Page {cursors.length}<button disabled={(r.data?.length||0)<=20} onClick={()=>setCursors([...cursors,r.data![19]])}>Next</button></footer></section></>
}
