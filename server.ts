import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your key in the Settings > Secrets panel to run live AI analysis.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveLocalAssetImage(imageUrl: string): { data: string; mimeType: string } | null {
  const safeFile = path.basename(imageUrl);
  let candidates: string[] = [];

  if (imageUrl.startsWith('/src/assets/images/')) {
    candidates = [
      path.resolve(__dirname, 'src', 'assets', 'images', safeFile),
      path.resolve(__dirname, 'dist', 'src', 'assets', 'images', safeFile),
    ];
  } else if (imageUrl.startsWith('/assets/aistudio/')) {
    candidates = [
      path.resolve(__dirname, 'public', 'assets', 'aistudio', safeFile),
      path.resolve(__dirname, 'dist', 'assets', 'aistudio', safeFile),
    ];
  } else {
    return null;
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const buffer = fs.readFileSync(candidate);
      const ext = path.extname(safeFile).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      return {
        data: buffer.toString('base64'),
        mimeType,
      };
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/analyze-imagery', async (req, res) => {
    try {
      const body = req.body as {
        imageBase64?: string;
        mimeType?: string;
        imageUrl?: string;
        villageName?: string;
        disasterType?: string;
        sectorName?: string;
      };

      let base64Data = body.imageBase64 || '';
      let mimeType = body.mimeType || 'image/jpeg';

      if (!base64Data && body.imageUrl) {
        const localAsset = resolveLocalAssetImage(body.imageUrl);
        if (!localAsset) {
          res.status(400).json({ error: 'Selected aerial image asset could not be located on the server.' });
          return;
        }
        base64Data = localAsset.data;
        mimeType = localAsset.mimeType;
      }

      if (!base64Data) {
        res.status(400).json({ error: 'No aerial or satellite image data provided for analysis.' });
        return;
      }

      const ai = createGeminiClient();
      const villageContext = body.villageName || 'Rural Village Sector';
      const disasterContext = body.disasterType || 'Flood / Landslide / Cyclone';
      const sectorContext = body.sectorName || 'Primary Survey Frame';

      const prompt = [
        `You are a rural disaster remote-sensing specialist analyzing aerial drone or satellite imagery for ${villageContext} (${disasterContext}, ${sectorContext}).`,
        'Inspect the image carefully and identify real visible features with normalized bounding boxes [ymin, xmin, ymax, xmax] scaled 0 to 1000.',
        'Detect up to 8 key targets across these exact categories: "Damaged Building", "Stranded People", "Stranded Vehicle", or "Blocked Road / Flood Hazard".',
        'Provide realistic counts and damage estimates grounded directly in what is visible in this frame.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction:
            'Output concise, accurate disaster reconnaissance telemetry in JSON. Do not invent detections that are absent from the image.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              damagedBuildingsCount: { type: Type.INTEGER },
              strandedPeopleCount: { type: Type.INTEGER },
              strandedVehiclesCount: { type: Type.INTEGER },
              floodedAreaPercent: { type: Type.INTEGER },
              estimatedDamageUsd: { type: Type.STRING },
              severitySummary: { type: Type.STRING },
              recommendedImmediateAction: { type: Type.STRING },
              detections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    category: { type: Type.STRING },
                    label: { type: Type.STRING },
                    severity: { type: Type.STRING },
                    confidence: { type: Type.INTEGER },
                    details: { type: Type.STRING },
                    box: {
                      type: Type.OBJECT,
                      properties: {
                        ymin: { type: Type.INTEGER },
                        xmin: { type: Type.INTEGER },
                        ymax: { type: Type.INTEGER },
                        xmax: { type: Type.INTEGER },
                      },
                      required: ['ymin', 'xmin', 'ymax', 'xmax'],
                    },
                  },
                  required: ['id', 'category', 'label', 'severity', 'confidence', 'details', 'box'],
                },
              },
            },
            required: [
              'damagedBuildingsCount',
              'strandedPeopleCount',
              'strandedVehiclesCount',
              'floodedAreaPercent',
              'estimatedDamageUsd',
              'severitySummary',
              'recommendedImmediateAction',
              'detections',
            ],
          },
        },
      });

      const rawText = (response.text || '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to analyze aerial imagery.';
      console.error('Aerial imagery analysis error:', error);
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/recommendations', async (req, res) => {
    try {
      const payload = req.body as {
        villageName?: string;
        region?: string;
        disasterType?: string;
        affectedPopulation?: number;
        strandedPopulation?: number;
        vulnerableCount?: number;
        floodDepthMeters?: number;
        zones?: Array<{ id: string; name: string; riskLevel: string; strandedCount: number; accessStatus: string }>;
        teams?: Array<{ id: string; name: string; unitType: string; status: string; crewSize: number }>;
        facilities?: Array<{ name: string; type: string; capacityLabel: string; routeStatus: string }>;
      };

      if (!payload.villageName) {
        res.status(400).json({ error: 'Village context is required to generate rescue priorities.' });
        return;
      }

      const ai = createGeminiClient();
      const prompt = `Generate a prioritized rescue operation plan for ${payload.villageName} (${payload.region || 'Rural Sector'}) experiencing ${payload.disasterType || 'disaster'}.
Operational state:
- Total affected residents: ${payload.affectedPopulation ?? 0}
- Stranded / isolated residents: ${payload.strandedPopulation ?? 0}
- Elderly & pediatric medical priority: ${payload.vulnerableCount ?? 0}
- Peak hazard depth / intensity: ${payload.floodDepthMeters ?? 0}m
- High-risk zones: ${JSON.stringify(payload.zones || [])}
- Available & deployed rescue teams: ${JSON.stringify(payload.teams || [])}
- Nearby shelters & hospitals: ${JSON.stringify(payload.facilities || [])}

Return 4 ranked rescue priorities referencing exact zone IDs/names, team IDs/names, and route conditions provided above.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a rural emergency operations coordinator. Prioritize life-safety, medical evacuation, and impassable road bypasses in clear operational language.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              operationalSummary: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    priorityRank: { type: Type.INTEGER },
                    urgency: { type: Type.STRING },
                    title: { type: Type.STRING },
                    targetZoneId: { type: Type.STRING },
                    targetZoneName: { type: Type.STRING },
                    recommendedTeamId: { type: Type.STRING },
                    recommendedTeamName: { type: Type.STRING },
                    evacuationRoute: { type: Type.STRING },
                    estimatedPeopleAssisted: { type: Type.INTEGER },
                    etaMinutes: { type: Type.INTEGER },
                    rationale: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'priorityRank',
                    'urgency',
                    'title',
                    'targetZoneId',
                    'targetZoneName',
                    'recommendedTeamId',
                    'recommendedTeamName',
                    'evacuationRoute',
                    'estimatedPeopleAssisted',
                    'etaMinutes',
                    'rationale',
                  ],
                },
              },
            },
            required: ['operationalSummary', 'recommendations'],
          },
        },
      });

      const rawText = (response.text || '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate AI rescue recommendations.';
      console.error('Rescue recommendation error:', error);
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/live-hydro-weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      res.status(400).json({ error: 'Valid lat and lon query parameters are required.' });
      return;
    }

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,rain,precipitation,wind_speed_10m&hourly=rain,precipitation_probability&daily=precipitation_sum&forecast_days=3&timezone=Asia%2FKolkata`;
    const floodUrl = `https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lon}&daily=river_discharge,river_discharge_max&forecast_days=5`;

    let weatherData: unknown = null;
    let weatherStatus: 'live' | 'unavailable' = 'unavailable';
    let floodData: unknown = null;
    let floodStatus: 'live' | 'unavailable' = 'unavailable';

    try {
      const wResp = await fetch(weatherUrl, { signal: AbortSignal.timeout(6000) });
      if (wResp.ok) {
        weatherData = await wResp.json();
        weatherStatus = 'live';
      }
    } catch (err) {
      console.warn('Open-Meteo weather fetch unavailable:', err instanceof Error ? err.message : err);
    }

    try {
      const fResp = await fetch(floodUrl, { signal: AbortSignal.timeout(6000) });
      if (fResp.ok) {
        floodData = await fResp.json();
        floodStatus = 'live';
      }
    } catch (err) {
      console.warn('Open-Meteo GloFAS flood fetch unavailable:', err instanceof Error ? err.message : err);
    }

    res.json({
      fetchedAt: new Date().toISOString(),
      coords: [lat, lon],
      weather: {
        status: weatherStatus,
        source: 'Open-Meteo Weather & Forecast API',
        data: weatherData,
      },
      riverDischarge: {
        status: floodStatus,
        source: 'Open-Meteo / Copernicus GloFAS Hydrological Model',
        data: floodData,
      },
      officialGovtGaugeFeed: {
        status: 'unavailable',
        source: 'TN WRD / India CWC Telemetry (No direct institutional API key configured — using labeled demonstration baseline)',
      },
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TerraPulse server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TerraPulse server:', err);
  process.exit(1);
});
