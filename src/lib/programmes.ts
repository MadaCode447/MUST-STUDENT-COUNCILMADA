export const PROGRAMME_DISPLAY_NAMES: Record<string, string> = {
  BAM: "Bachelor Of Arts In African Musicology",
  BAR: "Bachelor Of Arts In Archives And Record Management",
  BIT: "Bachelor Of Science In Business Information Technology",
  BME: "Bachelor Of Engineering Biomedical Engineering (Hons)",
  BSS: "Bachelor Of Science In Sports Sciences",
  CEC: "Bachelor Of Arts In Cultural Economy",
  CHE: "Bachelor Of Engineering Chemical Engineering (Hons)",
  CSS: "Bachelor Of Science In Computer Systems And Security",
  DGIR: "Bachelor Of Science In Medical Imaging (Diagnostic Radiography)",
  DGIU: "Bachelor Of Science In Medical Imaging (Diagnostic Ultrasound)",
  DRM: "Bachelor Of Science In Disaster Risk Management",
  ESC: "Bachelor Of Science In Earth Sciences",
  FST: "Bachelor Of Science In Food Science And Technology",
  GIS: "Bachelor Of Science In Geo-Information And Earth Observation Science",
  IKSP: "Bachelor Of Arts In Indigenous Knowledge Systems And Practices",
  IMV: "Bachelor Of Science In Immunology",
  LCC: "Bachelor Of Arts Language, Communication And Culture",
  MEC: "Bachelor Of Science In Meteorology And Climate Sciences",
  MMB: "Bachelor Of Science In Medical Microbiology",
  MME: "Bachelor Of Engineering Metallurgy And Materials Engineering (Hons)",
  MNE: "Bachelor Of Engineering In Manufacturing Engineering (Hons)",
  PRE: "Bachelor Of Science In Petroleum Resources (Oil And Gas)",
  SED: "Bachelor Of Science In Sciences Education",
  SEE: "Bachelor Of Engineering In Sustainable Energy Engineering (Honours)",
  TXE: "Bachelor Of Engineering Textile Engineering",
  WSM: "Bachelor Of Science In Water Science And Management",
};

const PROGRAMME_ALIASES: Record<string, string> = {
  "african musicology": PROGRAMME_DISPLAY_NAMES.BAM,
  "archives and record management": PROGRAMME_DISPLAY_NAMES.BAR,
  "archiving and record management": PROGRAMME_DISPLAY_NAMES.BAR,
  "biomedical engineering": PROGRAMME_DISPLAY_NAMES.BME,
  "business information technology": PROGRAMME_DISPLAY_NAMES.BIT,
  "cultural economy": PROGRAMME_DISPLAY_NAMES.CEC,
  "chemical engineering": PROGRAMME_DISPLAY_NAMES.CHE,
  "computer systems and security": PROGRAMME_DISPLAY_NAMES.CSS,
  "disaster risk management": PROGRAMME_DISPLAY_NAMES.DRM,
  "earth sciences": PROGRAMME_DISPLAY_NAMES.ESC,
  "food science and technology": PROGRAMME_DISPLAY_NAMES.FST,
  "geo-information and earth observation science": PROGRAMME_DISPLAY_NAMES.GIS,
  "indigenous knowledge systems and practices": PROGRAMME_DISPLAY_NAMES.IKSP,
  "immunology": PROGRAMME_DISPLAY_NAMES.IMV,
  "language, communication and culture": PROGRAMME_DISPLAY_NAMES.LCC,
  "meteorology and climate sciences": PROGRAMME_DISPLAY_NAMES.MEC,
  "medical microbiology": PROGRAMME_DISPLAY_NAMES.MMB,
  "metallurgy and materials engineering": PROGRAMME_DISPLAY_NAMES.MME,
  "manufacturing engineering": PROGRAMME_DISPLAY_NAMES.MNE,
  "mathematical sciences": "Bachelor Of Science In Mathematical Sciences",
  "medical imaging": "Bachelor Of Science In Medical Imaging",
  "petroleum resources (oil and gas)": PROGRAMME_DISPLAY_NAMES.PRE,
  "sciences education": PROGRAMME_DISPLAY_NAMES.SED,
  "sports sciences": PROGRAMME_DISPLAY_NAMES.BSS,
  "sustainable energy systems": "Bachelor Of Science In Sustainable Energy Systems",
  "textile engineering": PROGRAMME_DISPLAY_NAMES.TXE,
  "water science and management": PROGRAMME_DISPLAY_NAMES.WSM,
  "water quality and management": "Bachelor Of Science In Water Quality And Management",
};

export function programmeDisplayName(value: string): string {
  const key = value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  return PROGRAMME_DISPLAY_NAMES[value.trim().toUpperCase()] ?? PROGRAMME_ALIASES[key] ?? value.trim();
}

export function sameProgramme(a: string, b: string): boolean {
  return programmeDisplayName(a).toLocaleLowerCase() === programmeDisplayName(b).toLocaleLowerCase();
}
