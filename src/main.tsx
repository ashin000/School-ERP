import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Link,NavLink,Navigate,Route,Routes,useLocation,useParams} from 'react-router-dom'
import {QueryClient,QueryClientProvider,useQuery} from '@tanstack/react-query'
import {browserSessionPersistence,onAuthStateChanged,sendPasswordResetEmail,setPersistence,signInWithEmailAndPassword,signInWithPopup,GoogleAuthProvider,signOut,reauthenticateWithCredential,EmailAuthProvider,updatePassword,type User} from 'firebase/auth'
import {doc,onSnapshot,query,where,limit,getDocs} from 'firebase/firestore'
import {BookOpen,LayoutDashboard,ChevronRight,Landmark,CalendarDays,Users,GraduationCap,Bell,Menu,LogOut,Search,Settings} from 'lucide-react'
import {auth,db,configured} from './firebase'
import {access,catalog,family,leads,roles} from './catalog.mjs'
import {count,scope,register,type Profile,type Module} from './data'
import {Register,Empty,ErrorBox} from './Register'
import {Reports,ClassAttendance,Audit} from './Reports'
import {Members} from './Members'
import {Fees} from './Fees'
import {Notices,NoticeMenu,useUnread} from './Notices'
import './style.css'
const client=new QueryClient({defaultOptions:{queries:{staleTime:120000,retry:false,refetchOnWindowFocus:false}}})
function Login(){
 const [reset,setReset]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 async function googleSignIn(){setBusy(true);setMessage('');try{await setPersistence(auth,browserSessionPersistence);await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){setMessage(String(e))}finally{setBusy(false)}}
 return <div className="login"><aside><Brand/><div><small>School operations</small><h1>One place for your school day.</h1><p>Attendance, learning, fees and communication.</p></div><span>Schoolhouse ERP</span></aside><main><form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setMessage('');try{
 const email=String(f.get('email')).trim()
 if(reset){await sendPasswordResetEmail(auth,email);setMessage('If the account is eligible, check your inbox for a reset link.')}
 else{await setPersistence(auth,browserSessionPersistence);await signInWithEmailAndPassword(auth,email,String(f.get('password')))}
 }catch(e){setMessage(String(e))}finally{setBusy(false)}}}><small>School workspace</small><h1>{reset?'Reset password':'Welcome back'}</h1><p>{reset?'Enter your school account email.':'Sign in with your school account.'}</p><label>Email address<input name="email" type="email" required autoComplete="username"/></label>{!reset&&<label>Password<input name="password" type="password" required autoComplete="current-password"/></label>}<button disabled={!configured||busy}>{reset?'Send reset email':'Sign in'}</button>{!reset&&<button type="button" className="secondary" disabled={!configured||busy} onClick={()=>void googleSignIn()}>Continue with Google</button>}<button type="button" className="link" onClick={()=>{setReset(!reset);setMessage('')}}>{reset?'Back to sign in':'Forgot password?'}</button><p role="status">{message}</p>{!configured&&<p role="alert">Firebase configuration is missing. Follow the repository setup guide.</p>}</form></main></div>
}
function Brand(){return <div className="brand"><GraduationCap/>Schoolhouse</div>}
function Account({p}:{p:Profile}){
 const [msg,setMsg]=useState('')
 return <><header><div><small>Settings</small><h1>My account</h1></div></header><section className="panel"><h2>{p.name}</h2><p>{auth.currentUser?.email} · {p.role} · {p.schoolId}</p><form onSubmit={async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form),u=auth.currentUser!;try{await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email!,String(f.get('old'))));await updatePassword(u,String(f.get('next')));form.reset();setMsg('Password updated.')}catch(e){setMsg(String(e))}}}><h2>Change password</h2><label>Current password<input type="password" name="old" autoComplete="current-password" required/></label><label>New password<input type="password" name="next" autoComplete="new-password" required minLength={8}/></label><button>Update password</button><p role="status">{msg}</p></form></section></>
}
function Dashboard({p,modules}:{p:Profile,modules:Module[]}){
 const preferred=({Teacher:['attendance','assignments','exams'],Accountant:['expenses','budgets','payroll'],Librarian:['books','loans'], 'Hostel Warden':['rooms','hostel','visitors'],'Transport Manager':['vehicles','transport'],Parent:['students','attendance','marks'],Student:['assignments','marks','attendance']} as Record<string,string[]>)[p.role]||['students','staff','classes','admissions']
 const targets=preferred.map(id=>modules.find(m=>m.id===id)).filter((x):x is Module=>!!x)
 const stats=useQuery({queryKey:[p.uid,'dashboard'],queryFn:()=>Promise.all(targets.map(m=>count(p,m.id,scope(p,m))))})
 const unread=useUnread(p)
 return <><header><div><small>{p.role} workspace</small><h1>School overview</h1></div><span className="date"><CalendarDays size={16}/>{new Date().toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</span></header><ErrorBox error={stats.error||unread.error}/><div className="metrics">{targets.map((m,i)=><Link to={'/register/'+m.id} key={m.id}><small>{m.label}</small><strong>{stats.data?.[i]??'—'}</strong></Link>)}<Link to="/notices"><small>Unread notices</small><strong>{unread.data?Object.values(unread.data).reduce((a,b)=>a+b,0):'—'}</strong></Link></div><h2>Your workspace</h2><div className="cards">{Object.entries(group(modules)).map(([g,items])=><section key={g} className="panel"><small>{g}</small>{items.map(m=><Link className="row" key={m.id} to={'/register/'+m.id}>{m.label}<ChevronRight size={15}/></Link>)}</section>)}</div></>
}
function group(ms:Module[]){return ms.reduce<Record<string,Module[]>>((g,m)=>{(g[m.group]??=[]).push(m);return g},{})}
function GlobalSearch({p,modules}:{p:Profile,modules:Module[]}){
 const [term,setTerm]=useState(''),[source,setSource]=useState(modules[0]?.id||'')
 const m=modules.find(m=>m.id===source)
 const r=useQuery({enabled:!!term&&!!m,queryKey:[p.uid,'search',source,term],queryFn:async()=> (await getDocs(query(register(p,source),...scope(p,m!),where('title','==',term),limit(20)))).docs})
 return <><header><div><small>Workspace</small><h1>Find a record</h1></div></header><section className="panel"><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setSource(String(f.get('source')));setTerm(String(f.get('name')).trim())}}><label>Register<select name="source">{modules.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label><label>Exact record name<input name="name" required/></label><button>Search</button></form><ErrorBox error={r.error}/>{term&&r.isFetching&&<p>Searching…</p>}{r.data?.map(x=><p key={x.id}>{x.data().title} · {x.id} · {x.data().classId}</p>)}{r.data?.length===0&&<Empty text="No matching records."/>}</section></>
}
function RegisterRoute({p,ms}:{p:Profile,ms:Module[]}){const {id}=useParams(),m=ms.find(x=>x.id===id);return m?<Register key={m.id} p={p} m={m}/>:<Navigate to="/" replace/>}
function Shell({p}:{p:Profile}){
 const loc=useLocation(),[menu,setMenu]=useState(false)
 useEffect(()=>setMenu(false),[loc.pathname])
 const teaching=leads.includes(p.role)||p.role==='Teacher', reports=teaching||(family(p.role)&&p.students.length>0)
 const ms=catalog.filter(m=>access(p,m)!=='none'),canFee=leads.includes(p.role)||p.role==='Accountant'||(family(p.role)&&p.students.length>0)
 return <div className="shell"><aside className={menu?'open':''}><Brand/><nav><NavLink to="/"><LayoutDashboard/>Overview</NavLink><NavLink to="/search"><Search/>Find a record</NavLink>{teaching&&<NavLink to="/roll"><Users/>Class attendance</NavLink>}{reports&&<NavLink to="/reports"><GraduationCap/>Student reports</NavLink>}{leads.includes(p.role)&&<NavLink to="/audit"><BookOpen/>Audit history</NavLink>}<NavLink to="/notices"><Bell/>Notifications</NavLink>{canFee&&<NavLink to="/fees"><Landmark/>Fees and receipts</NavLink>}{Object.entries(group(ms)).map(([g,items])=><details key={g} open={items.some(m=>loc.pathname==='/register/'+m.id)||undefined}><summary><BookOpen size={17}/>{g}</summary>{items.map(m=><NavLink key={m.id} to={'/register/'+m.id}>{m.label}</NavLink>)}</details>)}{['School Admin','Super Admin'].includes(p.role)&&<NavLink to="/members"><Users/>Account access</NavLink>}<NavLink to="/account"><Settings/>My account</NavLink></nav><button className="signout" onClick={()=>signOut(auth)}><LogOut size={16}/> Sign out</button></aside><main><div className="top"><button className="mobile secondary" onClick={()=>setMenu(!menu)} aria-label="Toggle navigation"><Menu/></button><span><Users size={16}/> {p.schoolId}</span><div><NoticeMenu p={p}/><Link to="/account" className="avatar" aria-label="My account">{(p.name||p.role).slice(0,1)}</Link></div></div><div className="content"><Routes><Route path="/" element={<Dashboard p={p} modules={ms}/>}/><Route path="/register/:id" element={<RegisterRoute p={p} ms={ms}/>}/>{canFee&&<Route path="/fees" element={<Fees p={p}/>}/>}{teaching&&<Route path="/roll" element={<ClassAttendance p={p}/>}/>} {reports&&<Route path="/reports" element={<Reports p={p}/>}/>} {leads.includes(p.role)&&<Route path="/audit" element={<Audit p={p}/>}/>}<Route path="/notices" element={<Notices key={loc.search} p={p} initial={new URLSearchParams(loc.search).get('feed')||''}/>}/><Route path="/search" element={<GlobalSearch modules={ms} p={p}/>}/>{['School Admin','Super Admin'].includes(p.role)&&<Route path="/members" element={<Members p={p}/>}/>}<Route path="/account" element={<Account p={p}/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></div></main></div>
}
function App(){
 const [u,setU]=useState<User|null|undefined>(),[p,setP]=useState<Profile|null>(),[error,setError]=useState('')
 useEffect(()=>onAuthStateChanged(auth,user=>{client.clear();setP(undefined);setError('');setU(user)}),[])
 useEffect(()=>{if(!u)return;return onSnapshot(doc(db,'users',u.uid),snap=>{client.clear();const d=snap.data();setP(d?.active===true&&roles.includes(d.role)&&d.schoolId&&[d.students,d.classes].every(v=>Array.isArray(v)&&v.length<=30&&v.every(x=>typeof x==='string'))?{...d,uid:u.uid} as Profile:null)},e=>{setError(e.message);setP(null)})},[u])
 if(u===undefined||u&&p===undefined)return <main className="center">Opening school workspace…</main>
 if(!u)return <Login/>
 if(!p)return <main className="center"><h1>School access required</h1><p>Your school administrator must activate and assign your account.</p><ErrorBox error={error}/><button onClick={()=>signOut(auth)}>Sign out</button></main>
 return <Shell key={JSON.stringify(p)} p={p}/>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><BrowserRouter><App/></BrowserRouter></QueryClientProvider>)
