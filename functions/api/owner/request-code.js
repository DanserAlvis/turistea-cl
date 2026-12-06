import demoPlaces from "../../../data/lugares.json";
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const normEmail=value=>String(value||"").trim().toLowerCase();
async function digest(value){const bytes=new TextEncoder().encode(value);const hash=await crypto.subtle.digest("SHA-256",bytes);return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,"0")).join("")}
export async function onRequestPost({request,env}){
 if(!env.MAPA_KV)return reply({error:"La base de datos no está disponible."},503);
 let body;try{body=await request.json()}catch{return reply({error:"Solicitud inválida."},400)}
 const placeId=String(body.placeId||"").slice(0,120),email=normEmail(body.email);
 if(!placeId||!/^\S+@\S+\.\S+$/.test(email))return reply({error:"Indica la ficha y un correo válido."},400);
 const stored=await env.MAPA_KV.get("LUGARES_JSON");let places;
 try{places=stored===null?demoPlaces:JSON.parse(stored)}catch{return reply({error:"No se pudo leer el catálogo."},500)}
 const place=places.find(p=>p.id===placeId);
 if(!place||!place.ownerEmail||normEmail(place.ownerEmail)!==email)return reply({ok:true,message:"Si el correo coincide con el registrado, recibirás un código."},202);
 if(!env.RESEND_API_KEY||!env.OWNER_EMAIL_FROM)return reply({error:"Falta configurar el envío de correo (RESEND_API_KEY y OWNER_EMAIL_FROM)."},503);
 const throttleKey="owner-code-rate:"+placeId+":"+email;
 if(await env.MAPA_KV.get(throttleKey))return reply({error:"Espera un minuto antes de pedir otro código."},429);
 const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0"),salt=env.OWNER_OTP_SALT||env.ADMIN_PASS||"turistea-owner-code";
 const otpKey="owner-otp:"+placeId+":"+email,hash=await digest(salt+":"+placeId+":"+email+":"+code);
 await env.MAPA_KV.put(throttleKey,"1",{expirationTtl:60});
 const safeName=String(place.name||"tu ficha").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:env.OWNER_EMAIL_FROM,to:[email],subject:"Código para editar tu ficha de Turistea",text:"Tu código de verificación es "+code+". Vence en 10 minutos. Ficha: "+String(place.name||""),html:"<p>Solicitaste editar <strong>"+safeName+"</strong> en Turistea.</p><p>Tu código es <strong style='font-size:24px;letter-spacing:4px'>"+code+"</strong>.</p><p>Vence en 10 minutos. Si no pediste este cambio, ignora el mensaje.</p>"})});
 if(!sent.ok){await env.MAPA_KV.delete(throttleKey);return reply({error:"El proveedor de correo no pudo enviar el código."},502)}
 await env.MAPA_KV.put(otpKey,hash,{expirationTtl:600});
 return reply({ok:true,message:"Si el correo coincide con el registrado, recibirás un código."},202);
}