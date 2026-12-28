import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import rawProducts from './src/data/rawProducts.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();

app.use(express.json({ limit: '4mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 180_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function mapGeminiError(error: unknown): { status: number; message: string; code: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  if (rawMessage === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      code: 'API_KEY_MISSING',
      message:
        'Gemini API key is not configured. Select a billing-enabled API key in Settings > Secrets to use this feature.',
    };
  }
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message:
        'API quota exceeded or this model requires a billing-enabled API key. Check Settings > Secrets to select a paid key.',
    };
  }
  if (
    rawMessage.includes('403') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message:
        'The current Gemini API key does not have access to this model. Please verify or update your key in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    code: 'UPSTREAM_ERROR',
    message: rawMessage || 'Unable to complete the AI request right now.',
  };
}

const VALID_IMAGE_SIZES = new Set(['1K', '2K', '4K']);
const VALID_ASPECT_RATIOS = new Set(['1:1', '4:3', '16:9', '3:4']);

// High-Quality Product Studio Image Generation (gemini-nano-banana-3, 1K / 2K / 4K)
app.post('/api/ai/generate-image', async (req, res) => {
  try {
    const { prompt, imageSize = '1K', aspectRatio = '4:3', productContext } = req.body ?? {};
    if (typeof prompt !== 'string' || prompt.trim().length < 5 || prompt.trim().length > 1000) {
      res.status(400).json({ error: 'Please provide a descriptive prompt between 5 and 1000 characters.' });
      return;
    }
    const normalizedSize = typeof imageSize === 'string' && VALID_IMAGE_SIZES.has(imageSize) ? imageSize : '1K';
    const normalizedRatio =
      typeof aspectRatio === 'string' && VALID_ASPECT_RATIOS.has(aspectRatio) ? aspectRatio : '4:3';

    const fullPrompt =
      typeof productContext === 'string' && productContext.trim()
        ? `Commercial studio hardware photography for ElectroMartBD product "${productContext.trim()}": ${prompt.trim()}. Clean matte neutral backdrop, crisp PCB and metallic details, soft diffused lighting, no text watermark.`
        : prompt.trim();

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-nano-banana-3',
      input: fullPrompt,
      response_format: {
        type: 'image',
        aspect_ratio: normalizedRatio as '1:1' | '4:3' | '16:9' | '3:4',
        image_size: normalizedSize as '1K' | '2K' | '4K',
      },
      store: false,
    });

    const img = interaction.output_image;
    if (!img?.data) {
      res.status(502).json({
        error: `Image generation returned no visual output (status: ${interaction.status ?? 'unknown'}).`,
      });
      return;
    }

    const mimeType = img.mime_type || 'image/png';
    res.json({
      imageUrl: `data:${mimeType};base64,${img.data}`,
      mimeType,
      imageSize: normalizedSize,
      aspectRatio: normalizedRatio,
      model: 'gemini-nano-banana-3',
    });
  } catch (error) {
    console.error('[POST /api/ai/generate-image] failed:', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
  }
});

const catalogSummary = (
  rawProducts as Array<{ i: number; n: string; p: number; cat: string; s: string; box: string }>
)
  .map((item) => `[#${item.i}] ${item.n} — ৳${item.p} (${item.cat})`)
  .join('\n');

// Deep Engineering Project & BOM Advisor (gemini-4-carbon, thinking_level: "high", NO max_output_tokens)
app.post('/api/ai/project-advisor', async (req, res) => {
  try {
    const { query, budgetBdt, ownedItems } = req.body ?? {};
    if (typeof query !== 'string' || query.trim().length < 5 || query.trim().length > 2000) {
      res.status(400).json({ error: 'Please enter a project question between 5 and 2000 characters.' });
      return;
    }

    const budgetLine =
      typeof budgetBdt === 'number' && Number.isFinite(budgetBdt) && budgetBdt > 0
        ? `Target budget: ৳${Math.round(budgetBdt)} BDT.`
        : 'No fixed BDT ceiling specified.';
    const ownedLine =
      Array.isArray(ownedItems) && ownedItems.length > 0
        ? `Components the student already owns: ${ownedItems.slice(0, 20).join(', ')}.`
        : 'Student has not listed any pre-owned components.';

    const systemInstruction = [
      'You are the Senior Electronics & Robotics Build Advisor for ElectroMartBD in Dhaka, Bangladesh.',
      'Give rigorous, safety-conscious engineering recommendations using ONLY parts from the ElectroMartBD catalog below when recommending shop SKUs, and clearly flag any missing external items (batteries, chassis screws, USB cables, resistors, relays) that the shop listing does not include.',
      'Always mention part IDs in the format [#ID] so the storefront can let the user add recommended parts directly to their cart.',
      'Check logic voltage compatibility (3.3V vs 5V), current draw, power supply safety, and warn against recycled 18650 cells ([#15]) for high-drain motor builds.',
      'Format your answer cleanly with headings: 1. Architecture & Compatibility Check, 2. Recommended ElectroMartBD Parts (with [#ID] and BDT prices), 3. Wiring & Power Safety Plan, 4. Missing Extras to Confirm.',
      '',
      'ElectroMartBD Verified Catalog (49 items + Uno kit variants #49 Obstacle Robot + Uno ৳2000, #50 RFID Attendance + Uno ৳850):',
      catalogSummary,
    ].join('\n');

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-4-carbon',
      input: `${query.trim()}\n\n${budgetLine}\n${ownedLine}`,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'high',
      },
      store: false,
    });

    const answer = interaction.output_text?.trim() ?? '';
    const thoughtSummaries: string[] = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'thought' && Array.isArray(step.summary)) {
        const text = step.summary
          .filter((block): block is { type: 'text'; text: string } => block.type === 'text' && typeof block.text === 'string')
          .map((block) => block.text)
          .join('');
        if (text.trim()) {
          thoughtSummaries.push(text.trim());
        }
      }
    }

    // Extract referenced catalog IDs like [#0], [#22], [#49]
    const idMatches = new Set<number>();
    const regex = /\[#(\d{1,2})\]/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(answer)) !== null) {
      const id = Number(match[1]);
      if (id >= 0 && id <= 50) {
        idMatches.add(id);
      }
    }

    res.json({
      answer,
      thoughtSummary: thoughtSummaries.join('\n\n'),
      recommendedIds: Array.from(idMatches),
      model: 'gemini-4-carbon',
      thinkingLevel: 'high',
    });
  } catch (error) {
    console.error('[POST /api/ai/project-advisor] failed:', error);
    const mapped = mapGeminiError(error);
    res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'electromartbd' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*splat', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ElectroMartBD server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
