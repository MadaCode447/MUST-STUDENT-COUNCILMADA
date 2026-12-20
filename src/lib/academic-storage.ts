import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { randomBytes } from "node:crypto";

let client:S3Client|null=null;
function s3(){
 if(!process.env.S3_BUCKET||!process.env.S3_ACCESS_KEY_ID||!process.env.S3_SECRET_ACCESS_KEY)throw new Error("Private file storage is not configured.");
 client??=new S3Client({region:process.env.S3_REGION||"auto",endpoint:process.env.S3_ENDPOINT||undefined,forcePathStyle:!!process.env.S3_ENDPOINT,credentials:{accessKeyId:process.env.S3_ACCESS_KEY_ID,secretAccessKey:process.env.S3_SECRET_ACCESS_KEY}});
 return client;
}
const types:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","application/pdf":"pdf"};
export async function uploadAcademicFile(file:File|null):Promise<string|null>{
 if(!file||file.size===0)return null;
 const ext=types[file.type];if(!ext)throw new Error("Attach a JPG, PNG, WebP image or PDF.");
 const limit=file.type==="application/pdf"?10:5;
 if(file.size>limit*1024*1024)throw new Error(`File is too large (maximum ${limit} MB).`);
 const key=`private-academic/${Date.now()}-${randomBytes(12).toString("hex")}.${ext}`;
 await s3().send(new PutObjectCommand({Bucket:process.env.S3_BUCKET,Key:key,Body:Buffer.from(await file.arrayBuffer()),ContentType:file.type,Metadata:{"access":"private"}}));
 return key;
}
export async function getAcademicFile(key:string){
 return s3().send(new GetObjectCommand({Bucket:process.env.S3_BUCKET,Key:key}));
}
