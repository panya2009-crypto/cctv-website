import { createClient } from "npm:@supabase/supabase-js@2";

const url=Deno.env.get("SUPABASE_URL")!;
const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const adminEmail=(Deno.env.get("ADMIN_EMAIL")||"").toLowerCase();
const encKeyHex=Deno.env.get("DEVICE_CREDENTIALS_ENCRYPTION_KEY")||"";
const db=createClient(url,serviceKey);
const allowedOrigin="https://panya2009-crypto.github.io";\nconst cors={"Access-Control-Allow-Origin":allowedOrigin,"Access-Control-Allow-Headers":"authorization,apikey,content-type","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin"};
function reply(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}})}
function bytesFromHex(s:string){if(!/^[0-9a-f]{64}$/i.test(s))throw new Error("Encryption secret must be 64 hex chars (32 bytes)");return new Uint8Array(s.match(/.{2}/g)!.map(x=>parseInt(x,16)))}
function b64(a:Uint8Array){let s="";a.forEach(x=>s+=String.fromCharCode(x));return btoa(s)}
function unb64(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function aesKey(){return crypto.subtle.importKey("raw",bytesFromHex(encKeyHex),"AES-GCM",false,["encrypt","decrypt"])}
async function encrypt(v:string){const iv=crypto.getRandomValues(new Uint8Array(12)),k=await aesKey(),data=new TextEncoder().encode(v),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,data);return{cipher:b64(new Uint8Array(cipher)),iv:b64(iv)}}
async function decrypt(cipher:string|null,iv:string|null){if(!cipher||!iv)return"";const k=await aesKey(),plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv)},k,unb64(cipher));return new TextDecoder().decode(plain)}
async function adminCheck(req:Request){const auth=req.headers.get("Authorization")||"";if(!auth.startsWith("Bearer "))throw new Error("Unauthorized");const token=auth.slice(7);const {data,error}=await db.auth.getUser(token);if(error||!data.user||!data.user.email||data.user.email.toLowerCase()!==adminEmail)throw new Error("Not authorized");
 const {data:otp,error:otpError}=await db.from("admin_email_otp").select("verified_at").eq("user_id",data.user.id).eq("email",data.user.email).not("verified_at","is",null).order("created_at",{ascending:false}).limit(1).maybeSingle();
 if(otpError||!otp?.verified_at||Date.now()-new Date(otp.verified_at).getTime()>30*60*1000)throw new Error("Admin OTP verification expired; please sign in and verify OTP again");
 return data.user;}
Deno.serve(async req=>{if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"Method not allowed"},405);
try{const origin=req.headers.get("Origin");if(origin&&origin!==allowedOrigin)return reply({error:"Origin not allowed"},403);const user=await adminCheck(req);const body=await req.json();const id=String(body.warranty_id||"");if(!id)return reply({error:"warranty_id required"},400);
if(body.action==="read"){const {data,error}=await db.from("admin_device_credentials").select("*").eq("warranty_id",id).order("equipment_index");if(error)throw error;const credentials=[];for(const r of data||[]){credentials.push({equipment_index:r.equipment_index,ip:await decrypt(r.ip_ciphertext,r.ip_iv),username:await decrypt(r.username_ciphertext,r.username_iv),password:await decrypt(r.password_ciphertext,r.password_iv)});}return reply({credentials});}
if(body.action==="save"){if(!Array.isArray(body.credentials)||body.credentials.length>500) return reply({error:"Invalid credentials list"},400);
const {data:w,error:we}=await db.from("warranties").select("id").eq("id",id).maybeSingle();if(we||!w)return reply({error:"Warranty record not found"},404);
const rows=[];for(const c of body.credentials){const index=Number(c.equipment_index);if(!Number.isInteger(index)||index<0)throw new Error("Invalid equipment index");const ip=await encrypt(String(c.ip||"")),username=await encrypt(String(c.username||"")),password=await encrypt(String(c.password||""));rows.push({warranty_id:id,equipment_index:index,ip_ciphertext:ip.cipher,ip_iv:ip.iv,username_ciphertext:username.cipher,username_iv:username.iv,password_ciphertext:password.cipher,password_iv:password.iv});}
if(rows.length){const {error:upErr}=await db.from("admin_device_credentials").upsert(rows,{onConflict:"warranty_id,equipment_index"});if(upErr)throw upErr;
const keep=rows.map(r=>r.equipment_index);
const {data:existing,error:readErr}=await db.from("admin_device_credentials").select("equipment_index").eq("warranty_id",id);if(readErr)throw readErr;
const stale=(existing||[]).filter(r=>!keep.includes(r.equipment_index)).map(r=>r.equipment_index);
if(stale.length){for(const idx of stale){const {error:delErr}=await db.from("admin_device_credentials").delete().eq("warranty_id",id).eq("equipment_index",idx);if(delErr)throw delErr;}}
}else{const {error:delErr}=await db.from("admin_device_credentials").delete().eq("warranty_id",id);if(delErr)throw delErr;}
return reply({success:true});}
return reply({error:"Invalid action"},400);
}catch(e){console.error("device credentials:",e);const m=e instanceof Error?e.message:"Server error";return reply({error:m},m==="Unauthorized"?401:m==="Not authorized"?403:500);}});
