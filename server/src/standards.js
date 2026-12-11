export const STANDARDS = {
  who: {
    label: "WHO 2021 air quality guidelines",
    pollutants: {
      pm2_5:{label:"PM2.5",unit:"µg/m³",limit:15,window:24,period:"24-hour mean"},
      pm10:{label:"PM10",unit:"µg/m³",limit:45,window:24,period:"24-hour mean"},
      nitrogen_dioxide:{label:"NO₂",unit:"µg/m³",limit:25,window:24,period:"24-hour mean"},
      sulphur_dioxide:{label:"SO₂",unit:"µg/m³",limit:40,window:24,period:"24-hour mean"},
      ozone:{label:"O₃",unit:"µg/m³",limit:100,window:8,period:"8-hour mean"},
      carbon_monoxide:{label:"CO",unit:"µg/m³",limit:4000,window:24,period:"24-hour mean"}
    }
  },
  india: {
    label: "India NAAQS 2009",
    pollutants: {
      pm2_5:{label:"PM2.5",unit:"µg/m³",limit:60,window:24,period:"24-hour mean"},
      pm10:{label:"PM10",unit:"µg/m³",limit:100,window:24,period:"24-hour mean"},
      nitrogen_dioxide:{label:"NO₂",unit:"µg/m³",limit:80,window:24,period:"24-hour mean"},
      sulphur_dioxide:{label:"SO₂",unit:"µg/m³",limit:80,window:24,period:"24-hour mean"},
      ozone:{label:"O₃",unit:"µg/m³",limit:100,window:8,period:"8-hour mean"},
      carbon_monoxide:{label:"CO",unit:"mg/m³",limit:2,window:8,period:"8-hour mean",factor:0.001}
    }
  }
};
export function assess(value, limit) {
  if (value == null || !Number.isFinite(value)) return "Insufficient data";
  if (value > limit) return "High";
  if (value >= limit * 0.8) return "Watch";
  return "Good";
}
