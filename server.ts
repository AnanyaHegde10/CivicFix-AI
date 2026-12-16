import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const SEED_ASSETS_DIR = path.resolve(ROOT_DIR, 'src', 'assets', 'images');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_CATEGORIES = [
  'Garbage & Sanitation',
  'Road & Pothole',
  'Water Leakage',
  'Drainage & Flooding',
  'Streetlight & Electrical',
  'Public Infrastructure',
] as const;

const ALLOWED_DEPARTMENTS = [
  'Sanitation & Solid Waste',
  'Roads & Civil Works',
  'Water Supply & Sewerage',
  'Stormwater & Drainage',
  'Street Lighting & Power',
  'Municipal Engineering',
] as const;

const ALLOWED_URGENCIES = ['Low', 'Medium', 'High', 'Critical'] as const;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function resolveLocalAsset(imageUrl: string): { buffer: Buffer; mimeType: string } | null {
  if (imageUrl.startsWith('/api/uploads/')) {
    const filename = imageUrl.slice('/api/uploads/'.length);
    if (!/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(filename)) return null;
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) return null;
    const ext = path.extname(filename).slice(1).toLowerCase();
    return { buffer: fs.readFileSync(resolved), mimeType: EXT_TO_MIME[ext] || 'image/jpeg' };
  }
  if (imageUrl.startsWith('/src/assets/images/')) {
    const filename = imageUrl.slice('/src/assets/images/'.length);
    if (!/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(filename)) return null;
    const resolved = path.resolve(SEED_ASSETS_DIR, filename);
    if (!resolved.startsWith(SEED_ASSETS_DIR + path.sep) || !fs.existsSync(resolved)) return null;
    const ext = path.extname(filename).slice(1).toLowerCase();
    return { buffer: fs.readFileSync(resolved), mimeType: EXT_TO_MIME[ext] || 'image/jpeg' };
  }
  return null;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'CivicFix AI' });
  });

  // Serve uploaded photos safely with path confinement
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_\-]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Image not found' });
      return;
    }
    const ext = path.extname(filename).slice(1).toLowerCase();
    res.setHeader('Content-Type', EXT_TO_MIME[ext] || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // Upload complaint or resolution photo (returns clean URL path so Firestore stays compact)
  app.post('/api/uploads', (req, res) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid image format. Accepted formats: JPEG, PNG, WebP.' });
        return;
      }
      const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      const base64Data = match[2];
      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({ error: 'Image size must be between 1 byte and 4 MB.' });
        return;
      }
      const ext = MIME_TO_EXT[mimeType] || 'jpg';
      const fileId = crypto.randomUUID();
      const filename = `${fileId}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid storage path.' });
        return;
      }
      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({ url: `/api/uploads/${filename}` });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Failed to store uploaded image.' });
    }
  });

  // Gemini AI visual triage endpoint via @google/genai Interactions API
  app.post('/api/analyze-complaint', async (req, res) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini AI key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets, or classify fields manually.',
        });
        return;
      }

      const notes = typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 600) : '';
      let base64Image = '';
      let mimeType = 'image/jpeg';

      if (typeof req.body?.dataUrl === 'string' && req.body.dataUrl.length > 0) {
        const match = req.body.dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          res.status(400).json({ error: 'Unsupported image encoding. Use JPEG, PNG, or WebP.' });
          return;
        }
        mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
        base64Image = match[2];
      } else if (typeof req.body?.imageUrl === 'string' && req.body.imageUrl.length > 0) {
        const localAsset = resolveLocalAsset(req.body.imageUrl);
        if (!localAsset) {
          res.status(400).json({ error: 'Referenced image could not be loaded for analysis.' });
          return;
        }
        mimeType = localAsset.mimeType;
        base64Image = localAsset.buffer.toString('base64');
      } else {
        res.status(400).json({ error: 'Please attach or select a complaint photo to analyze.' });
        return;
      }

      const promptText = [
        'Inspect this citizen-submitted municipal photo carefully.',
        notes ? `Citizen notes: "${notes}"` : '',
        'Detect civic problems such as garbage/overflowing waste, potholes/road cracks, water leakage, drainage/flooding, broken streetlights/electrical poles, or damaged public infrastructure.',
        'Classify into the exact allowed category, responsible municipal department, and urgency level.',
        'Provide a concise, objective municipal inspection title, brief summary, detected issue labels, confidence (0-100), and any public safety hazard note.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'You are CivicFix AI, a municipal infrastructure triage specialist. Analyze photos accurately and conservatively, never fabricate issues not visible in the image, and output strictly matching JSON.',
        generation_config: {
          thinking_level: 'low',
        },
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Image,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              detectedIssues: {
                type: 'array',
                items: { type: 'string' },
                description: '2 to 4 concise detected physical issues visible in the photo.',
              },
              recommendedCategory: {
                type: 'string',
                enum: [...ALLOWED_CATEGORIES],
              },
              recommendedDepartment: {
                type: 'string',
                enum: [...ALLOWED_DEPARTMENTS],
              },
              recommendedUrgency: {
                type: 'string',
                enum: [...ALLOWED_URGENCIES],
              },
              confidence: {
                type: 'number',
                description: 'Confidence percentage from 0 to 100.',
              },
              suggestedTitle: {
                type: 'string',
                description: 'Clear municipal ticket title (max 90 chars).',
              },
              summary: {
                type: 'string',
                description: '2-sentence inspection summary for municipal triage (max 280 chars).',
              },
              safetyHazard: {
                type: 'string',
                description: 'Brief note on immediate pedestrian, traffic, or electrical hazard if present.',
              },
            },
            required: [
              'detectedIssues',
              'recommendedCategory',
              'recommendedDepartment',
              'recommendedUrgency',
              'confidence',
              'suggestedTitle',
              'summary',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini AI returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const category = ALLOWED_CATEGORIES.includes(parsed.recommendedCategory)
        ? parsed.recommendedCategory
        : 'Public Infrastructure';
      const department = ALLOWED_DEPARTMENTS.includes(parsed.recommendedDepartment)
        ? parsed.recommendedDepartment
        : 'Municipal Engineering';
      const urgency = ALLOWED_URGENCIES.includes(parsed.recommendedUrgency)
        ? parsed.recommendedUrgency
        : 'Medium';
      const detectedIssues = Array.isArray(parsed.detectedIssues)
        ? parsed.detectedIssues.map((s: unknown) => String(s).slice(0, 80)).slice(0, 6)
        : [];
      const confidence = Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 85)));

      res.json({
        detectedIssues,
        recommendedCategory: category,
        recommendedDepartment: department,
        recommendedUrgency: urgency,
        confidence,
        suggestedTitle: String(parsed.suggestedTitle || 'Reported Municipal Infrastructure Issue').slice(0, 140),
        summary: String(parsed.summary || 'Visual triage completed.').slice(0, 400),
        safetyHazard: parsed.safetyHazard ? String(parsed.safetyHazard).slice(0, 200) : undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI analysis failed';
      console.error('Gemini analysis error:', err);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Rate limit')) {
        res.status(429).json({
          error:
            'Gemini AI rate limit reached. Please wait a moment and retry, or adjust the classification fields manually below.',
        });
        return;
      }
      const status = msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY') ? 403 : 502;
      res.status(status).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicFix AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CivicFix AI server:', err);
  process.exit(1);
});
