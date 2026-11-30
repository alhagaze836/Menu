// Taamiya Mahshiya ordering prototype. No dependencies: node server.js
// Env: PORT (default 3000), KITCHEN_PIN (default 1234; change it), optional WA_TOKEN/WA_PHONE_ID/WA_TO for WhatsApp Cloud API alert.
const http=require("http"),fs=require("fs"),path=require("path");
const PORT=process.env.PORT||3000,PIN=process.env.KITCHEN_PIN||"1234",DB=path.join(__dirname,"orders.json");
let orders=fs.existsSync(DB)?JSON.parse(fs.readFileSync(DB,"utf8")):[];
const save=()=>fs.writeFileSync(DB,JSON.stringify(orders));
const send=(res,code,obj,type="application/json")=>{res.writeHead(code,{"Content-Type":type+"; charset=utf-8"});res.end(typeof obj=="string"?obj:JSON.stringify(obj))};
const body=req=>new Promise(r=>{let b="";req.on("data",c=>{b+=c;if(b.length>1e5)req.destroy()});req.on("end",()=>{try{r(JSON.parse(b))}catch(e){r(null)}})});
async function notifyWA(o){ // optional: needs WhatsApp Business Cloud API credentials
  const {WA_TOKEN,WA_PHONE_ID,WA_TO}=process.env;if(!WA_TOKEN)return;
  try{await fetch(`https://graph.facebook.com/v20.0/${WA_PHONE_ID}/messages`,{method:"POST",headers:{Authorization:"Bearer "+WA_TOKEN,"Content-Type":"application/json"},
  body:JSON.stringify({messaging_product:"whatsapp",to:WA_TO,type:"text",text:{body:`طلب جديد #${o.id}\n`+o.items.map(c=>`${c.q} × ${c.n}`).join("\n")+`\nالإجمالي ${o.total}\n${o.name} ${o.phone}`}})})}catch(e){console.error(e)}}
const clean=s=>String(s||"").slice(0,300);
http.createServer(async(req,res)=>{const u=new URL(req.url,"http://x"),p=u.pathname;
 if(p=="/api/orders"&&req.method=="POST"){const b=await body(req);
  if(!b||!Array.isArray(b.items)||!b.items.length||b.items.length>60)return send(res,400,{error:"bad"});
  const items=b.items.map(i=>({n:clean(i.n),p:Math.max(0,+i.p||0),q:Math.min(50,Math.max(1,+i.q||1))}));
  const o={id:String(100+orders.length+1),created:Date.now(),status:"new",name:clean(b.name),phone:clean(b.phone),type:b.type=="pickup"?"pickup":"delivery",address:clean(b.address),note:clean(b.note),items,total:items.reduce((a,c)=>a+c.p*c.q,0)};
  orders.push(o);save();notifyWA(o);return send(res,200,{id:o.id})}
 let m=p.match(/^\/api\/orders\/(\d+)$/);
 if(m&&req.method=="GET"){const o=orders.find(x=>x.id==m[1]);return o?send(res,200,{status:o.status,items:o.items,total:o.total}):send(res,404,{})}
 if(p.startsWith("/api/orders")&&req.headers["x-pin"]!==PIN)return send(res,401,{error:"pin"});
 if(p=="/api/orders"&&req.method=="GET")return send(res,200,orders.filter(o=>["new","preparing","ready"].includes(o.status)));
 if(m&&req.method=="PATCH"){const b=await body(req),o=orders.find(x=>x.id==m[1]);if(!o||!b||!["new","preparing","ready","done","rejected"].includes(b.status))return send(res,400,{});o.status=b.status;save();return send(res,200,{ok:1})}
 const f=p=="/"?"index.html":p=="/kitchen"?"kitchen.html":null;
 if(f)return send(res,200,fs.readFileSync(path.join(__dirname,f),"utf8"),"text/html");
 send(res,404,"not found","text/plain")}).listen(PORT,()=>console.log("customer: http://localhost:"+PORT+"/  kitchen: /kitchen  pin: "+PIN));
