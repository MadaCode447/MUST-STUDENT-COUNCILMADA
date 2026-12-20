import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getAcademicFile } from "@/lib/academic-storage";

export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const user=await getUser();if(!user)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params,url=new URL(request.url),updateId=url.searchParams.get("update");
 const item=await db.academicCase.findUnique({where:{id},select:{id:true,studentId:true,evidenceUrl:true}});
 if(!item)return NextResponse.json({error:"Not found"},{status:404});
 if(item.studentId!==user.id&&!can(user.role,"academic.review"))return NextResponse.json({error:"Not found"},{status:404});
 let key=item.evidenceUrl;
 if(updateId){
  const update=await db.academicCaseUpdate.findFirst({where:{id:updateId,caseId:id,...(item.studentId===user.id?{visibleToStudent:true}:{})},select:{attachmentUrl:true}});
  key=update?.attachmentUrl??null;
 }
 if(!key)return NextResponse.json({error:"File not found"},{status:404});
 try{
  const obj=await getAcademicFile(key);if(!obj.Body)return NextResponse.json({error:"File unavailable"},{status:404});
  const bytes=await obj.Body.transformToByteArray();
  const body=new ArrayBuffer(bytes.byteLength);new Uint8Array(body).set(bytes);
  return new Response(body,{headers:{"Content-Type":obj.ContentType??"application/octet-stream","Content-Length":String(bytes.byteLength),"Content-Disposition":"inline","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch{return NextResponse.json({error:"Unable to retrieve file"},{status:404});}
}
