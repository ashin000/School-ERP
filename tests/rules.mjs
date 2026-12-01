import {before,after,test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing'
import {doc,setDoc,getDoc,getDocs,collection,query,where,updateDoc,deleteDoc,writeBatch,serverTimestamp} from 'firebase/firestore'
let env
const db=id=>env.authenticatedContext(id).firestore()
const ref=(d,path)=>doc(d,'schools/a/'+path)
before(async()=>{
 env=await initializeTestEnvironment({projectId:'demo-school-erp',firestore:{rules:await readFile('firestore.rules','utf8')}})
 await env.withSecurityRulesDisabled(async c=>{
 const d=c.firestore()
 for(const [id,role,schoolId,active] of [['admin','School Admin','a',true],['other','School Admin','b',true],['parent','Parent','a',true],['teacher','Teacher','a',true],['inactive','School Admin','a',false]]){
 await setDoc(doc(d,'users',id),{role,schoolId,active,classes:['C1'],students:['S1']})
 }
 for(const id of ['S1','S2'])await setDoc(ref(d,'students/'+id),{studentId:id,classId:'C1'})
 })
})
after(async()=>{await env?.cleanup()})
test('school, account, guardian and query isolation',async()=>{
 for(const id of ['other','inactive'])await assertFails(getDoc(ref(db(id),'students/S1')))
 const d=db('parent')
 await assertSucceeds(getDoc(ref(d,'students/S1')))
 await assertFails(getDoc(ref(d,'students/S2')))
 await assertFails(getDocs(collection(d,'schools/a/students')))
 await assertSucceeds(getDocs(query(collection(d,'schools/a/students'),where('studentId','in',['S1']))))
 await assertFails(updateDoc(doc(d,'users/parent'),{role:'School Admin'}))
})
test('teacher writes require assigned class and an atomic audit record',async()=>{
 const d=db('teacher')
 function write(id,cls,audit){
 const b=writeBatch(d)
 b.set(ref(d,'attendance/2026-12-01_S1'),{title:'Attendance',owner:'teacher',studentId:'S1',classId:cls,actor:'teacher',updated:serverTimestamp(),revision:id,fields:{Date:'2026-12-01',Status:'Present','Correction reason':''}})
 if(audit)b.set(ref(d,'audit/'+id),{module:'attendance',recordId:'2026-12-01_S1',actor:'teacher',at:serverTimestamp()})
 return b.commit()
 }
 await assertFails(write('bad','C2',true));await assertFails(write('missing','C1',false));await assertSucceeds(write('valid','C1',true))
 await assertFails(deleteDoc(ref(d,'audit/valid')))
})
test('receipt and balance move together and cannot be replayed',async()=>{
 const d=db('admin'),fee=ref(d,'fees/F')
 await assertSucceeds(setDoc(fee,{title:'Tuition',studentId:'S1',total:15000,paid:0,last:'',at:serverTimestamp(),actor:'admin'}))
 await assertFails(updateDoc(fee,{paid:100,last:'R',at:serverTimestamp()}))
 function pay(id,total,amount){
 const b=writeBatch(d)
 b.set(ref(d,'payments/'+id),{feeId:'F',studentId:'S1',amount,method:'Cash',at:serverTimestamp(),actor:'admin'})
 b.update(fee,{paid:total,last:id,at:serverTimestamp()});return b.commit()
 }
 await assertSucceeds(pay('R',5000,5000))
 await assertFails(pay('R',10000,5000))
 await assertFails(pay('over',18000,13000))
 await assertFails(pay('mismatch',5100,200))
 await assertFails(deleteDoc(ref(d,'payments/R')))
})
test('feed audience and per-user read state',async()=>{
 const a=db('admin'),p=db('parent')
 for(const feed of ['school','user_parent','role_Parent','class_C1','class_C2','user_admin']){
 await assertSucceeds(setDoc(ref(a,'feeds/'+feed+'/notices/n'),{title:'Welcome',body:'Hello',category:'Event',actor:'admin',at:serverTimestamp()}))
 const promise=getDoc(ref(p,'feeds/'+feed+'/notices/n'))
 await (['class_C2','user_admin'].includes(feed)?assertFails(promise):assertSucceeds(promise))
 }
 await assertSucceeds(setDoc(ref(p,'inboxes/parent/feeds/school/read/n'),{at:serverTimestamp()}))
 await assertFails(setDoc(ref(p,'inboxes/parent/feeds/school/read/unknown'),{at:serverTimestamp()}))
 await assertFails(deleteDoc(ref(a,'inboxes/parent/feeds/school/read/n')))
})
test('bounded scope for membership administration and mandatory membership history',async()=>{
 const d=db('admin'),u=doc(d,'users','new-user')
 function assign(role,schoolId='a',audit=true){
 const b=writeBatch(d),revision=role.replaceAll(' ','')+schoolId
 b.set(u,{role,schoolId,name:'New member',active:true,students:['S1'],classes:['C1'],revision})
 if(audit)b.set(doc(d,'schools',schoolId,'membershipHistory',revision),{uid:'new-user',at:serverTimestamp(),actor:'admin'})
 return b.commit()
 }
 await assertFails(assign('Super Admin'));await assertFails(assign('Teacher','b'));await assertFails(assign('Student','a',false));await assertSucceeds(assign('Student'))
 await assertFails(updateDoc(doc(d,'users/admin'),{role:'Super Admin'}))
})
test('timetable atomically claims class, teacher and room slots',async()=>{
 const d=db('admin')
 function schedule(id,cls,teacher,room,locks=true){
 const b=writeBatch(d),f={Weekday:'Monday',Period:'1','Teacher ID':teacher,Room:room,Subject:'Maths'}
 b.set(ref(d,'timetable/'+id),{title:'Maths',owner:'admin',actor:'admin',updated:serverTimestamp(),revision:id,studentId:'',classId:cls,fields:f})
 b.set(ref(d,'audit/'+id),{module:'timetable',recordId:id,actor:'admin',at:serverTimestamp()})
 if(locks)for(const [kind,value] of [['teacher',teacher],['room',room],['class',cls]])b.set(ref(d,'scheduleLocks/'+kind+'_Monday_1_'+value),{record:id})
 return b.commit()
 }
 await assertFails(schedule('missing-lock','C1','T1','R1',false))
 await assertSucceeds(schedule('period-a','C1','T1','R1'))
 await assertFails(schedule('period-b','C2','T1','R2'))
 await assertFails(schedule('period-c','C2','T2','R1'))
 await assertFails(schedule('period-d','C1','T2','R2'))
})
