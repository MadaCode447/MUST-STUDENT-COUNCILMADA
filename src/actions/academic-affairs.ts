"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, requirePermission, clientIp } from "@/lib/auth";
import { notifyUsers } from "@/lib/notify";
import { fileFrom } from "@/lib/storage";
import { uploadAcademicFile } from "@/lib/academic-storage";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { go, randomCode } from "@/lib/utils";

const val=(fd:FormData,k:string)=>String(fd.get(k)??"").trim();
const statuses=["RECEIVED","UNDER_REVIEW","FOLLOW_UP","AWAITING_STUDENT","ESCALATED","RESOLVED","CLOSED"] as const;

async function nextReference(){
 const year=new Date().getFullYear(), id=`ACADEMIC-${year}`;
 const c=await db.academicCaseCounter.upsert({where:{id},create:{id,value:1},update:{value:{increment:1}}});
 return `MUST-ACA-${year}-${String(c.value).padStart(4,"0")}-${randomCode(3)}`;
}
async function upload(fd:FormData){
 const f=fileFrom(fd,"evidence");
 if(!f||f.size===0)return null;
 return uploadAcademicFile(f);
}
async function academicTeam(){
 return db.user.findMany({where:{role:{in:["ACADEMIC_AFFAIRS_DIRECTOR","SUPER_ADMIN"]},isActive:true},select:{id:true}});
}

export async function submitAcademicCaseAction(fd:FormData){
 const user=await requireUser();
 const settings=await db.academicSettings.findUnique({where:{id:"default"}});
 if(settings?.enabled===false)go("/academic-affairs",{error:"Academic Affairs reporting is temporarily unavailable. Please contact the SRC."});
 if(!rateLimit(`academic:u:${user.id}`,5,3600_000)||!rateLimit(`academic:ip:${await clientIp()}`,15,3600_000))
  go("/academic-affairs",{error:"Too many reports submitted recently. Please try again later."});
 const p=z.object({
  categoryId:z.string().min(1),moduleName:z.string().max(120).optional(),moduleCode:z.string().max(40).optional(),
  academicPeriod:z.string().max(80).optional(),examinationPeriod:z.string().max(100).optional(),
  description:z.string().trim().min(20).max(4000),
  firstNoticedAt:z.string().optional()
 }).safeParse({categoryId:val(fd,"categoryId"),moduleName:val(fd,"moduleName"),moduleCode:val(fd,"moduleCode"),academicPeriod:val(fd,"academicPeriod"),examinationPeriod:val(fd,"examinationPeriod"),description:val(fd,"description"),firstNoticedAt:val(fd,"firstNoticedAt")});
 if(!p.success)go("/academic-affairs",{error:p.error.issues[0]?.message??"Check the form."});
 const category=await db.academicCategory.findFirst({where:{id:p.data.categoryId,isActive:true}});
 if(!category)go("/academic-affairs",{error:"Choose an available academic issue category."});
 let evidenceUrl:string|null=null;
 try{evidenceUrl=await upload(fd);}catch(e){go("/academic-affairs",{error:e instanceof Error?e.message:"Unable to upload the attachment."});}
 const reference=await nextReference();
 const item=await db.academicCase.create({data:{
  reference,studentId:user.id,studentName:user.name,registrationNumber:user.regNumber??"Not provided",
  studentEmail:user.email,programme:user.programme,yearOfStudy:user.yearOfStudy,
  categoryId:category.id,categoryName:category.name,moduleName:p.data.moduleName||null,moduleCode:p.data.moduleCode||null,
  academicPeriod:p.data.academicPeriod||null,examinationPeriod:p.data.examinationPeriod||null,
  description:p.data.description,firstNoticedAt:p.data.firstNoticedAt?new Date(p.data.firstNoticedAt+"T00:00:00+02:00"):null,evidenceUrl,
  updates:{create:{authorId:user.id,kind:"SUBMITTED",message:"Academic report submitted.",visibleToStudent:true}}
 }});
 const team=await academicTeam();
 await notifyUsers([user.id],{title:"Academic report submitted",body:`Your report ${reference} has been submitted to Academic Affairs.`,link:`/my-academic-reports/${item.id}`}).catch(()=>{});
 await notifyUsers(team.map(x=>x.id),{title:"New Academic Affairs report",body:"A new student academic report is awaiting review.",link:"/admin/academic-affairs"}).catch(()=>{});
 await audit(user.id,"ACADEMIC_CASE_SUBMITTED","AcademicCase",item.id,{reference});
 go("/my-academic-reports",{ok:`Your report was submitted. Reference: ${reference}`});
}

export async function addAcademicStudentInfoAction(fd:FormData){
 const user=await requireUser(), id=val(fd,"id"), message=val(fd,"message");
 if(message.length<5||message.length>3000)go(`/my-academic-reports/${id}`,{error:"Please enter a message (5–3000 characters)."});
 const item=await db.academicCase.findFirst({where:{id,studentId:user.id}});
 if(!item)go("/my-academic-reports",{error:"Report not found."});
 let attachmentUrl:string|null=null;
 try{attachmentUrl=await upload(fd);}catch(e){go(`/my-academic-reports/${id}`,{error:e instanceof Error?e.message:"Upload failed."});}
 await db.academicCaseUpdate.create({data:{caseId:id,authorId:user.id,kind:"STUDENT_INFO",message,attachmentUrl,visibleToStudent:true}});
 const team=await academicTeam();
 await notifyUsers(team.map(x=>x.id),{title:"Student added information",body:"A student has added information to an academic case.",link:`/admin/academic-affairs/${id}`}).catch(()=>{});
 go(`/my-academic-reports/${id}`,{ok:"Your information has been added."});
}

export async function updateAcademicCaseAction(fd:FormData){
 const actor=await requirePermission("academic.respond"), id=val(fd,"id"), message=val(fd,"message"), status=val(fd,"status");
 const item=await db.academicCase.findUnique({where:{id}});
 if(!item||(actor.role==="ACADEMIC_AFFAIRS_OFFICER"&&item.assignedToId!==actor.id))go("/admin/academic-affairs",{error:"Case not found or not assigned to you."});
 if(message.length<3||message.length>3000)go(`/admin/academic-affairs/${id}`,{error:"Enter a response or case note."});
 if(status&&!statuses.includes(status as typeof statuses[number]))go(`/admin/academic-affairs/${id}`,{error:"Invalid status."});
 const next=status?status as typeof statuses[number]:item.status;
 const isInternal=fd.get("internal")==="on";
 await db.$transaction(async tx=>{
  await tx.academicCase.update({where:{id},data:{status:next,resolvedAt:next==="RESOLVED"||next==="CLOSED"?new Date():null}});
  await tx.academicCaseUpdate.create({data:{caseId:id,authorId:actor.id,kind:status?"STATUS":"RESPONSE",message,visibleToStudent:!isInternal,fromStatus:item.status,toStatus:status?next:null}});
 });
 if(!isInternal||!!status)await notifyUsers([item.studentId],{title:"Update on your academic report",body:`There is an update to case ${item.reference}.`,link:`/my-academic-reports/${id}`}).catch(()=>{});
 await audit(actor.id,"ACADEMIC_CASE_UPDATED","AcademicCase",id,{status:next,internal:isInternal});
 go(`/admin/academic-affairs/${id}`,{ok:"Case update saved."});
}

export async function assignAcademicCaseAction(fd:FormData){
 const actor=await requirePermission("academic.assign"),id=val(fd,"id"),assigneeId=val(fd,"assigneeId");
 const item=await db.academicCase.findUnique({where:{id}});
 if(!item)go("/admin/academic-affairs",{error:"Case not found."});
 const assignee=assigneeId?await db.user.findFirst({where:{id:assigneeId,isActive:true,role:{in:["ACADEMIC_AFFAIRS_DIRECTOR","ACADEMIC_AFFAIRS_OFFICER","SUPER_ADMIN"]}}}):null;
 if(assigneeId&&!assignee)go(`/admin/academic-affairs/${id}`,{error:"Select an active Academic Affairs officer."});
 await db.academicCase.update({where:{id},data:{assignedToId:assignee?.id??null}});
 await db.academicCaseUpdate.create({data:{caseId:id,authorId:actor.id,kind:"ASSIGNED",message:assignee?`Assigned to ${assignee.name}.`:"Case unassigned.",visibleToStudent:false}});
 if(assignee)await notifyUsers([assignee.id],{title:"Academic case assigned to you",body:`Case ${item.reference} has been assigned to you.`,link:`/admin/academic-affairs/${id}`}).catch(()=>{});
 go(`/admin/academic-affairs/${id}`,{ok:"Case assignment updated."});
}

export async function addAcademicFollowUpAction(fd:FormData){
 const actor=await requirePermission("academic.respond"),id=val(fd,"id");
 const p=z.object({office:z.string().min(2).max(150),date:z.string().min(1),response:z.string().min(3).max(3000),action:z.string().min(2).max(2000),next:z.string().optional()})
 .safeParse({office:val(fd,"office"),date:val(fd,"date"),response:val(fd,"response"),action:val(fd,"action"),next:val(fd,"next")});
 if(!p.success)go(`/admin/academic-affairs/${id}`,{error:p.error.issues[0]?.message??"Check follow-up details."});
 const item=await db.academicCase.findUnique({where:{id}});
 if(!item||(actor.role==="ACADEMIC_AFFAIRS_OFFICER"&&item.assignedToId!==actor.id))go("/admin/academic-affairs",{error:"Case not found or not assigned to you."});
 await db.academicFollowUp.create({data:{caseId:id,officeContacted:p.data.office,followedUpAt:new Date(p.data.date+"T00:00:00+02:00"),response:p.data.response,actionTaken:p.data.action,nextFollowUpAt:p.data.next?new Date(p.data.next+"T00:00:00+02:00"):null,recordedById:actor.id}});
 await db.academicCaseUpdate.create({data:{caseId:id,authorId:actor.id,kind:"FOLLOW_UP",message:`Follow-up with ${p.data.office}: ${p.data.action}`,visibleToStudent:true}});
 await notifyUsers([item.studentId],{title:"Academic case follow-up recorded",body:`A follow-up was recorded for case ${item.reference}.`,link:`/my-academic-reports/${id}`}).catch(()=>{});
 go(`/admin/academic-affairs/${id}`,{ok:"University follow-up recorded."});
}

export async function saveAcademicCategoryAction(fd:FormData){
 const actor=await requirePermission("academic.manage"),id=val(fd,"id"),name=val(fd,"name");
 if(name.length<3||name.length>120)go("/admin/academic-affairs/settings",{error:"Category name must be 3–120 characters."});
 const existing=await db.academicCategory.findFirst({where:{name:{equals:name,mode:"insensitive"},...(id?{id:{not:id}}:{})}});
 if(existing)go("/admin/academic-affairs/settings",{error:"That category already exists."});
 if(id)await db.academicCategory.update({where:{id},data:{name,isActive:fd.get("isActive")==="on",sortOrder:Number(fd.get("sortOrder"))||100}});
 else await db.academicCategory.create({data:{name,sortOrder:Number(fd.get("sortOrder"))||100}});
 await audit(actor.id,"ACADEMIC_CATEGORY_SAVED","AcademicCategory",id||name);
 go("/admin/academic-affairs/settings",{ok:"Academic category saved."});
}
export async function setAcademicServiceAction(fd:FormData){
 const actor=await requirePermission("academic.manage"),enabled=fd.get("enabled")==="on";
 await db.academicSettings.upsert({where:{id:"default"},create:{id:"default",enabled},update:{enabled}});
 await audit(actor.id,"ACADEMIC_SERVICE_TOGGLED","AcademicSettings","default",{enabled});
 go("/admin/academic-affairs/settings",{ok:enabled?"Academic Affairs reporting is active.":"Academic Affairs reporting has been paused."});
}
