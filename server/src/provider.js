const GEO="https://geocoding-api.open-meteo.com/v1/search";
const AIR="https://air-quality-api.open-meteo.com/v1/air-quality";
export async function geocode(city){
 const r=await fetch(`${GEO}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
 if(!r.ok) throw new Error("Geocoding provider unavailable");
 const p=(await r.json()).results?.[0]; if(!p) throw new Error(`No location found for ${city}`);
 return {name:[p.name,p.admin1,p.country].filter(Boolean).join(", "),latitude:p.latitude,longitude:p.longitude};
}
export async function getAir(lat,lon){
 const q=new URLSearchParams({latitude:String(lat),longitude:String(lon),
 current:"pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,european_aqi,us_aqi",
 hourly:"pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
 past_hours:"48",forecast_hours:"48",timezone:"auto"});
 const r=await fetch(`${AIR}?${q}`); if(!r.ok) throw new Error("Air-quality API request failed");
 return r.json();
}
