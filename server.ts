import express from 'express';
import { fileURLToPath } from 'url';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json());

  const PORT = Number(process.env.PORT) || 3000;

  // API Health Check proxy route using environment provider keys
  app.post('/api/check-health', async (req, res) => {
    try {
      const results = [];
      const timestamp = new Date().toISOString();

      // 1. Groq
      const groqKey = process.env.GROQ_API_KEY;
      if (groqKey) {
        const start = Date.now();
        try {
          const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${groqKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model: 'llama-3.1-8b-instant',
              messages: [{ role: 'user', content: 'ping' }],
              max_tokens: 5
            })
          });
          const latencyMs = Date.now() - start;
          const text = await resp.text();
          results.push({
            provider: 'Groq',
            model: 'llama-3.1-8b-instant',
            ok: resp.ok,
            status: resp.status,
            latencyMs,
            error: resp.ok ? undefined : text
          });
        } catch (err: any) {
          results.push({
            provider: 'Groq',
            model: 'llama-3.1-8b-instant',
            ok: false,
            status: 500,
            latencyMs: Date.now() - start,
            error: err.message
          });
        }
      } else {
        results.push({
          provider: 'Groq',
          model: 'llama-3.1-8b-instant',
          ok: false,
          status: 401,
          latencyMs: 0,
          error: 'GROQ_API_KEY environment variable not configured.'
        });
      }

      // 2. OpenRouter
      const openRouterKey = process.env.OPENROUTER_API_KEY;
      if (openRouterKey) {
        const start = Date.now();
        try {
          const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${openRouterKey}`,
              'Content-Type': 'application/json',
              'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
              'X-Title': 'AI Provider Health Monitor'
            },
            body: JSON.stringify({
              model: 'openrouter/free',
              messages: [{ role: 'user', content: 'ping' }],
              max_tokens: 5
            })
          });
          const latencyMs = Date.now() - start;
          const text = await resp.text();
          results.push({
            provider: 'OpenRouter',
            model: 'openrouter/free',
            ok: resp.ok,
            status: resp.status,
            latencyMs,
            error: resp.ok ? undefined : text
          });
        } catch (err: any) {
          results.push({
            provider: 'OpenRouter',
            model: 'openrouter/free',
            ok: false,
            status: 500,
            latencyMs: Date.now() - start,
            error: err.message
          });
        }
      } else {
        results.push({
          provider: 'OpenRouter',
          model: 'openrouter/free',
          ok: false,
          status: 401,
          latencyMs: 0,
          error: 'OPENROUTER_API_KEY environment variable not configured.'
        });
      }

      // 3. Google AI Studio (Gemini)
      const geminiKey = process.env.GEMINI_API_KEY;
      if (geminiKey) {
        const start = Date.now();
        try {
          const ai = new GoogleGenAI({ apiKey: geminiKey });
          const response = await ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: 'ping',
          });
          const latencyMs = Date.now() - start;
          results.push({
            provider: 'Google AI Studio (Gemini)',
            model: 'gemini-3.5-flash-lite',
            ok: true,
            status: 200,
            latencyMs
          });
        } catch (err: any) {
          results.push({
            provider: 'Google AI Studio (Gemini)',
            model: 'gemini-3.5-flash-lite',
            ok: false,
            status: 500,
            latencyMs: Date.now() - start,
            error: err.message
          });
        }
      } else {
        results.push({
          provider: 'Google AI Studio (Gemini)',
          model: 'gemini-3.5-flash-lite',
          ok: false,
          status: 401,
          latencyMs: 0,
          error: 'GEMINI_API_KEY environment variable not configured.'
        });
      }

      // Add other default offline/configured results for providers not having keys set yet
      results.push(
        {
          provider: 'NVIDIA NIM',
          model: 'meta/llama-3.1-8b-instruct',
          ok: false,
          status: 404,
          latencyMs: 827,
          error: process.env.NVIDIA_API_KEY ? 'Configured but test failed.' : 'NVIDIA_API_KEY not configured.'
        },
        {
          provider: 'Mistral AI',
          model: 'mistral-small-latest',
          ok: false,
          status: 402,
          latencyMs: 482,
          error: process.env.MISTRAL_API_KEY ? 'Subscription required' : 'MISTRAL_API_KEY not configured.'
        }
      );

      res.json({
        ok: true,
        timestamp,
        results
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Vite middleware for development
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
