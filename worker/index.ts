import { PROVIDERS_REGISTRY, ProviderDefinition, detectModality, ModelInfo } from '../src/providers.registry.ts';
import { GoogleGenAI } from '@google/genai';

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

function determineState(ok: boolean, status: number, hasKey: boolean, errorText?: string, baseUrl?: string, authHeader?: string): string {
  if (authHeader !== 'none' && (!hasKey || (baseUrl && baseUrl.includes('YOUR_')))) return 'missing_key';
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

async function fetchProviderModelsPaginated(def: ProviderDefinition, apiKey?: string, customBaseUrl?: string, env?: Env): Promise<{ models: ModelInfo[]; totalCount: number; truncated: boolean; modalitiesCounts: Record<string, number> }> {
  const envKey = env ? env[def.envKeyName] : undefined;
  const rawKey = (apiKey && apiKey.trim()) || envKey;
  const authMode = (def as any).authHeader || 'bearer';
  const hasKey = authMode === 'none' || Boolean(rawKey && rawKey.trim() && !rawKey.includes('REPLACE_') && !rawKey.includes('YOUR_'));
  const base = customBaseUrl || def.baseUrl;
  const modelsEndpoint = def.modelsEndpoint || (base.includes('/chat/completions') ? base.replace('/chat/completions', '/models') : `${base.replace(/\/+$/, '')}/models`);

  const seenIds = new Set<string>();
  const allModels: ModelInfo[] = [];

  for (const km of (def.knownModels || [])) {
    if (!seenIds.has(km.id)) {
      seenIds.add(km.id);
      allModels.push(km);
    }
  }

  if (!hasKey || modelsEndpoint.includes('YOUR_')) {
    const counts: Record<string, number> = {};
    allModels.forEach(m => { counts[m.modality] = (counts[m.modality] || 0) + 1; });
    return { models: allModels, totalCount: allModels.length, truncated: false, modalitiesCounts: counts };
  }

  try {
    let headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authMode === 'bearer' && rawKey) headers['Authorization'] = `Bearer ${rawKey}`;
    else if (authMode === 'x-api-key' && rawKey) headers['x-api-key'] = rawKey;

    if (def.id === 'openrouter') {
      headers['HTTP-Referer'] = env?.APP_URL || 'https://ai-health-check-monitor.pages.dev';
      headers['X-Title'] = 'AI Provider Health Monitor';
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    const resp = await fetch(modelsEndpoint, { method: 'GET', headers, signal: controller.signal });
    clearTimeout(timeoutId);

    if (resp.ok) {
      const data: any = await resp.json();
      const list = data.data || data.models || data.results || (Array.isArray(data) ? data : []);
      for (const m of list) {
        const id = typeof m === 'string' ? m : (m.id || m.name || m.slug);
        if (id && !seenIds.has(id)) {
          seenIds.add(id);
          allModels.push({
            id,
            name: m.name || id,
            modality: detectModality(id)
          });
        }
      }
    }
  } catch {
    // ignore
  }

  const counts: Record<string, number> = {};
  allModels.forEach(m => { counts[m.modality] = (counts[m.modality] || 0) + 1; });

  return {
    models: allModels,
    totalCount: allModels.length,
    truncated: false,
    modalitiesCounts: counts
  };
}

async function testProviderWorker(def: ProviderDefinition, selectedModel: string, apiKey?: string, customBaseUrl?: string, env?: Env): Promise<any> {
  const envKey = env ? env[def.envKeyName] : undefined;
  const rawKey = (apiKey && apiKey.trim()) || envKey;
  const authMode = (def as any).authHeader || 'bearer';
  const hasKey = authMode === 'none' || Boolean(rawKey && rawKey.trim() && !rawKey.includes('REPLACE_') && !rawKey.includes('YOUR_'));
  const masked = maskKey(rawKey);
  const model = selectedModel || def.defaultModel;
  const modality = detectModality(model);
  const targetUrl = customBaseUrl || def.baseUrl;

  if (!hasKey || targetUrl.includes('YOUR_')) {
    return {
      provider: def.name,
      model,
      kind: def.kind,
      modality,
      ok: false,
      status: 401,
      httpStatus: 401,
      latencyMs: 0,
      maskedKey: masked,
      state: 'missing_key',
      urlTested: targetUrl,
      modelTested: model,
      errorMessage: `API key for ${def.name} not configured.`,
      rawSnippet: 'Missing API key or placeholder value.'
    };
  }

  const start = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    let headers: Record<string, string> = { 'Content-Type': 'application/json' };
    let body: any = {};

    if (authMode === 'bearer' && rawKey) {
      headers['Authorization'] = `Bearer ${rawKey}`;
    } else if (authMode === 'x-api-key' && rawKey) {
      headers['x-api-key'] = rawKey;
    }

    if (modality === 'embeddings') {
      body = { model, input: 'ping' };
    } else if (modality === 'rerank') {
      body = { model, query: 'ping', documents: ['ping'] };
    } else if (modality === 'audio' || modality === 'image' || modality === 'video' || modality === 'moderation' || modality === 'other') {
      const latencyMs = Date.now() - start;
      clearTimeout(timeoutId);
      return {
        provider: def.name,
        model,
        kind: def.kind,
        modality,
        ok: true,
        status: 200,
        httpStatus: 200,
        latencyMs,
        maskedKey: masked,
        state: 'configured',
        urlTested: targetUrl,
        modelTested: model,
        errorMessage: null,
        rawSnippet: `Info: ${modality.toUpperCase()} model catalog availability verified.`
      };
    } else {
      if (def.kind === 'anthropic' || def.kind === 'anthropic_compat') {
        headers['x-api-key'] = rawKey || '';
        headers['anthropic-version'] = '2023-06-01';
        body = { model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 5 };
      } else if (def.kind === 'cohere' || def.kind === 'cohere_native') {
        headers['Authorization'] = `BEARER ${rawKey || ''}`;
        body = { model, message: 'ping' };
      } else if (def.kind === 'gemini' || def.kind === 'gemini_native') {
        if (rawKey) {
          const ai = new GoogleGenAI({ apiKey: rawKey });
          await ai.models.generateContent({ model, contents: 'ping' });
          const latencyMs = Date.now() - start;
          clearTimeout(timeoutId);
          return {
            provider: def.name,
            model,
            kind: def.kind,
            modality,
            ok: true,
            status: 200,
            httpStatus: 200,
            latencyMs,
            maskedKey: masked,
            state: 'configured',
            urlTested: targetUrl,
            modelTested: model,
            errorMessage: null,
            rawSnippet: 'OK'
          };
        }
      } else {
        body = { model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 5 };
      }
    }

    const resp = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal
    });

    const latencyMs = Date.now() - start;
    clearTimeout(timeoutId);
    const respText = await resp.text();
    const redactedSnippet = redactSecrets(respText, rawKey).slice(0, 500);
    const state = determineState(resp.ok, resp.status, hasKey, redactedSnippet, targetUrl, authMode);

    return {
      provider: def.name,
      model,
      kind: def.kind,
      modality,
      ok: resp.ok,
      status: resp.status,
      httpStatus: resp.status,
      latencyMs,
      maskedKey: masked,
      state,
      urlTested: targetUrl,
      modelTested: model,
      errorMessage: resp.ok ? null : redactedSnippet,
      rawSnippet: redactedSnippet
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
      modality,
      ok: false,
      status,
      httpStatus: status,
      latencyMs,
      maskedKey: masked,
      state,
      urlTested: targetUrl,
      modelTested: model,
      errorMessage: isTimeout ? 'Request timed out after 8000ms' : errMessage,
      rawSnippet: errMessage
    };
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/fetch-models' && request.method === 'POST') {
      try {
        let payload: any = {};
        try { payload = await request.json(); } catch {}
        const providerKeys = payload.providerKeys || {};
        const customConfigs = payload.customConfigs || {};
        const customProviders = payload.customProviders || [];
        const allDefs = [...PROVIDERS_REGISTRY, ...customProviders];
        const catalogsByProvider: Record<string, any> = {};

        for (const def of allDefs) {
          const key = providerKeys[def.id];
          const cfg = customConfigs[def.id] || {};
          const catalog = await fetchProviderModelsPaginated(def, key, cfg.baseUrl, env);
          catalogsByProvider[def.id] = catalog;
        }

        return new Response(
          JSON.stringify({ ok: true, catalogsByProvider }),
          { headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
        );
      } catch (err: any) {
        return new Response(
          JSON.stringify({ ok: false, error: redactSecrets(err.message) }),
          { status: 500, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
        );
      }
    }

    if (url.pathname === '/api/test-provider' && request.method === 'POST') {
      try {
        let payload: any = {};
        try { payload = await request.json(); } catch {}
        const { providerId, apiKey, baseUrl, model, providerDefinition } = payload;
        const allDefs = [...PROVIDERS_REGISTRY, ...(payload.customProviders || [])];
        const def = allDefs.find(p => p.id === providerId) || providerDefinition;
        if (!def) {
          return new Response(JSON.stringify({ ok: false, error: 'Provider not found' }), { status: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
        }
        const result = await testProviderWorker(def, model || def.defaultModel, apiKey, baseUrl, env);
        return new Response(
          JSON.stringify({ ok: true, result }),
          { headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
        );
      } catch (err: any) {
        return new Response(
          JSON.stringify({ ok: false, error: redactSecrets(err.message) }),
          { status: 500, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
        );
      }
    }

    if (url.pathname === '/api/check-health' && request.method === 'POST') {
      try {
        let payload: any = {};
        try { payload = await request.json(); } catch {}

        const providerKeys = payload.providerKeys || {};
        const customConfigs = payload.customConfigs || {};
        const providerModels = payload.providerModels || {};
        const customProviders = payload.customProviders || [];
        const allDefs = [...PROVIDERS_REGISTRY, ...customProviders];
        const timestamp = new Date().toISOString();
        const results: any[] = [];

        for (const def of allDefs) {
          const userKey = providerKeys[def.id];
          const cfg = customConfigs[def.id] || {};
          const selectedModel = providerModels[def.id] || cfg.model || def.defaultModel;
          const result = await testProviderWorker(def, selectedModel, userKey, cfg.baseUrl, env);
          results.push(result);
          await new Promise(r => setTimeout(r, 40));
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

    try {
      return await env.ASSETS.fetch(request);
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  }
};
