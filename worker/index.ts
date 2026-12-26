import { PROVIDERS_REGISTRY, ProviderDefinition } from '../src/providers.registry.ts';

export interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  [key: string]: any;
}

function maskKey(key?: string): string {
  if (!key || !key.trim()) return 'Not Configured';
  const trimmed = key.trim();
  if (trimmed.startsWith('REPLACE_') || trimmed.includes('YOUR_')) return 'Placeholder / Unconfigured';
  if (trimmed.length <= 8) return '****' + trimmed.slice(-2);
  return trimmed.slice(0, 4) + '...' + trimmed.slice(-4);
}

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

async function testProviderWorker(def: ProviderDefinition, apiKey?: string, customBaseUrl?: string, customModel?: string, env?: Env): Promise<any> {
  const envKey = env ? env[def.envKeyName] : undefined;
  const rawKey = (apiKey && apiKey.trim()) || envKey;
  const hasKey = Boolean(rawKey && rawKey.trim() && !rawKey.includes('REPLACE_') && !rawKey.includes('YOUR_'));
  const masked = maskKey(rawKey);
  const baseUrl = customBaseUrl || def.baseUrl;
  const model = customModel || def.defaultModel;

  if (!hasKey || baseUrl.includes('YOUR_')) {
    return {
      provider: def.name,
      model,
      kind: def.kind,
      ok: false,
      status: 401,
      latencyMs: 0,
      maskedKey: masked,
      state: 'missing_key',
      error: `API key for ${def.name} not configured (skipped).`
    };
  }

  const start = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    let headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    let body: any = {};

    if (def.kind === 'openai_compat' || def.kind === 'gemini') {
      headers['Authorization'] = `Bearer ${rawKey}`;
      body = {
        model,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 5
      };
      if (def.id === 'openrouter') {
        headers['HTTP-Referer'] = env?.APP_URL || 'https://ai-health-check-monitor.pages.dev';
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
        model,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 5
      };
    } else if (def.kind === 'cohere') {
      headers['Authorization'] = `BEARER ${rawKey || ''}`;
      body = {
        model,
        message: 'ping'
      };
    } else {
      headers['Authorization'] = `Bearer ${rawKey || ''}`;
      body = { prompt: 'ping' };
    }

    const resp = await fetch(baseUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal
    });

    const latencyMs = Date.now() - start;
    clearTimeout(timeoutId);
    const respText = await resp.text();
    const redactedError = resp.ok ? undefined : redactSecrets(respText, rawKey);
    const state = determineState(resp.ok, resp.status, hasKey, redactedError, baseUrl);

    return {
      provider: def.name,
      model,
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
      model,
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

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    const url = new URL(request.url);

    // Handle API Health Check route
    if (url.pathname === '/api/check-health' && request.method === 'POST') {
      try {
        let payload: any = {};
        try {
          payload = await request.json();
        } catch {
          // empty body is fine
        }

        const providerKeys = payload.providerKeys || {};
        const customConfigs = payload.customConfigs || {};
        const timestamp = new Date().toISOString();
        const results: any[] = [];

        // Sequentially or in batches with short delay to avoid rate limits
        for (const def of PROVIDERS_REGISTRY) {
          const userKey = providerKeys[def.id];
          const cfg = customConfigs[def.id] || {};
          const result = await testProviderWorker(def, userKey, cfg.baseUrl, cfg.model, env);
          results.push(result);
          // small delay between requests
          await new Promise(r => setTimeout(r, 50));
        }

        const skippedCount = results.filter(r => r.state === 'skipped' || r.state === 'missing_key').length;

        const responseHeaders = new Headers({
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        });

        return new Response(
          JSON.stringify({
            ok: true,
            timestamp,
            skipped: skippedCount,
            results
          }),
          { headers: responseHeaders }
        );
      } catch (err: any) {
        return new Response(
          JSON.stringify({ ok: false, error: redactSecrets(err.message) }),
          { status: 500, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
        );
      }
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        }
      });
    }

    // Serve static assets for all other routes
    try {
      return await env.ASSETS.fetch(request);
    } catch (e: any) {
      return new Response('Not Found', { status: 404 });
    }
  }
};
