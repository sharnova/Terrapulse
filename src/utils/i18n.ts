import { AppLanguage } from '../types/disaster';

export interface Translations {
  brandSubtitle: string;
  nav: {
    operations: string;
    riverFlood: string;
    model3d: string;
    foodShelter: string;
    resources: string;
    sos: string;
    imagery: string;
    rescue: string;
    alerts: string;
  };
  actions: {
    broadcastAlert: string;
    aiRescuePlan: string;
    inspectDroneFeed: string;
    switchVillage: string;
    districtFilter: string;
  };
  kpi: {
    affectedPopulation: string;
    affectedHouseholds: string;
    floodExtent: string;
    riverStatus: string;
    sosReports: string;
    rescueTeams: string;
    shelterCapacity: string;
  };
  tnMonitor: {
    title: string;
    subtitle: string;
    districtLabel: string;
    selectRiverPrompt: string;
    waterLevelTitle: string;
    rainfallTitle: string;
    nearbyVillagesTitle: string;
    forecastTitle: string;
  };
  riskLabels: {
    criticalFlood: string;
    highRisk: string;
    moderateWatch: string;
    lowSafe: string;
  };
  dataHonesty: {
    bannerTitle: string;
    liveWeatherLabel: string;
    demoNotice: string;
    govtUnavailable: string;
  };
}

export const UI_TEXT: Record<AppLanguage, Translations> = {
  en: {
    brandSubtitle: 'Tamil Nadu & Rural EOC',
    nav: {
      operations: 'Operations Map',
      riverFlood: 'River & Flood AI',
      model3d: '3D Basin & Shelter',
      foodShelter: 'Food & Shelter',
      resources: 'Resource Allocation',
      sos: 'SOS, Needs & Missing',
      imagery: 'Satellite & Drone',
      rescue: 'AI Rescue Plan',
      alerts: 'Alerts & Teams',
    },
    actions: {
      broadcastAlert: 'Broadcast Alert',
      aiRescuePlan: 'AI Rescue Plan',
      inspectDroneFeed: 'Inspect Drone & Satellite Feed',
      switchVillage: 'Switch Village:',
      districtFilter: 'TN District:',
    },
    kpi: {
      affectedPopulation: 'Affected Population',
      affectedHouseholds: 'Affected Households',
      floodExtent: 'Flood Extent',
      riverStatus: 'River Status',
      sosReports: 'SOS & Missing Reports',
      rescueTeams: 'Available Rescue Teams',
      shelterCapacity: 'Shelter Capacity',
    },
    tnMonitor: {
      title: 'Tamil Nadu River Basin, Rainfall & Village Flood-Risk Monitor',
      subtitle:
        'Select a Tamil Nadu district or river (Cauvery, Vaigai, Thamirabarani, Adyar, Thenpennai) to view nearby villages, flood-risk status, live weather/rainfall forecast, and water-level simulation.',
      districtLabel: 'Tamil Nadu District:',
      selectRiverPrompt: 'Select River Basin (Auto-loads Nearby Villages & Flood-Risk Info)',
      waterLevelTitle: 'River Water-Level Monitoring',
      rainfallTitle: 'Rainfall Monitoring & 72h Forecast',
      nearbyVillagesTitle: 'Nearby Villages & Flood-Risk Information',
      forecastTitle: '72h Flood-Risk Prediction',
    },
    riskLabels: {
      criticalFlood: 'Critical Flood',
      highRisk: 'High Risk',
      moderateWatch: 'Moderate Watch',
      lowSafe: 'Low / Safe',
    },
    dataHonesty: {
      bannerTitle: 'Source Transparency:',
      liveWeatherLabel: 'Live Weather & Forecast: Open-Meteo / GloFAS API',
      demoNotice: 'Village & River Gauge Scenarios: Demo / Estimated Baseline',
      govtUnavailable: 'Official TN WRD / CWC Live Sensors: Unavailable (Using Demo Baseline)',
    },
  },
  ta: {
    brandSubtitle: 'தமிழ்நாடு பேரிடர் கட்டுப்பாட்டு மையம்',
    nav: {
      operations: 'செயல்பாட்டு வரைபடம்',
      riverFlood: 'ஆறு & வெள்ள நுண்ணறிவு',
      model3d: '3D ஆற்று & முகாம் மாதிரி',
      foodShelter: 'உணவு & முகாம்',
      resources: 'வள ஒதுக்கீடு',
      sos: 'SOS, தேவைகள் & காணாமல் போனோர்',
      imagery: 'செயற்கைக்கோள் & ட்ரோன்',
      rescue: 'AI மீட்புத் திட்டம்',
      alerts: 'எச்சரிக்கைகள் & குழுக்கள்',
    },
    actions: {
      broadcastAlert: 'அவசர எச்சரிக்கை அனுப்பு',
      aiRescuePlan: 'AI மீட்புத் திட்டம்',
      inspectDroneFeed: 'ட்ரோன் & செயற்கைக்கோள் காட்சி',
      switchVillage: 'கிராமம் மாற்று:',
      districtFilter: 'தமிழ்நாடு மாவட்டம்:',
    },
    kpi: {
      affectedPopulation: 'பாதிக்கப்பட்ட மக்கள்',
      affectedHouseholds: 'பாதிக்கப்பட்ட குடும்பங்கள்',
      floodExtent: 'வெள்ளப் பரப்பு',
      riverStatus: 'ஆற்றின் நிலை',
      sosReports: 'SOS & காணாமல் போனோர்',
      rescueTeams: 'தயார் மீட்புக் குழுக்கள்',
      shelterCapacity: 'முகாம் இடவசதி',
    },
    tnMonitor: {
      title: 'தமிழ்நாடு ஆற்றுப் படுகை, மழை மற்றும் கிராம வெள்ள-அபாய கண்காணிப்பு',
      subtitle:
        'தமிழ்நாடு மாவட்டம் அல்லது ஆற்றை (காவிரி, வைகை, தாமிரபரணி, அடையாறு, தென்பெண்ணை) தேர்வு செய்தால் அருகிலுள்ள கிராமங்கள் மற்றும் வெள்ள அபாய விவரங்கள் தானாக காட்டப்படும்.',
      districtLabel: 'தமிழ்நாடு மாவட்டம்:',
      selectRiverPrompt: 'ஆற்றுப் படுகையைத் தேர்ந்தெடுக்கவும் (அருகிலுள்ள கிராமங்கள் தானாக வரும்)',
      waterLevelTitle: 'ஆற்று நீர்மட்ட கண்காணிப்பு',
      rainfallTitle: 'மழை அளவு & 72 மணி நேர முன்னறிவிப்பு',
      nearbyVillagesTitle: 'அருகிலுள்ள கிராமங்கள் & வெள்ள-அபாய நிலை',
      forecastTitle: '72 மணி நேர வெள்ள அபாய கணிப்பு',
    },
    riskLabels: {
      criticalFlood: 'அபாய வெள்ளம்',
      highRisk: 'அதிக ஆபத்து',
      moderateWatch: 'மிதமான கண்காணிப்பு',
      lowSafe: 'பாதுகாப்பானது',
    },
    dataHonesty: {
      bannerTitle: 'தகவல் மூல வெளிப்படைத்தன்மை:',
      liveWeatherLabel: 'நேரடி வானிலை & மழை முன்னறிவிப்பு: Open-Meteo / GloFAS API',
      demoNotice: 'கிராம & நீர்மட்ட காட்சிகள்: மாதிரி / மதிப்பிடப்பட்ட தரவு (Demo)',
      govtUnavailable: 'அரசு TN WRD / CWC நேரடி சென்சார்கள்: இணைக்கப்படவில்லை (மாதிரி அடிப்படை)',
    },
  },
};

export function translateRiskLabel(
  riskLabel: 'Critical Flood' | 'High Risk' | 'Moderate Watch' | 'Low / Safe',
  lang: AppLanguage
): string {
  const dict = UI_TEXT[lang].riskLabels;
  if (riskLabel === 'Critical Flood') return dict.criticalFlood;
  if (riskLabel === 'High Risk') return dict.highRisk;
  if (riskLabel === 'Moderate Watch') return dict.moderateWatch;
  return dict.lowSafe;
}
