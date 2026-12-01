// Each register declares its business fields, responsible staff and portal visibility.
// Fields use label:type or label:choice|choice notation.
export const roles=['Super Admin','School Admin','Principal','Vice Principal','Teacher','Accountant','Librarian','Transport Manager','Hostel Warden','Student','Parent','Receptionist','Other School Staff']
export const leads=roles.slice(0,4)
const academic=['Teacher'], reception=['Receptionist'], finance=['Accountant']
const rows=[
 ['students','Students','Admissions',reception,'student','Admission number,Section,Roll number,Date of birth:date,Guardian,Emergency contact,Address,Status:Enrolled|Transferred|Withdrawn|Alumni'],
 ['admissions','Admission enquiries','Admissions',reception,'private','Guardian,Contact,Previous school,Application date:date,Status:Enquiry|Applied|Approved|Declined'],
 ['classes','Classes and sections','Academics',[],'school','Academic year,Section,Class teacher,Room'],
 ['subjects','Subjects and syllabus','Academics',academic,'class','Subject code,Semester,Teacher,Curriculum,Grading scheme'],
 ['attendance','Student attendance','Academics',academic,'student','Date:date,Status:Present|Absent|Late|Half-day|Leave,Correction reason'],
 ['staffAttendance','Staff attendance','Management',[],'private','Employee ID,Date:date,Status:Present|Absent|Late|Half-day|Leave'],
 ['exams','Exam schedule','Academics',academic,'class','Subject,Date:date,Time:time,Room,Category'],
 ['marks','Exam results','Academics',academic,'student','Exam,Subject,Obtained marks:number,Maximum marks:number,Teacher remarks'],
 ['timetable','Timetable','Academics',[],'class','Weekday:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday,Period:1|2|3|4|5|6|7|8,Teacher ID,Room,Subject'],
 ['assignments','Homework','Academics',academic,'class','Subject,Due date:date,Instructions'],
 ['submissions','Submissions','Academics',academic,'student','Assignment ID,Response,Feedback'],
 ['staff','Staff directory','Management',[],'private','Employee ID,Department,Designation,Joining date:date,Qualification,Contact,Status:Active|Transferred|Resigned|Retired'],
 ['leave','Leave requests','Management',[],'private','Employee ID,Leave type,From:date,Until:date,Status:Applied|Approved|Rejected'],
 ['payroll','Payroll register','Management',finance,'private','Employee ID,Pay month:month,Basic:number,Allowances:number,Deductions:number,Status:Draft|Approved|Paid'],
 ['reviews','Performance reviews','Management',[],'private','Employee ID,Reviewer,Date:date,Evaluation,Training'],
 ['recruitment','Recruitment','Management',[],'private','Vacancy,Candidate,Interview date:date,Status:Applied|Interview|Offer|Joined|Closed'],
 ['departments','Departments','Management',[],'private','Department head,Responsibilities'],
 ['meetings','Meetings and policies','Management',[],'private','Type:Meeting|Policy|Task,Date:date,Minutes or policy,Responsible person'],
 ['expenses','Expense ledger','Finance',finance,'private','Category,Date:date,Amount:number,Supplier,Status:Pending|Approved|Paid'],
 ['budgets','Budgets and income','Finance',finance,'private','Type:Budget|Income,Category,Period,Amount:number'],
 ['books','Library catalogue','Operations',['Librarian'],'school','ISBN,Author,Category,Shelf,Copy ID'],
 ['loans','Library circulation','Operations',['Librarian'],'student','Copy ID,Issue date:date,Due date:date,Status:Reserved|Issued|Renewed|Returned,Fine:number'],
 ['vehicles','Vehicles and routes','Operations',['Transport Manager'],'private','Registration,Driver,Contact,Route,Stops,Maintenance date:date'],
 ['transport','Transport allocations','Operations',['Transport Manager'],'student','Route,Stop,Vehicle,Start date:date'],
 ['rooms','Hostel rooms','Operations',['Hostel Warden'],'private','Building,Room,Capacity:number'],
 ['hostel','Hostel allocations','Operations',['Hostel Warden'],'student','Building,Room,From:date,Until:date,Status:Allocated|Vacated'],
 ['visitors','Hostel visitors','Operations',['Hostel Warden'],'private','Visitor,Student ID,Date:date,Purpose'],
 ['inventory','Inventory','Operations',[],'private','Category,Supplier,Quantity:number,Reorder level:number,Location'],
 ['certificates','Certificates','Student services',reception,'student','Type:Bonafide|Transfer|Conduct|Study|Character,Date:date,Certificate text'],
 ['documents','Document register','Student services',reception,'student','Document type,Physical file reference,Expiry:date'],
 ['events','School calendar','Student services',[],'school','Category:Event|Holiday|Meeting,Date:date,Venue,Details'],
 ['complaints','Complaints','Student services',[],'own','Category,Description,Status:Open|Assigned|Resolved,Resolution'],
 ['settings','School settings','Management',[],'private','School name,Address,Contact,Academic year,Timezone']
]
export const catalog=rows.map(([id,label,group,staff,scope,fields])=>({id,label,group,staff,scope,fields:fields.split(',').map(f=>{const [name,type='text']=f.split(':');return {name,type}})}))
export const manages=(role,m)=>leads.includes(role)||m.staff.includes(role)
export const family=r=>r==='Student'||r==='Parent'
export function access(p,m){
 if(manages(p.role,m)){
   if(p.role==='Teacher' && !p.classes.length) return 'none'
   return p.role==='Teacher'?'class':'all'
 }
 if(m.id==='students'&&p.role==='Teacher'&&p.classes.length)return 'class'
 if(m.scope==='school')return 'all'
 if(m.scope==='own'||(m.id==='leave'&&!family(p.role)))return 'own'
 if(m.scope==='class' && p.classes.length)return 'class'
 if(m.scope==='student' && family(p.role) && p.students.length)return 'student'
 return 'none'
}
