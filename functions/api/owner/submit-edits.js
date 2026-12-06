import demoPlaces from "../../../data/lugares.json";
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const normEmail=value=>String(value||"").trim().toLowerCase();
async function digest(value){const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function isFood(place){return place.section==="comida"||place.category==="comida"||place.category==="comercio"}
export async function onRequestPost({request,env}){
 if(!env.MAPA_KV)return reply({error:"La base de datos no está disponible."},503);
 let body;try{body=await request.json()}catch{return reply({error:"Solicitud inválida."},400)}
 const placeId=String(body.placeId||"").slice(0,120),email=normEmail(body.email),code=String(body.code||"").trim(),patch=body.patch;
 if(!placeId||!/^\d{6}$/.test(code)||!/^\S+@\S+\.\S+$/.test(email)||!patch||typeof patch!=="object"||Array.isArray(patch))return reply({error:"Revisa el correo, el código y los cambios."},400);
 const stored=await env.MAPA_KV.get("LUGARES_JSON");let places;
 try{places=stored===null?demoPlaces:JSON.parse(stored)}catch{return reply({error:"No se pudo leer el catálogo."},500)}
 const place=places.find(p=>p.id===placeId);
 if(!place||!place.ownerEmail||normEmail(place.ownerEmail)!==email)return reply({error:"Código inválido o vencido."},401);
 const otpKey="owner-otp:"+placeId+":"+email,attemptKey="owner-otp-attempt:"+placeId+":"+email,attempts=Number(await env.MAPA_KV.get(attemptKey)||"0");
 if(attempts>=5)return reply({error:"Se alcanzó el máximo de intentos. Solicita un nuevo código más tarde."},429);
 const salt=env.OWNER_OTP_SALT||env.ADMIN_PASS||"turistea-owner-code",wanted=await digest(salt+":"+placeId+":"+email+":"+code),expected=await env.MAPA_KV.get(otpKey);
 if(!expected||wanted!==expected){await env.MAPA_KV.put(attemptKey,String(attempts+1),{expirationTtl:600});return reply({error:"Código inválido o vencido."},401)}
 const clean={};
 if(typeof patch.description==="string")clean.description=patch.description.trim().slice(0,2000);
 if(typeof patch.contact==="string")clean.contact=patch.contact.trim().slice(0,120);
 if(patch.image===null||typeof patch.image==="string"){const image=patch.image===null?"":patch.image.trim();if(image){try{if(new URL(image).protocol!=="https:")throw Error()}catch{return reply({error:"La imagen debe usar un enlace HTTPS válido."},400)}}clean.image=image||null}
 if(Array.isArray(patch.services))clean.services=[...new Set(patch.services.map(x=>String(x).trim().slice(0,80)).filter(Boolean))].slice(0,50);
 if(typeof patch.rateNote==="string")clean.rateNote=patch.rateNote.trim().slice(0,500);
 for(const key of ["perPerson","picnic","vehicle"]){if(Object.prototype.hasOwnProperty.call(patch,key)){const v=patch[key];if(v!==null&&(!Number.isFinite(Number(v))||Number(v)<0))return reply({error:"Una tarifa no es válida."},400);clean[key]=v===null?null:Number(v)}}
 if(Array.isArray(patch.fulfillment)){const allowed=["Servicio en local","Retiro en local","Envío a domicilio"];clean.fulfillment=[...new Set(patch.fulfillment.filter(x=>allowed.includes(x)))];}
 if(Object.prototype.hasOwnProperty.call(patch,"products")){if(!isFood(place))return reply({error:"Las cartas solo se permiten en fichas de comida."},400);if(!Array.isArray(patch.products)||patch.products.length>100)return reply({error:"La carta no tiene un formato válido."},400);clean.products=patch.products.map(x=>({name:String(x.name||"").trim().slice(0,120),price:x.price===null||x.price===""?null:Number(x.price)})).filter(x=>x.name).filter(x=>x.price===null||(Number.isFinite(x.price)&&x.price>=0));}
 if(!Object.keys(clean).length)return reply({error:"No hay cambios para revisar."},400);
 await env.MAPA_KV.delete(otpKey);await env.MAPA_KV.delete(attemptKey);
 const requestId=crypto.randomUUID(),record={id:requestId,status:"pending",placeId,placeName:place.name||"",email,requestedAt:new Date().toISOString(),patch:clean};
 await env.MAPA_KV.put("owner-edit:"+requestId,JSON.stringify(record),{expirationTtl:30*24*60*60});
 return reply({ok:true,requestId,message:"La propuesta quedó pendiente de aprobación administrativa."},202);
}