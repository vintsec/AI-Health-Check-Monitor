import express from 'express';
import { fileURLToPath } from 'url';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { PROVIDERS_REGISTRY, ProviderDefinition } from './src/providers.registry.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper to mask keys securely
function maskKey(key?: string): string {
  if (!key || !key.trim()) return 'Not Configured';
  const trimmed = key.trim();
  if (trimmed.startsWith('REPLACE_') || trimmed.includes('YOUR_')) return 'Placeholder / Unconfigured';
  if (trimmed.length <= 8) return '****' + trimmed.slice(-2);
  return trimmed.slice(0, 4) + '...' + trimmed.slice(-4);
}

// Redact secret values from error strings
function redactSecrets(text?: string, key?: string): string {
  if (!text) return '';
  let cleaned = text;
  if (key && key.length > 5) {
    cleaned = cleaned.split(key).join('[REDACTED_KEY]');
  }
  return cleaned
    .replace(/sk-[a-zA-Z0-9-_]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/Bearer\s+[a-zA-Z0-9-_.]+/gi, 'Bearer [REDACTED_TOKEN]');
}

// Determine status category state
function determineState(ok: boolean, status: number, hasKey: boolean, errorText?: string, baseUrl?: string): string {
  if (!hasKey || (baseUrl && baseUrl.includes('YOUR_'))) return 'missing_key';
  if (baseUrl && baseUrl.startsWith('https://YOUR_')) return 'skipped';
  if (ok) return 'configured';
  if (status === 429) return 'quota_429';
  if (status === 401 || status === 403) return 'auth_401_403';
  if (status >= 500) return 'outage_5xx';
  if (errorText && (errorText.includes('timeout') || errorText.includes('ENOTFOUND') || errorText.includes('ECONNREFUSED'))) {
    return 'network_error';
  }
  return 'network_error';
}

async function testProvider(def: ProviderDefinition, env: Record<string, string | undefined>): Promise<any> {
  const rawKey = env[def.envKeyName];
  const hasKey = Boolean(rawKey && rawKey.trim() && !rawKey.includes('REPLACE_') && !rawKey.includes('YOUR_'));
  const masked = maskKey(rawKey);

  if (!hasKey || def.baseUrl.includes('YOUR_')) {
    return {
      provider: def.name,
      model: def.defaultModel,
      kind: def.kind,
      ok: false,
      status: 401,
      latencyMs: 0,
      maskedKey: masked,
      state: 'missing_key',
      error: `${def.envKeyName} is missing or contains placeholder value.`
    };
  }

  const start = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    if (def.kind === 'gemini') {
      const ai = new GoogleGenAI({ apiKey: rawKey });
      await ai.models.generateContent({
        model: def.defaultModel,
        contents: 'ping',
      });
      const latencyMs = Date.now() - start;
      clearTimeout(timeoutId);
      return {
        provider: def.name,
        model: def.defaultModel,
        kind: def.kind,
        ok: true,
        status: 200,
        latencyMs,
        maskedKey: masked,
        state: 'configured'
      };
    }

    let headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    let body: any = {};

    if (def.kind === 'openai_compat') {
      headers['Authorization'] = `Bearer ${rawKey}`;
      body = {
        model: def.defaultModel,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 5
      };
      if (def.id === 'openrouter') {
        headers['HTTP-Referer'] = env.APP_URL || 'http://localhost:3000';
        headers['X-Title'] = 'AI Provider Health Monitor';
      } else if (def.id === 'portkey') {
        headers['x-portkey-api-key'] = rawKey || '';
      } else if (def.id === 'helicone') {
        headers['Helicone-Auth'] = `Bearer ${rawKey || ''}`;
      } else if (def.id === 'azure_openai') {
        headers['api-key'] = rawKey || '';
      }
    } else if (def.kind === 'anthropic') {
      headers['x-api-key'] = rawKey || '';
      headers['anthropic-version'] = '2023-06-01';
      body = {
        model: def.defaultModel,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 5
      };
    } else if (def.kind === 'cohere') {
      headers['Authorization'] = `BEARER ${rawKey}`;
      body = {
        model: def.defaultModel,
        message: 'ping'
      };
    } else {
      headers['Authorization'] = `Bearer ${rawKey}`;
      body = { prompt: 'ping' };
    }

    const resp = await fetch(def.baseUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal
    });

    const latencyMs = Date.now() - start;
    clearTimeout(timeoutId);
    const respText = await resp.text();
    const redactedError = resp.ok ? undefined : redactSecrets(respText, rawKey);
    const state = determineState(resp.ok, resp.status, hasKey, redactedError, def.baseUrl);

    return {
      provider: def.name,
      model: def.defaultModel,
      kind: def.kind,
      ok: resp.ok,
      status: resp.status,
      latencyMs,
      maskedKey: masked,
      state,
      error: redactedError
    };
  } catch (err: any) {
    clearTimeout(timeoutId);
    const latencyMs = Date.now() - start;
    const errMessage = redactSecrets(err.message || String(err), rawKey);
    const isTimeout = err.name === 'AbortError' || errMessage.includes('aborted');
    const status = isTimeout ? 504 : 500;
    const state = isTimeout ? 'outage_5xx' : 'network_error';

    return {
      provider: def.name,
      model: def.defaultModel,
      kind: def.kind,
      ok: false,
      status,
      latencyMs,
      maskedKey: masked,
      state,
      error: isTimeout ? 'Request timed out after 8000ms' : errMessage
    };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Explicit CORS handling
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  const PORT = Number(process.env.PORT) || 3000;

  // Health check endpoint with bounded concurrency (limit 6)
  app.post('/api/check-health', async (req, res) => {
    try {
      const timestamp = new Date().toISOString();
      const results: any[] = [];
      const concurrencyLimit = 6;

      for (let i = 0; i < PROVIDERS_REGISTRY.length; i += concurrencyLimit) {
        const chunk = PROVIDERS_REGISTRY.slice(i, i + concurrencyLimit);
        const chunkResults = await Promise.all(
          chunk.map(def => testProvider(def, process.env))
        );
        results.push(...chunkResults);
      }

      const skippedCount = results.filter(r => r.state === 'skipped' || r.state === 'missing_key').length;

      res.json({
        ok: true,
        timestamp,
        skipped: skippedCount,
        results
      });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: redactSecrets(err.message) });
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
