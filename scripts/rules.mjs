import {writeFileSync} from 'node:fs'
import {catalog,roles} from '../src/catalog.mjs'
const q=JSON.stringify
let rules=`rules_version = '2';
service cloud.firestore {
 match /databases/{database}/documents {
  function uid(){return request.auth.uid;}
  function profile(){return get(/databases/$(database)/documents/users/$(uid())).data;}
  function member(s){return request.auth != null && profile().active == true && profile().schoolId == s;}
  function lead(){return profile().role in ['Super Admin','School Admin','Principal','Vice Principal'];}
  function money(){return lead() || profile().role == 'Accountant';}
  function family(){return profile().role in ['Student','Parent'];}
  function short(v){return v is string && v.size() > 0 && v.size() <= 160;}
  function admin(s){return member(s) && profile().role in ['School Admin','Super Admin'];}
  match /users/{u} {
   function assignable(role){return role in ${q(roles.filter(r=>!['Super Admin','School Admin'].includes(r)))};}
   function profileValid(d){
    let a=getAfter(/databases/$(database)/documents/schools/$(d.schoolId)/membershipHistory/$(d.revision)).data;
    return d.keys().hasOnly(['role','schoolId','name','active','students','classes','revision']) && admin(d.schoolId) && uid()!=u && short(d.name) && d.active is bool && assignable(d.role) && d.classes is list && d.classes.size()<=30 && d.students is list && d.students.size()<=30 && a.uid==u && a.actor==uid() && a.at==request.time;
   }
   allow get: if request.auth!=null && (u==uid() || admin(resource.data.schoolId));
   allow list: if admin(resource.data.schoolId);
   allow create: if profileValid(request.resource.data);
   allow update: if assignable(resource.data.role) && resource.data.schoolId==request.resource.data.schoolId && profileValid(request.resource.data) && request.resource.data.revision!=resource.data.get('revision','');
  }
  match /schools/{s} {
   match /membershipHistory/{id} {
    allow read: if admin(s);
    allow create: if admin(s) && request.resource.data.keys().hasOnly(['actor','at','uid']) && request.resource.data.actor==uid() && request.resource.data.at==request.time && getAfter(/databases/$(database)/documents/users/$(request.resource.data.uid)).data.revision==id && getAfter(/databases/$(database)/documents/users/$(request.resource.data.uid)).data.schoolId==s;
   }
   function slot(d,kind,value){return kind+'_'+d.fields.Weekday+'_'+d.fields.Period+'_'+value;}
   function held(d,id,kind,value){return value.matches('[A-Za-z0-9-]{1,60}') && getAfter(/databases/$(database)/documents/schools/$(s)/scheduleLocks/$(slot(d,kind,value))).data.record==id;}
   match /scheduleLocks/{key}{
    function linked(id){
     let d=getAfter(/databases/$(database)/documents/schools/$(s)/timetable/$(id)).data;
     return key in [slot(d,'room',d.fields.Room),slot(d,'class',d.classId),slot(d,'teacher',d.fields['Teacher ID'])];
    }
    allow read: if member(s) && lead();
    allow create: if member(s) && lead() && request.resource.data.keys().hasOnly(['record']) && linked(request.resource.data.record);
    allow delete: if member(s) && lead() && !linked(resource.data.record);
   }
   function audience(a){return a=='school' || a=='user_'+uid() || a=='role_'+profile().role || (a.matches('class_.+') && a.replace('^class_', '') in profile().classes);}
   function revision(m,id,d){
    let a=getAfter(/databases/$(database)/documents/schools/$(s)/audit/$(d.revision)).data;
    return d.actor==uid() && d.updated==request.time && a.at==request.time && a.actor==uid() && a.module==m && a.recordId==id;
   }
   match /audit/{rev} {
    allow read: if member(s) && lead();
    allow create: if member(s) && request.resource.data.keys().hasOnly(['module','recordId','at','actor']) && request.resource.data.at==request.time && request.resource.data.actor==uid() &&
     getAfter(/databases/$(database)/documents/schools/$(s)/$(request.resource.data.module)/$(request.resource.data.recordId)).data.revision==rev;
   }
   match /feeds/{a}/notices/{id} {
    allow read: if member(s) && (audience(a) || lead());
    allow create: if member(s) && lead() && request.resource.data.keys().hasOnly(['title','body','category','at','actor']) && short(request.resource.data.title) && short(request.resource.data.category) && request.resource.data.body is string && request.resource.data.body.size()<=3000 && request.resource.data.actor==uid() && request.resource.data.at==request.time;
   }
   match /inboxes/{u}/feeds/{a}/read/{id} {
    allow read,delete: if member(s) && u==uid() && audience(a);
    allow create: if member(s) && u==uid() && audience(a) && request.resource.data.keys().hasOnly(['at']) && request.resource.data.at==request.time && exists(/databases/$(database)/documents/schools/$(s)/feeds/$(a)/notices/$(id));
   }
   match /fees/{id} {
    function validFee(d){return d.keys().hasOnly(['title','studentId','total','paid','last','actor','at']) && short(d.title) && short(d.studentId) && d.total is int && d.total>0 && d.total<=10000000000 && d.paid is int && d.actor==uid() && d.at==request.time;}
    allow read: if member(s) && (money() || (family() && resource.data.studentId in profile().students));
    allow create: if member(s) && money() && validFee(request.resource.data) && request.resource.data.paid==0 && request.resource.data.last=='';
    allow update: if member(s) && money() && validFee(request.resource.data) && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['paid','last','actor','at']) && request.resource.data.paid>resource.data.paid && request.resource.data.paid<=resource.data.total && !exists(/databases/$(database)/documents/schools/$(s)/payments/$(request.resource.data.last)) && getAfter(/databases/$(database)/documents/schools/$(s)/payments/$(request.resource.data.last)).data.feeId==id && getAfter(/databases/$(database)/documents/schools/$(s)/payments/$(request.resource.data.last)).data.amount==request.resource.data.paid-resource.data.paid;
   }
   match /payments/{id} {
    allow read: if member(s) && (money() || (family() && resource.data.studentId in profile().students));
    allow create: if member(s) && money() && paymentValid();
    function paymentValid(){
     let d=request.resource.data;
     let before=get(/databases/$(database)/documents/schools/$(s)/fees/$(d.feeId)).data;
     let after=getAfter(/databases/$(database)/documents/schools/$(s)/fees/$(d.feeId)).data;
     return d.keys().hasOnly(['feeId','studentId','amount','method','actor','at']) && d.method in ['Cash','UPI','Bank transfer','Card','Other'] && id.matches('[A-Za-z0-9_-]{1,80}') && d.amount is int && d.amount>0 && d.actor==uid() && d.at==request.time && d.studentId==before.studentId && after.last==id && after.paid-before.paid==d.amount;
    }
   }
`
for(const m of catalog){
 const manager=m.staff.length?'(lead() || profile().role in '+q(m.staff)+')':'lead()'
 const write=d=>manager+' && (profile().role != "Teacher" || '+d+'.classId in profile().classes)'
 const extra={school:'true',student:'(family() && resource.data.studentId in profile().students)',class:'resource.data.classId in profile().classes',own:'resource.data.owner==uid()',private:'false'}[m.scope]
 const ownCreate=m.id==='leave'?' || (!family() && d.fields.Status=="Applied" && d.fields["Employee ID"]==uid())':m.id==='complaints'?' || (d.fields.Status=="Open" && d.fields.Resolution=="")':m.id==='submissions'?' || (profile().role=="Student" && d.studentId in profile().students && d.classId in profile().classes && d.fields.Feedback=="")':''
 const checks=m.fields.map(f=>{let v='d.fields['+q(f.name)+']';return f.type.includes('|')?v+' in '+q(f.type.split('|')):f.type==='number'?'('+v+' is number && '+v+'>=0 && '+v+'<=1000000000)':v+' is string && '+v+'.size()<=2000'}).join(' && ')
 rules+=`   match /${m.id}/{id} {
    function valid(d){return d.keys().hasOnly(['title','classId','studentId','owner','actor','updated','revision','fields']) && short(d.title) && d.classId is string && d.studentId is string && d.fields.keys().hasOnly(${q(m.fields.map(f=>f.name))}) && ${checks} && revision('${m.id}',id,d)${m.id==='students'?" && id==d.studentId && d.studentId.matches('[A-Za-z0-9-]{1,80}')":''}${['attendance','marks','submissions'].includes(m.id)?" && get(/databases/$(database)/documents/schools/$(s)/students/$(d.studentId)).data.classId==d.classId":''}${m.id==='timetable'?" && held(d,id,'teacher',d.fields['Teacher ID']) && held(d,id,'room',d.fields.Room) && held(d,id,'class',d.classId)":''}${m.id==='attendance'?" && d.studentId.matches('[A-Za-z0-9-]{1,80}') && id==d.fields.Date+'_'+d.studentId && d.fields.Date.matches('[0-9]{4}-[0-9]{2}-[0-9]{2}')":''}${m.id==='marks'?' && d.fields["Maximum marks"]>0 && d.fields["Obtained marks"]<=d.fields["Maximum marks"]':''};}
    function createAllowed(d){return (${write('d')})${ownCreate};}
    ${m.id==='attendance'?"allow get: if member(s) && profile().role=='Teacher' && !exists(/databases/$(database)/documents/schools/$(s)/attendance/$(id));":''}
    allow read: if member(s) && ((${write('resource.data')}) || ${extra}${m.id==='students'?' || (profile().role=="Teacher" && resource.data.classId in profile().classes)':''}${m.id==='leave'?' || resource.data.owner==uid()':''});
    allow create: if member(s) && request.resource.data.owner==uid() && createAllowed(request.resource.data) && valid(request.resource.data);
    allow update: if member(s) && (${write('resource.data')}) && (${write('request.resource.data')}) && request.resource.data.owner==resource.data.owner && request.resource.data.revision!=resource.data.revision && valid(request.resource.data);
   }
`
}
writeFileSync('firestore.rules',rules+'  }\n }\n}\n')
