import "dotenv/config";
import express from "express";
import cors from "cors";
import db from "./db.js";
import {STANDARDS,assess} from "./standards.js";
import {geocode,getAir} from "./provider.js";
const app=express(); app.use(cors({origin:process.env.CLIENT_ORIGIN||"http://localhost:5173"})); app.use(express.json());
const PORT=process.env.PORT||5000;
const pollutantKeys=["pm2_5","pm10","nitrogen_dioxide","ozone","sulphur_dioxide","carbon_monoxide"];
const units={pm2_5:"µg/m³",pm10:"µg/m³",nitrogen_dioxide:"µg/m³",ozone:"µg/m³",sulphur_dioxide:"µg/m³",carbon_monoxide:"µg/m³"};
const getLocations=()=>db.prepare("SELECT * FROM locations ORDER BY id").all();
function rollingAverage(rows,key,hours){
 const values=rows.filter(x=>x.pollutant===key).sort((a,b)=>a.measured_at.localeCompare(b.measured_at)).slice(-hours);
 if(!values.length) return {value:null,count:0};
 return {value:values.reduce((s,x)=>s+x.value,0)/values.length,count:values.length};
}
async function ingest(location){
 const data=await getAir(location.latitude,location.longitude);
 const h=data.hourly||{}, times=h.time||[];
 const insert=db.prepare("INSERT OR IGNORE INTO readings(location_id,measured_at,pollutant,value,unit) VALUES(?,?,?,?,?)");
 const save=db.transaction(()=>{for(let i=0;i<times.length;i++) {
   if(Date.parse(times[i]) > Date.now()) continue; // forecast values are not stored as historical observations
   for(const key of pollutantKeys){ const v=h[key]?.[i]; if(Number.isFinite(v)) insert.run(location.id,times[i],key,v,units[key]); }
 }}); save();
 return {providerCurrent:data.current||{},timezone:data.timezone||"auto",hourlyCount:times.length};
}
app.get("/api/health",(_,res)=>res.json({status:"ok"}));
app.get("/api/locations",(_,res)=>res.json(getLocations()));
app.post("/api/locations",async(req,res)=>{
 try{const city=String(req.body.city||"").trim();if(!city)return res.status(400).json({error:"City is required"});
 const p=await geocode(city);const found=db.prepare("SELECT * FROM locations WHERE latitude=? AND longitude=?").get(p.latitude,p.longitude);
 if(found)return res.json(found);
 const result=db.prepare("INSERT INTO locations(name,latitude,longitude,created_at) VALUES(?,?,?,?)").run(p.name,p.latitude,p.longitude,new Date().toISOString());
 res.status(201).json(db.prepare("SELECT * FROM locations WHERE id=?").get(result.lastInsertRowid));
 }catch(e){res.status(502).json({error:e.message});}
});
app.delete("/api/locations/:id",(req,res)=>{const id=Number(req.params.id);db.prepare("DELETE FROM alerts WHERE location_id=?").run(id);db.prepare("DELETE FROM readings WHERE location_id=?").run(id);const r=db.prepare("DELETE FROM locations WHERE id=?").run(id);res.json({deleted:r.changes>0});});
app.post("/api/ingest",async(req,res)=>{
 try{const id=Number(req.query.locationId);const location=db.prepare("SELECT * FROM locations WHERE id=?").get(id);if(!location)return res.status(404).json({error:"Location not found"});const result=await ingest(location);res.json({ok:true,location:location.name,...result});}catch(e){res.status(502).json({error:e.message});}
});
app.post("/api/ingest/all",async(_,res)=>{
 const results=[];for(const location of getLocations()){try{results.push({location:location.name,...await ingest(location),ok:true});}catch(e){results.push({location:location.name,ok:false,error:e.message});}}
 res.json({results});
});
app.get("/api/dashboard",async(req,res)=>{
 try{
  const locationId=Number(req.query.locationId)||getLocations()[0]?.id;
  const standard=STANDARDS[req.query.standard]||STANDARDS.who;
  const location=db.prepare("SELECT * FROM locations WHERE id=?").get(locationId);
  if(!location)return res.status(404).json({error:"Add a monitoring location first"});
  const cutoff=Date.now()-48*3600000;
  const rows=db.prepare("SELECT measured_at,pollutant,value,unit FROM readings WHERE location_id=? ORDER BY measured_at").all(locationId)
    .filter(r=>Date.parse(r.measured_at)>=cutoff && Date.parse(r.measured_at)<=Date.now());
  const current=db.prepare("SELECT measured_at,pollutant,value,unit FROM readings WHERE location_id=? AND measured_at=(SELECT MAX(measured_at) FROM readings WHERE location_id=?)").all(locationId,locationId);
  const pollutants=Object.entries(standard.pollutants).map(([key,rule])=>{
   const avg=rollingAverage(rows,key,rule.window);const factor=rule.factor||1;
   const value=avg.value==null?null:avg.value*factor;
   const enough=avg.count>=rule.window;
   return {key,...rule,value,rawValue:avg.value,samples:avg.count,complete:enough,status:enough?assess(value,rule.limit):"Insufficient data"};
  });
  const insertAlert=db.prepare("INSERT OR IGNORE INTO alerts(location_id,measured_at,pollutant,value,limit_value,severity,standard,message) VALUES(?,?,?,?,?,?,?,?)");
  for(const p of pollutants) if(p.complete && (p.status==="High"||p.status==="Watch")) {
   const at=rows.filter(r=>r.pollutant===p.key).at(-1)?.measured_at || new Date().toISOString();
   insertAlert.run(locationId,at,p.key,p.value,p.limit,p.status,req.query.standard||"who",
    `${p.label} rolling mean ${p.value.toFixed(2)} ${p.unit}; reference ${p.limit} ${p.unit} (${p.period}).`);
  }
  const alerts=db.prepare("SELECT * FROM alerts WHERE location_id=? AND standard=? ORDER BY measured_at DESC LIMIT 100").all(locationId,req.query.standard||"who");
  res.json({location,standard:standard.label,standardKey:req.query.standard||"who",pollutants,current,alerts,readings:rows,provider:"Open-Meteo Air Quality API",generatedAt:new Date().toISOString()});
 }catch(e){res.status(500).json({error:e.message});}
});
app.get("/api/readings",(req,res)=>{
 const id=Number(req.query.locationId);const hours=Math.min(Math.max(Number(req.query.hours)||168,1),720);
 const params=[id,new Date(Date.now()-hours*3600000).toISOString()];
 let sql="SELECT measured_at AS measuredAt,pollutant,value,unit FROM readings WHERE location_id=? AND measured_at>=?";
 if(req.query.pollutant){sql+=" AND pollutant=?";params.push(req.query.pollutant);}
 sql+=" ORDER BY measured_at";res.json(db.prepare(sql).all(...params));
});
app.get("/api/alerts",(req,res)=>{const id=Number(req.query.locationId);res.json(db.prepare("SELECT * FROM alerts WHERE location_id=? ORDER BY measured_at DESC LIMIT 200").all(id));});
app.get("/api/export.csv",(req,res)=>{
 const id=Number(req.query.locationId);const rows=db.prepare("SELECT l.name AS location,r.measured_at,r.pollutant,r.value,r.unit FROM readings r JOIN locations l ON l.id=r.location_id WHERE r.location_id=? ORDER BY r.measured_at DESC").all(id);
 const esc=v=>`"${String(v??"").replaceAll('"','""')}"`;const csv=["location,measured_at,pollutant,value,unit",...rows.map(r=>[r.location,r.measured_at,r.pollutant,r.value,r.unit].map(esc).join(","))].join("\n");
 res.setHeader("Content-Type","text/csv");res.setHeader("Content-Disposition","attachment; filename=airwatch-readings.csv");res.send(csv);
});
const intervalMinutes=Math.max(15,Number(process.env.INGEST_INTERVAL_MINUTES)||60);
setInterval(async()=>{
 for(const location of getLocations()){
  try{await ingest(location);console.log(`Scheduled ingestion complete: ${location.name}`);}
  catch(error){console.error(`Scheduled ingestion failed for ${location.name}:`,error.message);}
 }
},intervalMinutes*60*1000);
app.listen(PORT,()=>console.log(`AirWatch API listening at http://localhost:${PORT}; scheduled ingestion every ${intervalMinutes} minutes`));
