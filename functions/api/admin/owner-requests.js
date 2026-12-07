import demoPlaces from "../../../data/lugares.json";
import { isAdminRequest } from "../../_admin-auth.js";
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
function food(place){return place.section==="comida"||place.category==="comida"||place.category==="comercio"}
async function currentPlaces(env){const raw=await env.MAPA_KV.get("LUGARES_JSON");return raw===null?demoPlaces:JSON.parse(raw)}
export async function onRequestGet({request,env}){
 if(!await isAdminRequest(request,env))return reply({error:"No autorizado para consultar solicitudes."},401);
 if(!env.MAPA_KV)return reply({error:"La base de datos no está disponible."},503);
 const listed=await env.MAPA_KV.list({prefix:"owner-edit:",limit:100}),items=await Promise.all(listed.keys.map(k=>env.MAPA_KV.get(k.name)));
 const requests=items.filter(Boolean).map(x=>{try{return JSON.parse(x)}catch{return null}}).filter(x=>x&&x.status==="pending").sort((a,b)=>b.requestedAt.localeCompare(a.requestedAt));
 return reply({requests,hasMore:listed.list_complete===false});
}
export async function onRequestPost({request,env}){
 if(!await isAdminRequest(request,env))return reply({error:"No autorizado para revisar solicitudes."},401);
 if(!env.MAPA_KV)return reply({error:"La base de datos no está disponible."},503);
 let body;try{body=await request.json()}catch{return reply({error:"Solicitud inválida."},400)}
 const id=String(body.requestId||"").slice(0,80),decision=body.decision;
 if(!id||!["approve","reject"].includes(decision))return reply({error:"Indica una decisión válida."},400);
 const key="owner-edit:"+id,raw=await env.MAPA_KV.get(key);if(!raw)return reply({error:"La solicitud ya no existe."},404);
 let record;try{record=JSON.parse(raw)}catch{return reply({error:"La solicitud no se pudo leer."},500)}
 if(record.status!=="pending")return reply({error:"La solicitud ya fue revisada."},409);
 if(decision==="approve"){
  let places;try{places=await currentPlaces(env)}catch{return reply({error:"No se pudo cargar el catálogo."},500)}
  const index=places.findIndex(p=>p.id===record.placeId);if(index<0)return reply({error:"La ficha ya no existe."},404);
  const place={...places[index]},patch=record.patch||{};
  for(const keyName of ["description","contact","address","image","imageSource","imageCredit","imageKind","officialUrl","instagram","facebook","rateNote","perPerson","picnic","vehicle","fulfillment","openingDays","openingHours"])if(Object.prototype.hasOwnProperty.call(patch,keyName))place[keyName]=patch[keyName];
  if(Array.isArray(patch.services)){place.services=patch.services;place.extraServices=[];place.serviceDetails=(place.serviceDetails||[]).filter(s=>patch.services.includes(s.name))}
  if(food(place)&&Array.isArray(patch.products))place.products=patch.products;
  places[index]=place;
  await env.MAPA_KV.put("LUGARES_JSON",JSON.stringify(places));
 }
 record.status=decision==="approve"?"approved":"rejected";record.reviewedAt=new Date().toISOString();record.reviewedBy="admin";record.adminNote=String(body.note||"").slice(0,500);
 await env.MAPA_KV.put(key,JSON.stringify(record),{expirationTtl:30*24*60*60});
 if(env.RESEND_API_KEY&&env.OWNER_EMAIL_FROM){const subject=decision==="approve"?"Tu ficha fue actualizada en Turistea":"Solicitud de edición de Turistea";const text=decision==="approve"?"El administrador aprobó los cambios propuestos para "+record.placeName+".":"El administrador revisó la solicitud de cambios para "+record.placeName+".";try{await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:env.OWNER_EMAIL_FROM,to:[record.email],subject,text})})}catch{}}
 return reply({ok:true,status:record.status});
}
