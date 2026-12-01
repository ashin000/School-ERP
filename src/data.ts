import {collection,doc,query,where,limit,startAfter,getDocs,getCountFromServer,runTransaction,serverTimestamp, type QueryConstraint,type QueryDocumentSnapshot} from 'firebase/firestore'
import {db} from './firebase'
import {catalog, access} from './catalog.mjs'
export type Module=typeof catalog[number]
export type Profile={uid:string;schoolId:string;role:string;name:string;classes:string[];students:string[];active:boolean}
export const register=(p:Profile,id:string)=>collection(db,'schools',p.schoolId,id)
export function scope(p:Profile,m:Module):QueryConstraint[]{
 const mode=access(p,m)
 if(mode==='none')throw Error('This register is restricted.')
 if(mode==='own')return [where('owner','==',p.uid)]
 if(mode==='class')return [where('classId','in',p.classes)]
 if(mode==='student')return [where('studentId','in',p.students)]
 return []
}
export async function page(p:Profile,id:string,constraints:QueryConstraint[],cursor?:QueryDocumentSnapshot){
 return (await getDocs(query(register(p,id),...constraints,...(cursor?[startAfter(cursor)]:[]),limit(21)))).docs
}
export async function count(p:Profile,id:string,constraints:QueryConstraint[]){
 return (await getCountFromServer(query(register(p,id),...constraints))).data().count
}
export async function save(p:Profile,m:Module,values:Record<string,unknown>,old?:QueryDocumentSnapshot){
 const fields=values.fields as Record<string,string>
 const attendanceId=fields.Date+'_'+values.studentId
 if(m.id==='attendance'&&(!/^\d{4}-\d{2}-\d{2}$/.test(fields.Date)||!/^[A-Za-z0-9-]{1,80}$/.test(String(values.studentId))))throw Error('Daily attendance requires a date and a student ID using letters, digits or hyphens.')
 if(m.id==='students'&&!/^[A-Za-z0-9-]{1,80}$/.test(String(values.studentId)))throw Error('Use letters, digits and hyphens for the student ID.')
 const ref=old?.ref || (m.id==='students'?doc(register(p,m.id),String(values.studentId)):m.id==='attendance'?doc(register(p,m.id),attendanceId):doc(register(p,m.id)))
 const slots=(d:Record<string,any>)=>['room_'+d.fields.Room,'class_'+d.classId,'teacher_'+d.fields['Teacher ID']].map(key=>key.replace('_','_'+d.fields.Weekday+'_'+d.fields.Period+'_'))
 if(m.id==='timetable'&&![values.classId,fields.Room,fields['Teacher ID']].every(v=>/^[A-Za-z0-9-]{1,60}$/.test(String(v))))throw Error('Use letters, digits and hyphens for class, room and teacher IDs.')
 const audit=doc(register(p,'audit'))
 await runTransaction(db,async tx=>{
  if(old && (await tx.get(ref)).data()?.revision!==old.data().revision)throw Error('Another user changed this record. Refresh before editing.')
  if(!old&&['students','attendance'].includes(m.id)&&(await tx.get(ref)).exists())throw Error('This record already exists. Edit the existing entry.')
  if(m.id==='timetable'){
   const prior=old?slots(old.data()):[],next=slots(values)
   for(const key of next.filter(k=>!prior.includes(k)))tx.set(doc(register(p,'scheduleLocks'),key),{record:ref.id})
   for(const key of prior.filter(k=>!next.includes(k)))tx.delete(doc(register(p,'scheduleLocks'),key))
  }
  tx.set(ref,{...values,revision:audit.id,actor:p.uid,owner:old?.data().owner || p.uid,updated:serverTimestamp()})
  tx.set(audit,{module:m.id,recordId:ref.id,actor:p.uid,at:serverTimestamp()})
 })
}
export const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100)
export function amount(value:string){
 if(!/^\d+(\.\d{1,2})?$/.test(value))throw Error('Enter a positive amount with up to two decimal places.')
 const n=Math.round(Number(value)*100)
 if(n<=0 || n>10000000000)throw Error('Amount is outside the supported range.')
 return n
}
