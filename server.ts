import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import traccarSendHandler from './api/traccar/send.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/traccar/send', async (req: Request, res: Response) => {
    await traccarSendHandler(req, res);
  });

  app.post('/api/gemini/route', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const systemInstruction = `
        You are an expert GIS assistant.
        Your task is to generate valid GPX (GPS Exchange Format) XML data based on the user's request.
        The GPX should contain a <trk> with a <trkseg> containing a reasonable number of <trkpt> (track points) to simulate a path.

        GUIDELINES:
        1. If the user specifies a city (e.g., Warsaw, London), use real coordinate ranges for that city.
        2. If the user specifies a distance (e.g., 35km), ensure the path is long enough by creating a winding route or a loop.
        3. Ensure the path follows logical road-like or path-like structures (not jumping randomly).
        4. Return ONLY the raw GPX XML string. Do not use Markdown code blocks.
        5. Include 'lat', 'lon', and 'ele' (altitude) attributes.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Generate a GPX route for: ${prompt}. Make it detailed (approx 50-100 points) to ensure a smooth simulation for longer distances.`,
        config: {
          systemInstruction,
          temperature: 0.3,
        }
      });

      let text = response.text || '';
      text = text.replace(/```xml/g, '').replace(/```gpx/g, '').replace(/```/g, '').trim();
      return res.json({ gpx: text });
    } catch (error: any) {
      return res.status(500).json({ error: error?.message || 'Failed to generate route.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Horyzont GPX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
