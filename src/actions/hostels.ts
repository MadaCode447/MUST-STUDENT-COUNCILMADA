"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notifyUsers } from "@/lib/notify";
import { go } from "@/lib/utils";
import { uploadFile, uploadPrivateHostelEvidence } from "@/lib/storage";

const s = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const nullable = (value: string) => value || null;

const hostelSchema = z.object({
  name: z.string().min(3).max(120),
  description: z.string().max(2500),
  location: z.string().min(2).max(160),
  distanceKm: z.number().finite().min(0).max(500).nullable(),
  contactName: z.string().max(120),
  contactPhone: z.string().max(40),
  contactEmail: z.string().email().or(z.literal("")),
  monthlyRentMin: z.number().finite().min(0).nullable(),
  monthlyRentMax: z.number().finite().min(0).nullable(),
  paymentArrangement: z.string().max(500),
  roomTypes: z.array(z.string().min(1).max(80)).max(20),
  facilities: z.array(z.string().min(1).max(80)).max(40),
  waterAvailable: z.boolean().nullable(),
  electricityAvailable: z.boolean().nullable(),
  internetAvailable: z.boolean().nullable(),
  securityDetails: z.string().max(1200),
  sanitationDetails: z.string().max(1200),
});

function optionalNumber(fd: FormData, key: string) {
  const raw = s(fd, key);
  return raw === "" ? null : Number(raw);
}
function triState(fd: FormData, key: string): boolean | null {
  const raw = s(fd, key);
  return raw === "yes" ? true : raw === "no" ? false : null;
}

export async function registerHostelAction(fd: FormData) {
  const user = await requirePermission("hostel.register");
  const parsed = hostelSchema.safeParse({
    name: s(fd, "name"), description: s(fd, "description"), location: s(fd, "location"),
    distanceKm: optionalNumber(fd, "distanceKm"),
    contactName: s(fd, "contactName"), contactPhone: s(fd, "contactPhone"), contactEmail: s(fd, "contactEmail"),
    monthlyRentMin: optionalNumber(fd, "monthlyRentMin"), monthlyRentMax: optionalNumber(fd, "monthlyRentMax"),
    paymentArrangement: s(fd, "paymentArrangement"),
    roomTypes: s(fd, "roomTypes").split(",").map((v) => v.trim()).filter(Boolean), facilities: s(fd, "facilities").split(",").map((v) => v.trim()).filter(Boolean),
    waterAvailable: triState(fd, "waterAvailable"), electricityAvailable: triState(fd, "electricityAvailable"),
    internetAvailable: triState(fd, "internetAvailable"), securityDetails: s(fd, "securityDetails"),
    sanitationDetails: s(fd, "sanitationDetails"),
  });
  if (!parsed.success) go("/admin/hostels", { error: parsed.error.issues[0]?.message ?? "Check the hostel details." });
  const d = parsed.data;
  if (d.monthlyRentMin !== null && d.monthlyRentMax !== null && d.monthlyRentMax < d.monthlyRentMin) {
    go("/admin/hostels", { error: "Maximum rent cannot be lower than minimum rent." });
  }
  const photoFiles = fd.getAll("photos").filter((value): value is File => value instanceof File && value.size > 0);
  if (photoFiles.length > 6) go("/admin/hostels", { error: "Upload no more than six hostel photos." });
  let photoUrls: string[] = [];
  try {
    photoUrls = (await Promise.all(photoFiles.map((file) => uploadFile(file, "image")))).filter((url): url is string => !!url);
  } catch (error) {
    go("/admin/hostels", { error: error instanceof Error ? error.message : "Hostel photos could not be uploaded." });
  }
  const hostel = await db.hostel.create({
    data: {
      ...d, photoUrls,
      contactName: nullable(d.contactName), contactPhone: nullable(d.contactPhone),
      contactEmail: nullable(d.contactEmail), submittedById: user.id,
      status: "PENDING_VERIFICATION", contactApproved: false,
    },
  });
  await audit(user.id, "HOSTEL_REGISTERED", "Hostel", hostel.id, { name: hostel.name, location: hostel.location });
  const reviewers = await db.user.findMany({ where: { isActive: true, role: "SUPER_ADMIN" }, select: { id: true } });
  await notifyUsers(reviewers.map((r) => r.id), {
    title: "Hostel submitted for verification",
    body: "A hostel registration is awaiting review in the SRC Hostel Assessment dashboard.",
    link: "/admin/hostels",
  }).catch(() => {});
  go("/admin/hostels", { ok: "Hostel submitted. It will not appear publicly until it has been reviewed and published." });
}

export async function publishHostelAction(fd: FormData) {
  const user = await requirePermission("hostel.publish");
  const id = s(fd, "id");
  const hostel = await db.hostel.findUnique({ where: { id } });
  if (!hostel) go("/admin/hostels", { error: "Hostel not found." });
  if (hostel.status === "SUSPENDED" || hostel.status === "ARCHIVED") go("/admin/hostels", { error: "A suspended or archived hostel cannot be published." });
  const feePayment = await db.hostelRegistrationPayment.findFirst({ where: { hostelId: id }, orderBy: { createdAt: "desc" } });
  if (feePayment && feePayment.status !== "PAID") go("/admin/hostels", { error: "The hostel registration fee must be verified before publication." });
  await db.hostel.update({ where: { id }, data: { status: "ACTIVE", contactApproved: fd.get("approveContact") === "on" } });
  await audit(user.id, "HOSTEL_PUBLISHED", "Hostel", id, { previousStatus: hostel.status });
  go("/admin/hostels", { ok: "Hostel is now visible in the public directory." });
}


const scoreKeys = ["security","cleanliness","water","electricity","bathrooms","roomCondition","internet","affordability","management","recommend"] as const;
function scoreForm(fd: FormData, key: string, max: number) {
  const value = Number(s(fd, key));
  return Number.isInteger(value) && value >= 1 && value <= max ? value : null;
}

export async function submitHostelSurveyAction(fd: FormData) {
  const user = await (await import("@/lib/auth")).requireUser();
  if (user.role !== "STUDENT") go("/hostels", { error: "Only student accounts can submit hostel surveys." });
  const periodId = s(fd, "periodId");
  const period = await db.hostelSurveyPeriod.findUnique({ where: { id: periodId }, include: { hostel: true } });
  if (!period || period.hostel.status !== "ACTIVE" || period.status !== "OPEN" || period.opensAt > new Date() || period.closesAt < new Date()) {
    go("/hostels", { error: "This student survey is not currently open." });
  }
  const values = Object.fromEntries(scoreKeys.map((key) => [key, scoreForm(fd, key, 5)])) as Record<(typeof scoreKeys)[number], number | null>;
  if (scoreKeys.some((key) => values[key] === null)) go(`/hostels/${period.hostelId}`, { error: "Please answer every rating question from 1 to 5." });
  const feedback = s(fd, "feedback");
  if (feedback.length > 1200) go(`/hostels/${period.hostelId}`, { error: "Keep feedback under 1,200 characters." });
  // Pass every required Prisma rating field explicitly. The form validation above
  // guarantees each value is a number from 1 to 5.
  const ratings = {
    security: values.security as number,
    cleanliness: values.cleanliness as number,
    water: values.water as number,
    electricity: values.electricity as number,
    bathrooms: values.bathrooms as number,
    roomCondition: values.roomCondition as number,
    internet: values.internet as number,
    affordability: values.affordability as number,
    management: values.management as number,
    recommend: values.recommend as number,
  };
  await db.hostelSurveyResponse.upsert({
    where: { periodId_studentId: { periodId, studentId: user.id } },
    create: { periodId, studentId: user.id, security: ratings.security, cleanliness: ratings.cleanliness, water: ratings.water, electricity: ratings.electricity, bathrooms: ratings.bathrooms, roomCondition: ratings.roomCondition, internet: ratings.internet, affordability: ratings.affordability, management: ratings.management, recommend: ratings.recommend, feedback },
    update: { security: ratings.security, cleanliness: ratings.cleanliness, water: ratings.water, electricity: ratings.electricity, bathrooms: ratings.bathrooms, roomCondition: ratings.roomCondition, internet: ratings.internet, affordability: ratings.affordability, management: ratings.management, recommend: ratings.recommend, feedback, moderated: false },
  });
  await audit(user.id, "HOSTEL_SURVEY_RESPONSE_SAVED", "HostelSurveyPeriod", periodId, { hostelId: period.hostelId });
  go(`/hostels/${period.hostelId}`, { ok: "Your feedback has been saved privately. You can update it while the survey remains open." });
}

export async function submitHostelInspectionAction(fd: FormData) {
  const user = await (await import("@/lib/auth")).requirePermission("hostel.inspect");
  const hostelId = s(fd, "hostelId");
  const hostel = await db.hostel.findUnique({ where: { id: hostelId } });
  if (!hostel || hostel.status === "SUSPENDED" || hostel.status === "ARCHIVED") go("/admin/hostels", { error: "This hostel cannot currently be inspected." });
  const inspectedAt = new Date(s(fd, "inspectedAt"));
  if (Number.isNaN(inspectedAt.getTime()) || inspectedAt.getTime() > Date.now() + 86400000) go(`/admin/hostels/${hostelId}`, { error: "Enter a valid inspection date." });
  const scoreFields = {
    securityScore: scoreForm(fd,"securityScore",10), sanitationScore: scoreForm(fd,"sanitationScore",10),
    waterScore: scoreForm(fd,"waterScore",10), electricityScore: scoreForm(fd,"electricityScore",10),
    roomConditionScore: scoreForm(fd,"roomConditionScore",10), internetScore: scoreForm(fd,"internetScore",10),
    affordabilityScore: scoreForm(fd,"affordabilityScore",10), managementScore: scoreForm(fd,"managementScore",10),
  };
  if (Object.values(scoreFields).some(v=>v===null)) go(`/admin/hostels/${hostelId}`, { error: "All eight inspection scores must be between 1 and 10." });
  const scheduleId=s(fd,"scheduleId");
  const schedule=scheduleId?await db.hostelInspectionSchedule.findFirst({where:{id:scheduleId,hostelId,inspectorId:user.id,status:"SCHEDULED"}}):null;
  if(scheduleId&&!schedule) go(`/admin/hostels/${hostelId}`,{error:"The selected inspection schedule is invalid or is assigned to another officer."});
  const settings = await db.hostelSettings.findUnique({ where: { id: "default" } });
  const validUntil = new Date(inspectedAt);
  validUntil.setMonth(validUntil.getMonth() + (settings?.inspectionValidityMonths ?? 6));
  const evidenceFiles = fd.getAll("evidence").filter((value): value is File => value instanceof File && value.size > 0);
  if (evidenceFiles.length > 10) go(`/admin/hostels/${hostelId}`, { error: "Upload no more than ten inspection evidence files." });
  let evidenceUrls: string[] = [];
  try {
    evidenceUrls = await Promise.all(evidenceFiles.map(uploadPrivateHostelEvidence));
  } catch (error) {
    go(`/admin/hostels/${hostelId}`, { error: error instanceof Error ? error.message : "Private inspection evidence could not be uploaded." });
  }
  const inspection = await db.$transaction(async (tx) => {
    const created = await tx.hostelInspection.create({ data: {
      hostelId, inspectorId: user.id, inspectedAt, validUntil, scheduleId: schedule?.id ?? null,
      securityScore: scoreFields.securityScore as number,
      sanitationScore: scoreFields.sanitationScore as number,
      waterScore: scoreFields.waterScore as number,
      electricityScore: scoreFields.electricityScore as number,
      roomConditionScore: scoreFields.roomConditionScore as number,
      internetScore: scoreFields.internetScore as number,
      affordabilityScore: scoreFields.affordabilityScore as number,
      managementScore: scoreFields.managementScore as number,
      notes: s(fd,"notes").slice(0,3000), evidenceUrls,
      seriousSafetyConcern: fd.get("seriousSafetyConcern")==="on", status: "SUBMITTED",
    }});
    if(schedule) await tx.hostelInspectionSchedule.update({where:{id:schedule.id},data:{status:"COMPLETED"}});
    return created;
  });
  await audit(user.id,"HOSTEL_INSPECTION_SUBMITTED","HostelInspection",inspection.id,{hostelId});
  go(`/admin/hostels/${hostelId}`,{ok:"Inspection submitted for independent review. It is not public until approved."});
}

export async function approveHostelInspectionAction(fd: FormData) {
  const user = await (await import("@/lib/auth")).requirePermission("hostel.review");
  const id=s(fd,"inspectionId");
  const inspection=await db.hostelInspection.findUnique({where:{id}});
  if(!inspection || inspection.status!=="SUBMITTED") go("/admin/hostels",{error:"Only submitted inspections can be reviewed."});
  if(inspection.inspectorId===user.id) go(`/admin/hostels/${inspection.hostelId}`,{error:"The inspector cannot approve their own inspection. Ask another authorised reviewer."});
  await db.hostelInspection.update({where:{id},data:{status:"APPROVED",approvedById:user.id,approvedAt:new Date(),reviewNote:s(fd,"reviewNote").slice(0,1500)}});
  await audit(user.id,"HOSTEL_INSPECTION_APPROVED","HostelInspection",id,{hostelId:inspection.hostelId,seriousSafetyConcern:inspection.seriousSafetyConcern});
  go(`/admin/hostels/${inspection.hostelId}`,{ok:"Inspection approved. Its score can now contribute to the public guide."});
}

export async function createHostelSurveyPeriodAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.manage");
  const hostelId=s(fd,"hostelId");
  const hostel=await db.hostel.findUnique({where:{id:hostelId}});
  if(!hostel) go("/admin/hostels",{error:"Hostel not found."});
  const opensAt=new Date(`${s(fd,"opensAt")}:00+02:00`), closesAt=new Date(`${s(fd,"closesAt")}:00+02:00`);
  const settings=await db.hostelSettings.findUnique({where:{id:"default"}});
  const minResponses=Number(s(fd,"minResponses")||settings?.minSurveyResponses||5);
  if(Number.isNaN(opensAt.getTime())||Number.isNaN(closesAt.getTime())||closesAt<=opensAt||!Number.isInteger(minResponses)||minResponses<3||minResponses>500) {
    go(`/admin/hostels/${hostelId}`,{error:"Enter valid survey dates and a response threshold from 3 to 500."});
  }
  const period=await db.hostelSurveyPeriod.create({data:{hostelId,title:s(fd,"title").slice(0,120)||"Student hostel survey",opensAt,closesAt,minResponses,createdById:user.id,status:"OPEN"}});
  await audit(user.id,"HOSTEL_SURVEY_PERIOD_CREATED","HostelSurveyPeriod",period.id,{hostelId,minResponses});
  go(`/admin/hostels/${hostelId}`,{ok:"Student survey period created."});
}


export async function submitHostelComplaintAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requireUser();
  if(user.role!=="STUDENT") go("/hostels",{error:"Only student accounts can submit hostel safety reports."});
  const hostelId=s(fd,"hostelId");
  const hostel=await db.hostel.findFirst({where:{id:hostelId,status:"ACTIVE"}});
  if(!hostel) go("/hostels",{error:"That hostel is not available."});
  const category=s(fd,"category");
  const allowed=["SECURITY","ELECTRICAL_HAZARD","SANITATION","WATER","MISLEADING_INFORMATION","LANDLORD_CONDUCT","OTHER"];
  const description=s(fd,"description");
  if(!allowed.includes(category)||description.length<15||description.length>2000) go(`/hostels/${hostelId}`,{error:"Choose a report category and provide at least 15 characters of detail (maximum 2,000)."});
  const urgent=fd.get("urgent")==="on";
  const complaint=await db.hostelComplaint.create({data:{
    hostelId,reporterId:user.id,category,description,confidential:true,urgent,status:"RECEIVED",
  }});
  await audit(user.id,"HOSTEL_SAFETY_REPORT_SUBMITTED","HostelComplaint",complaint.id,{hostelId,category,urgent});
  const admins=await db.user.findMany({where:{isActive:true,OR:[{role:"SUPER_ADMIN"},{permissions:{has:"hostel.review"}}]},select:{id:true}});
  await notifyUsers(admins.map(a=>a.id),{
    title:urgent?"Urgent hostel safety report received":"Hostel report received",
    body:"A confidential student report requires review. Open the hostel administration dashboard.",
    link:`/admin/hostels/${hostelId}`,
  }).catch(()=>{});
  go(`/hostels/${hostelId}`,{ok:"Your confidential report has been sent to the authorised Council team."});
}


export async function updateHostelComplaintAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.review");
  const id=s(fd,"complaintId");
  const status=s(fd,"status");
  if(!["UNDER_REVIEW","ACTION_REQUIRED","RESOLVED","CLOSED"].includes(status)) go("/admin/hostels",{error:"Choose a valid complaint status."});
  const complaint=await db.hostelComplaint.findUnique({where:{id}});
  if(!complaint) go("/admin/hostels",{error:"Confidential report not found."});
  const resolutionNote=s(fd,"resolutionNote").slice(0,1500);
  await db.hostelComplaint.update({where:{id},data:{status:status as "UNDER_REVIEW"|"ACTION_REQUIRED"|"RESOLVED"|"CLOSED",assignedToId:user.id,resolutionNote}});
  await audit(user.id,"HOSTEL_COMPLAINT_STATUS_CHANGED","HostelComplaint",id,{hostelId:complaint.hostelId,from:complaint.status,to:status});
  if(complaint.reporterId) await notifyUsers([complaint.reporterId],{title:"Update on your hostel report",body:"The Student Council has updated the status of your confidential hostel report.",link:`/hostels/${complaint.hostelId}`}).catch(()=>{});
  go(`/admin/hostels/${complaint.hostelId}`,{ok:"Confidential hostel report updated."});
}


const HOSTEL_PERMISSIONS = [
  "hostel.view","hostel.manage","hostel.register","hostel.inspect","hostel.review",
  "hostel.publish","hostel.survey.analytics","hostel.recommend","hostel.suspend",
] as const;

export async function setHostelPermissionsAction(fd: FormData) {
  const actor=await (await import("@/lib/auth")).requirePermission("users.manage");
  if(actor.role!=="SUPER_ADMIN") go("/admin",{error:"Only a Super Administrator can assign hostel permissions."});
  const userId=s(fd,"userId");
  const target=await db.user.findFirst({where:{id:userId,isActive:true,role:{not:"STUDENT"}}});
  if(!target) go("/admin/hostels/permissions",{error:"Choose an active staff account."});
  const selected=fd.getAll("permissions").map(String);
  if(selected.some(p=>!(HOSTEL_PERMISSIONS as readonly string[]).includes(p))) go("/admin/hostels/permissions",{error:"One or more permission values are invalid."});
  const preservedPermissions = target.permissions.filter((permission) => !permission.startsWith("hostel."));
  const updatedPermissions = Array.from(new Set([...preservedPermissions, ...selected]));
  await db.user.update({where:{id:userId},data:{permissions:updatedPermissions}});
  await audit(actor.id,"HOSTEL_PERMISSIONS_UPDATED","User",userId,{permissions:Array.from(new Set(selected))});
  go("/admin/hostels/permissions",{ok:`Hostel permissions updated for ${target.name}.`});
}



/**
 * The Super Admin appoints the Hostel Assessment Directorate.
 * Directorate members receive the complete hostel workflow permissions.
 * The explicit marker lets the administration page show appointed members;
 * SUPER_ADMIN keeps its built-in permissions even if not selected.
 */
const HOSTEL_DIRECTORATE_PERMISSIONS = [
  "hostel.view", "hostel.manage", "hostel.register", "hostel.inspect", "hostel.review",
  "hostel.publish", "hostel.survey.analytics", "hostel.recommend", "hostel.suspend",
] as const;

export async function saveHostelDirectorateAction(fd: FormData) {
  const actor = await (await import("@/lib/auth")).requirePermission("users.manage");
  if (actor.role !== "SUPER_ADMIN") go("/admin/hostels", { error: "Only the Super Administrator can appoint the Hostel Assessment Directorate." });
  const selectedIds = Array.from(new Set(fd.getAll("memberIds").map(String).filter(Boolean)));
  if (selectedIds.length === 0) go("/admin/hostels/directorate", { error: "Select at least one responsible staff member. You may select the Super Administrator." });
  const selected = await db.user.findMany({
    where: { id: { in: selectedIds }, isActive: true, role: { not: "STUDENT" } },
    select: { id: true, name: true, permissions: true },
  });
  if (selected.length !== selectedIds.length) go("/admin/hostels/directorate", { error: "One or more selected accounts are no longer active staff. Refresh and try again." });
  const current = await db.user.findMany({
    where: { permissions: { has: "hostel.directorate" } },
    select: { id: true, permissions: true },
  });
  const selectedSet = new Set(selectedIds);
  await db.$transaction([
    ...current.filter(person => !selectedSet.has(person.id)).map(person =>
      db.user.update({ where: { id: person.id }, data: { permissions: person.permissions.filter(p => p !== "hostel.directorate" && !HOSTEL_DIRECTORATE_PERMISSIONS.includes(p as typeof HOSTEL_DIRECTORATE_PERMISSIONS[number])) } })
    ),
    ...selected.map(person =>
      db.user.update({ where: { id: person.id }, data: { permissions: Array.from(new Set([...person.permissions.filter(p => p !== "hostel.directorate" && !HOSTEL_DIRECTORATE_PERMISSIONS.includes(p as typeof HOSTEL_DIRECTORATE_PERMISSIONS[number])), "hostel.directorate", ...HOSTEL_DIRECTORATE_PERMISSIONS])) } })
    ),
  ]);
  await audit(actor.id, "HOSTEL_DIRECTORATE_UPDATED", "HostelDirectorate", "hostel-assessment", {
    memberIds: selectedIds,
    memberNames: selected.map(person => person.name),
  });
  go("/admin/hostels/directorate", { ok: "Hostel Assessment Directorate saved. Selected members now have access to the hostel assessment workflow." });
}

export async function suspendHostelAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.suspend");
  const id=s(fd,"id");
  const hostel=await db.hostel.findUnique({where:{id}});
  if(!hostel) go("/admin/hostels",{error:"Hostel not found."});
  await db.hostel.update({where:{id},data:{status:"SUSPENDED"}});
  await audit(user.id,"HOSTEL_SUSPENDED","Hostel",id,{previousStatus:hostel.status,reason:s(fd,"reason").slice(0,1000)});
  go("/admin/hostels",{ok:"Hostel listing suspended and removed from the public directory."});
}

export async function updateHostelSettingsAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.recommend");
  const values={
    inspectionValidityMonths:Number(s(fd,"inspectionValidityMonths")),
    minSurveyResponses:Number(s(fd,"minSurveyResponses")),
    highlyRecommendedThreshold:Number(s(fd,"highlyRecommendedThreshold")),
    recommendedThreshold:Number(s(fd,"recommendedThreshold")),
    conditionalThreshold:Number(s(fd,"conditionalThreshold")),
  };
  if(!Number.isInteger(values.inspectionValidityMonths)||values.inspectionValidityMonths<1||values.inspectionValidityMonths>24||
    !Number.isInteger(values.minSurveyResponses)||values.minSurveyResponses<3||values.minSurveyResponses>500||
    !Number.isInteger(values.highlyRecommendedThreshold)||!Number.isInteger(values.recommendedThreshold)||!Number.isInteger(values.conditionalThreshold)||
    values.highlyRecommendedThreshold<1||values.highlyRecommendedThreshold>100||
    values.recommendedThreshold<1||values.recommendedThreshold>=values.highlyRecommendedThreshold||
    values.conditionalThreshold<0||values.conditionalThreshold>=values.recommendedThreshold) {
    go("/admin/hostels",{error:"Check the inspection validity, response threshold and recommendation score bands."});
  }
  await db.hostelSettings.upsert({where:{id:"default"},create:{id:"default",...values},update:values});
  await audit(user.id,"HOSTEL_SETTINGS_UPDATED","HostelSettings","default",values);
  go("/admin/hostels",{ok:"Hostel assessment settings saved."});
}


export async function moderateHostelSurveyResponseAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.survey.analytics");
  const id=s(fd,"responseId");
  const response=await db.hostelSurveyResponse.findUnique({where:{id},include:{period:true}});
  if(!response) go("/admin/hostels",{error:"Survey response not found."});
  await db.hostelSurveyResponse.update({where:{id},data:{moderated:true}});
  await audit(user.id,"HOSTEL_SURVEY_RESPONSE_HIDDEN","HostelSurveyResponse",id,{periodId:response.periodId,hostelId:response.period.hostelId});
  go(`/admin/hostels/${response.period.hostelId}`,{ok:"Survey response hidden from public aggregate scores."});
}


export async function rejectHostelInspectionAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.review");
  const id=s(fd,"inspectionId");
  const inspection=await db.hostelInspection.findUnique({where:{id}});
  if(!inspection || inspection.status!=="SUBMITTED") go("/admin/hostels",{error:"Only submitted inspections can be rejected."});
  if(inspection.inspectorId===user.id) go(`/admin/hostels/${inspection.hostelId}`,{error:"The inspector cannot review their own inspection."});
  const reviewNote=s(fd,"reviewNote").slice(0,1500);
  if(reviewNote.length<5) go(`/admin/hostels/${inspection.hostelId}`,{error:"Provide a reason of at least five characters when rejecting an inspection."});
  await db.hostelInspection.update({where:{id},data:{status:"REJECTED",approvedById:user.id,approvedAt:new Date(),reviewNote}});
  await audit(user.id,"HOSTEL_INSPECTION_REJECTED","HostelInspection",id,{hostelId:inspection.hostelId,reason:reviewNote});
  go(`/admin/hostels/${inspection.hostelId}`,{ok:"Inspection rejected with a review reason. It will not contribute to public scores."});
}


export async function updateHostelDetailsAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.manage");
  const id=s(fd,"hostelId");
  const hostel=await db.hostel.findUnique({where:{id}});
  if(!hostel) go("/admin/hostels",{error:"Hostel not found."});
  const name=s(fd,"name"), location=s(fd,"location");
  const description=s(fd,"description"), paymentArrangement=s(fd,"paymentArrangement");
  const contactName=s(fd,"contactName"), contactPhone=s(fd,"contactPhone"), contactEmail=s(fd,"contactEmail");
  const minRaw=s(fd,"monthlyRentMin"), maxRaw=s(fd,"monthlyRentMax"), distanceRaw=s(fd,"distanceKm");
  const monthlyRentMin=minRaw===""?null:Number(minRaw), monthlyRentMax=maxRaw===""?null:Number(maxRaw);
  const distanceKm=distanceRaw===""?null:Number(distanceRaw);
  if(name.length<3||name.length>120||location.length<2||location.length>160||description.length>2500||
    paymentArrangement.length>500||contactName.length>120||contactPhone.length>40||
    (contactEmail!==""&&!z.string().email().safeParse(contactEmail).success)||
    (monthlyRentMin!==null&&(!Number.isFinite(monthlyRentMin)||monthlyRentMin<0))||
    (monthlyRentMax!==null&&(!Number.isFinite(monthlyRentMax)||monthlyRentMax<0))||
    (monthlyRentMin!==null&&monthlyRentMax!==null&&monthlyRentMax<monthlyRentMin)||
    (distanceKm!==null&&(!Number.isFinite(distanceKm)||distanceKm<0||distanceKm>500))) {
    go(`/admin/hostels/${id}`,{error:"Check the hostel name, location, rent, distance and contact details."});
  }
  const newPhotos=fd.getAll("photos").filter((value):value is File=>value instanceof File&&value.size>0);
  if(newPhotos.length>6) go(`/admin/hostels/${id}`,{error:"Upload no more than six additional photos at a time."});
  let uploaded:string[]=[];
  try { uploaded=(await Promise.all(newPhotos.map(file=>uploadFile(file,"image")))).filter((url):url is string=>!!url); }
  catch(error) { go(`/admin/hostels/${id}`,{error:error instanceof Error?error.message:"Photos could not be uploaded."}); }
  const roomTypes=s(fd,"roomTypes").split(",").map(v=>v.trim()).filter(Boolean).slice(0,20);
  const facilities=s(fd,"facilities").split(",").map(v=>v.trim()).filter(Boolean).slice(0,40);
  const data={
    name,location,description,paymentArrangement,contactName:nullable(contactName),
    contactPhone:nullable(contactPhone),contactEmail:nullable(contactEmail),
    monthlyRentMin,monthlyRentMax,distanceKm,roomTypes,facilities,
    contactApproved: hostel.contactApproved && contactName === (hostel.contactName ?? "") && contactPhone === (hostel.contactPhone ?? "") && contactEmail === (hostel.contactEmail ?? ""),
    waterAvailable:triState(fd,"waterAvailable"),electricityAvailable:triState(fd,"electricityAvailable"),
    internetAvailable:triState(fd,"internetAvailable"),securityDetails:s(fd,"securityDetails").slice(0,1200),
    sanitationDetails:s(fd,"sanitationDetails").slice(0,1200),photoUrls:[...hostel.photoUrls,...uploaded],
  };
  await db.hostel.update({where:{id},data});
  await audit(user.id,"HOSTEL_DETAILS_UPDATED","Hostel",id,{name,location,photosAdded:uploaded.length});
  go(`/admin/hostels/${id}`,{ok:"Hostel information updated."});
}


export async function scheduleHostelInspectionAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.manage");
  const hostelId=s(fd,"hostelId"), inspectorId=s(fd,"inspectorId");
  const hostel=await db.hostel.findUnique({where:{id:hostelId}});
  if(!hostel||hostel.status==="SUSPENDED"||hostel.status==="ARCHIVED") go("/admin/hostels",{error:"This hostel cannot be scheduled for inspection."});
  const feePayment = await db.hostelRegistrationPayment.findFirst({ where: { hostelId }, orderBy: { createdAt: "desc" } });
  if (feePayment && feePayment.status !== "PAID") go("/admin/hostels", { error: "The hostel registration fee must be verified before inspection." });
  const inspector=await db.user.findFirst({where:{id:inspectorId,isActive:true,OR:[{role:"SUPER_ADMIN"},{permissions:{has:"hostel.inspect"}}]},select:{id:true}});
  if(!inspector) go(`/admin/hostels/${hostelId}`,{error:"Choose an active staff member with hostel inspection permission."});
  const raw=s(fd,"scheduledAt");
  const scheduledAt=new Date(`${raw}:00+02:00`);
  if(!raw||Number.isNaN(scheduledAt.getTime())||scheduledAt.getTime()<Date.now()-60000) go(`/admin/hostels/${hostelId}`,{error:"Choose a valid future inspection date and time."});
  const notes=s(fd,"notes").slice(0,1000);
  const schedule=await db.hostelInspectionSchedule.create({data:{hostelId,inspectorId,createdById:user.id,scheduledAt,notes,status:"SCHEDULED"}});
  await audit(user.id,"HOSTEL_INSPECTION_SCHEDULED","HostelInspectionSchedule",schedule.id,{hostelId,inspectorId,scheduledAt});
  await notifyUsers([inspectorId],{title:"SRC hostel inspection scheduled",body:`An inspection of ${hostel.name} has been scheduled for ${scheduledAt.toLocaleString()}.`,link:`/admin/hostels/${hostelId}`}).catch(()=>{});
  go(`/admin/hostels/${hostelId}`,{ok:"Inspection scheduled and the assigned officer has been notified."});
}


export async function approveHostelContactAction(fd: FormData) {
  const user=await (await import("@/lib/auth")).requirePermission("hostel.publish");
  const id=s(fd,"hostelId");
  const hostel=await db.hostel.findUnique({where:{id}});
  if(!hostel) go("/admin/hostels",{error:"Hostel not found."});
  if(!hostel.contactName&&!hostel.contactPhone&&!hostel.contactEmail) go(`/admin/hostels/${id}`,{error:"There are no contact details to approve."});
  await db.hostel.update({where:{id},data:{contactApproved:true}});
  await audit(user.id,"HOSTEL_CONTACT_APPROVED","Hostel",id,{contactName:!!hostel.contactName,contactPhone:!!hostel.contactPhone,contactEmail:!!hostel.contactEmail});
  go(`/admin/hostels/${id}`,{ok:"Hostel contact details approved for public display."});
}


export async function updateHostelRegistrationFeeAction(fd: FormData) {
  const actor = await (await import("@/lib/auth")).requirePermission("users.manage");
  if (actor.role !== "SUPER_ADMIN") go("/admin/hostels", { error: "Only the Super Admin can configure hostel registration fees." });
  const enabled = fd.get("registrationFeeEnabled") === "on";
  const fee = Number(s(fd, "registrationFee"));
  if (!Number.isSafeInteger(fee) || fee < 500 || fee > 5000000) go("/admin/hostels", { error: "Enter an annual fee between MWK 500 and MWK 5,000,000." });
  await db.hostelSettings.upsert({ where: { id: "default" }, create: { id: "default", registrationFee: fee, registrationFeeEnabled: enabled }, update: { registrationFee: fee, registrationFeeEnabled: enabled } });
  await audit(actor.id, "HOSTEL_REGISTRATION_FEE_SETTINGS_UPDATED", "HostelSettings", "default", { registrationFee: fee, enabled });
  go("/admin/hostels", { ok: enabled ? "Annual hostel registration fee saved and enabled." : "Annual hostel registration fee saved but remains disabled." });
}
