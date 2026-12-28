/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Activity, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Search, 
  ArrowUpDown, 
  FileJson, 
  RefreshCw, 
  Clock, 
  Copy, 
  Check, 
  Server, 
  Terminal, 
  Code,
  ShieldAlert,
  X,
  Upload,
  Key,
  Globe,
  Download,
  FileText,
  Sliders,
  Layers,
  Sparkles,
  Eye,
  EyeOff,
  RotateCcw,
  Play,
  CheckSquare,
  Plus,
  Trash2,
  Edit
} from 'lucide-react';
import { PROVIDERS_REGISTRY, ProviderDefinition, ModelInfo, ModelModality, SKILL_PRESETS, resolveSkillModelSelection } from './providers.registry.ts';
import JSZip from 'jszip';

interface ApiResult {
  provider: string;
  model: string;
  kind: string;
  modality?: string;
  ok: boolean;
  status: number;
  httpStatus?: number;
  latencyMs: number;
  maskedKey?: string;
  state?: string;
  error?: string;
  urlTested?: string;
  modelTested?: string;
  errorMessage?: string;
  rawSnippet?: string;
}

interface DashboardPayload {
  ok: boolean;
  timestamp: string;
  skipped?: number;
  results: ApiResult[];
}

const INITIAL_DATA: DashboardPayload = {
  "ok": true,
  "timestamp": "2026-12-04T11:03:37.261Z",
  "skipped": 35,
  "results": PROVIDERS_REGISTRY.map(p => ({
    provider: p.name,
    model: p.defaultModel,
    kind: p.kind,
    modality: 'chat',
    ok: p.id === 'openrouter' || p.id === 'gemini',
    status: (p.id === 'openrouter' || p.id === 'gemini') ? 200 : 401,
    httpStatus: (p.id === 'openrouter' || p.id === 'gemini') ? 200 : 401,
    latencyMs: (p.id === 'openrouter' || p.id === 'gemini') ? 210 : 0,
    maskedKey: 'Not Configured',
    state: (p.id === 'openrouter' || p.id === 'gemini') ? 'configured' : 'missing_key',
    error: (p.id === 'openrouter' || p.id === 'gemini') ? undefined : 'API key not configured (skipped).'
  }))
};

const STORAGE_KEYS_KEY = 'ai_monitor_provider_keys';
const STORAGE_CONFIGS_KEY = 'ai_monitor_custom_configs';
const STORAGE_MODELS_KEY = 'fetchedModelsByProvider';
const STORAGE_SELECTED_MODELS_KEY = 'ai_monitor_selected_models';
const STORAGE_CUSTOM_PROVIDERS_KEY = 'ai_monitor_custom_providers';

const SKILL_MD_CONTENT = `---
name: ai-health-check
description: Multi-provider LLM API health check monitor and sequential runner for Antigravity CLI and Agensi
---

# AI Health Check Skill

## Security & Secret Hygiene Rules
1. **Never hardcode API keys or secrets** in scripts or checked-in code.
2. **Read keys from local environment variables** or securely load them via \`--env-file\` (e.g. \`.env\`).
3. **Never paste live API keys or tokens into chat** or LLM prompt windows.
4. **Separate \`skipped\` from \`failing\`**: Endpoints without configured keys are categorized as \`skipped\` or \`missing_key\`, distinct from active runtime failures (\`quota_429\`, \`auth_401_403\`, \`outage_5xx\`, \`network_error\`).

## Dry-Run & Paced Spot-Check Commands
Run the sequential health check runner with live API calls and 100ms pacing:
\`\`\`bash
node check-seq.mjs --live --delay-ms=100
\`\`\`

Target specific providers:
\`\`\`bash
node check-seq.mjs --live --providers groq,openai,gemini
\`\`\`

Load from a custom \`.env\` file:
\`\`\`bash
node check-seq.mjs --live --env-file=.env.production
\`\`\`
`;

const PROVIDERS_JSON_CONTENT = JSON.stringify([
  {
    "id": "groq",
    "name": "Groq",
    "family": "frontier",
    "defaultModel": "llama-3.1-8b-instant",
    "baseUrl": "https://api.groq.com/openai/v1/chat/completions",
    "modelsEndpoint": "https://api.groq.com/openai/v1/models",
    "envKeyName": "GROQ_API_KEY",
    "kind": "openai_compat",
    "authHeader": "bearer"
  },
  {
    "id": "openrouter",
    "name": "OpenRouter",
    "family": "gateway",
    "defaultModel": "openrouter/free",
    "baseUrl": "https://openrouter.ai/api/v1/chat/completions",
    "modelsEndpoint": "https://openrouter.ai/api/v1/models",
    "envKeyName": "OPENROUTER_API_KEY",
    "kind": "openai_compat",
    "authHeader": "bearer"
  },
  {
    "id": "openai",
    "name": "OpenAI",
    "family": "frontier",
    "defaultModel": "gpt-4o-mini",
    "baseUrl": "https://api.openai.com/v1/chat/completions",
    "modelsEndpoint": "https://api.openai.com/v1/models",
    "envKeyName": "OPENAI_API_KEY",
    "kind": "openai_compat",
    "authHeader": "bearer"
  },
  {
    "id": "anthropic",
    "name": "Anthropic",
    "family": "frontier",
    "defaultModel": "claude-3-5-sonnet-20241022",
    "baseUrl": "https://api.anthropic.com/v1/messages",
    "envKeyName": "ANTHROPIC_API_KEY",
    "kind": "anthropic",
    "authHeader": "x-api-key"
  },
  {
    "id": "gemini",
    "name": "Google AI Studio (Gemini)",
    "family": "frontier",
    "defaultModel": "gemini-3.5-flash-lite",
    "baseUrl": "https://generativelanguage.googleapis.com/v1beta",
    "envKeyName": "GEMINI_API_KEY",
    "kind": "gemini",
    "authHeader": "none"
  },
  {
    "id": "cohere",
    "name": "Cohere",
    "family": "frontier",
    "defaultModel": "command",
    "baseUrl": "https://api.cohere.com/v1/chat",
    "modelsEndpoint": "https://api.cohere.com/v1/models",
    "envKeyName": "COHERE_API_KEY",
    "kind": "cohere",
    "authHeader": "bearer"
  },
  {
    "id": "custom-gateway",
    "name": "Custom Gateway",
    "family": "gateway",
    "defaultModel": "default-model",
    "baseUrl": "https://REPLACE_WITH_GATEWAY_URL/v1/chat/completions",
    "envKeyName": "CUSTOM_GATEWAY_API_KEY",
    "kind": "openai_compat",
    "authHeader": "bearer"
  }
], null, 2);

const CHECK_SEQ_JS_CONTENT = [
  "#!/usr/bin/env node",
  "import fs from 'node:fs';",
  "import path from 'node:path';",
  "import process from 'node:process';",
  "",
  "function maskKey(key) {",
  "  if (!key || !key.trim()) return 'Not Configured';",
  "  const trimmed = key.trim();",
  "  if (trimmed.startsWith('REPLACE_') || trimmed.includes('YOUR_')) return 'Placeholder / Unconfigured';",
  "  if (trimmed.length <= 8) return '****' + trimmed.slice(-2);",
  "  return trimmed.slice(0, 4) + '...' + trimmed.slice(-4);",
  "}",
  "",
  "function redactSecrets(text, key) {",
  "  if (!text) return '';",
  "  let cleaned = text;",
  "  if (key && key.length > 5) {",
  "    cleaned = cleaned.split(key).join('[REDACTED_KEY]');",
  "  }",
  "  return cleaned",
  "    .replace(/sk-[a-zA-Z0-9-_]{20,}/g, '[REDACTED_API_KEY]')",
  "    .replace(/Bearer\\s+[a-zA-Z0-9-_.]+/gi, 'Bearer [REDACTED_TOKEN]');",
  "}",
  "",
  "function determineState(ok, status, hasKey, errorText, baseUrl, authHeader) {",
  "  if (authHeader !== 'none' && (!hasKey || (baseUrl && baseUrl.includes('YOUR_')))) return 'missing_key';",
  "  if (baseUrl && (baseUrl.startsWith('https://YOUR_') || baseUrl.includes('REPLACE_WITH_GATEWAY_URL'))) return 'skipped';",
  "  if (ok) return 'configured';",
  "  if (status === 429) return 'quota_429';",
  "  if (status === 401 || status === 403) return 'auth_401_403';",
  "  if (status >= 500) return 'outage_5xx';",
  "  return 'network_error';",
  "}",
  "",
  "function loadEnvFile(envPath) {",
  "  try {",
  "    if (fs.existsSync(envPath)) {",
  "      const content = fs.readFileSync(envPath, 'utf8');",
  "      content.split(/\\r?\\n/).forEach(line => {",
  "        const parts = line.split('=');",
  "        if (parts.length >= 2) {",
  "          const key = parts[0].trim();",
  "          const val = parts.slice(1).join('=').trim().replace(/^[\"']|[\"']$/g, '');",
  "          if (key && !process.env[key]) {",
  "            process.env[key] = val;",
  "          }",
  "        }",
  "      });",
  "    }",
  "  } catch (e) {",
  "    console.warn('Warning: Could not load env file:', e.message);",
  "  }",
  "}",
  "",
  "async function main() {",
  "  const args = process.argv.slice(2);",
  "  const getArg = (name, def) => {",
  "    const idx = args.findIndex(a => a === name || a.startsWith(name + '='));",
  "    if (idx === -1) return def;",
  "    const item = args[idx];",
  "    if (item.includes('=')) return item.split('=')[1];",
  "    return args[idx + 1] || def;",
  "  };",
  "",
  "  const isLive = args.includes('--live');",
  "  const envFile = getArg('--env-file', '.env');",
  "  const delayMs = parseInt(getArg('--delay-ms', '50'), 10);",
  "  const providerFilter = getArg('--providers', '');",
  "",
  "  loadEnvFile(envFile);",
  "",
  "  const registryPath = path.resolve(process.cwd(), 'providers.json');",
  "  if (!fs.existsSync(registryPath)) {",
  "    console.error('Error: providers.json not found at root.');",
  "    process.exit(1);",
  "  }",
  "",
  "  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));",
  "  const targetProviders = providerFilter",
  "    ? providerFilter.split(',').map(s => s.trim().toLowerCase())",
  "    : [];",
  "",
  "  const providersToTest = registry.filter(p => {",
  "    if (targetProviders.length > 0 && !targetProviders.includes(p.id.toLowerCase())) {",
  "      return false;",
  "    }",
  "    return true;",
  "  });",
  "",
  "  console.log('\\n🚀 Starting AI Health Check (' + providersToTest.length + ' providers)... [Live: ' + isLive + ']\\n');",
  "",
  "  for (const def of providersToTest) {",
  "    const rawKey = process.env[def.envKeyName] || '';",
  "    const hasKey = def.authHeader === 'none' || Boolean(rawKey && rawKey.trim() && !rawKey.includes('REPLACE_') && !rawKey.includes('YOUR_'));",
  "    const masked = maskKey(rawKey);",
  "    const targetUrl = def.baseUrl;",
  "    const model = def.defaultModel;",
  "",
  "    if (!isLive || !hasKey || targetUrl.includes('REPLACE_') || targetUrl.includes('YOUR_')) {",
  "      const state = (!hasKey || targetUrl.includes('REPLACE_')) ? 'skipped' : 'missing_key';",
  "      console.log('[SKIPPED] ' + def.name.padEnd(25) + ' -> ' + state + ' (' + masked + ')');",
  "      continue;",
  "    }",
  "",
  "    const start = Date.now();",
  "    const controller = new AbortController();",
  "    const timeout = setTimeout(() => controller.abort(), 8000);",
  "",
  "    try {",
  "      let headers = { 'Content-Type': 'application/json' };",
  "      let body = {};",
  "",
  "      if (def.authHeader === 'bearer' && rawKey) {",
  "        headers['Authorization'] = 'Bearer ' + rawKey;",
  "      } else if (def.authHeader === 'x-api-key' && rawKey) {",
  "        headers['x-api-key'] = rawKey;",
  "      }",
  "",
  "      if (def.kind === 'anthropic' || def.kind === 'anthropic_compat') {",
  "        headers['x-api-key'] = rawKey;",
  "        headers['anthropic-version'] = '2023-06-01';",
  "        body = { model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 5 };",
  "      } else if (def.kind === 'cohere' || def.kind === 'cohere_native') {",
  "        headers['Authorization'] = 'BEARER ' + rawKey;",
  "        body = { model, message: 'ping' };",
  "      } else if (def.kind === 'gemini' || def.kind === 'gemini_native') {",
  "        const geminiUrl = targetUrl + '/models/' + model + ':generateContent?key=' + rawKey;",
  "        body = { contents: [{ parts: [{ text: 'ping' }] }] };",
  "        const resp = await fetch(geminiUrl, {",
  "          method: 'POST',",
  "          headers: { 'Content-Type': 'application/json' },",
  "          body: JSON.stringify(body),",
  "          signal: controller.signal",
  "        });",
  "        const latencyMs = Date.now() - start;",
  "        clearTimeout(timeout);",
  "        const ok = resp.ok;",
  "        const status = resp.status;",
  "        const text = await resp.text();",
  "        const state = determineState(ok, status, hasKey, text, targetUrl, def.authHeader);",
  "        console.log('[' + (ok ? 'OK' : 'FAIL') + '] ' + def.name.padEnd(25) + ' -> Status: ' + status + ' | Latency: ' + latencyMs + 'ms | State: ' + state);",
  "        if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));",
  "        continue;",
  "      } else {",
  "        body = { model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 5 };",
  "      }",
  "",
  "      const resp = await fetch(targetUrl, {",
  "        method: 'POST',",
  "        headers,",
  "        body: JSON.stringify(body),",
  "        signal: controller.signal",
  "      });",
  "",
  "      const latencyMs = Date.now() - start;",
  "      clearTimeout(timeout);",
  "      const respText = await resp.text();",
  "      const ok = resp.ok;",
  "      const status = resp.status;",
  "      const state = determineState(ok, status, hasKey, respText, targetUrl, def.authHeader);",
  "",
  "      console.log('[' + (ok ? 'OK' : 'FAIL') + '] ' + def.name.padEnd(25) + ' -> Status: ' + status + ' | Latency: ' + latencyMs + 'ms | State: ' + state);",
  "    } catch (err) {",
  "      clearTimeout(timeout);",
  "      const latencyMs = Date.now() - start;",
  "      const errMessage = redactSecrets(err.message || String(err), rawKey);",
  "      const isTimeout = err.name === 'AbortError' || errMessage.includes('aborted');",
  "      const status = isTimeout ? 504 : 500;",
  "      const state = isTimeout ? 'outage_5xx' : 'network_error';",
  "      console.log('[ERROR] ' + def.name.padEnd(25) + ' -> ' + state + ' (' + errMessage + ')');",
  "    }",
  "",
  "    if (delayMs > 0) {",
  "      await new Promise(r => setTimeout(r, delayMs));",
  "    }",
  "  }",
  "  console.log('\\n========================================\\nDone.\\n========================================\\n');",
  "}",
  "main().catch(err => { console.error('Fatal error:', err); process.exit(1); });",
].join("\\n");

export default function App() {
  const [customProviders, setCustomProviders] = useState<ProviderDefinition[]>([]);
  const allProviders = useMemo(() => [...PROVIDERS_REGISTRY, ...customProviders], [customProviders]);

  // Skill Packager states
  const [isSkillPackagerOpen, setIsSkillPackagerOpen] = useState(false);
  const [packagerTab, setPackagerTab] = useState<'manifest' | 'registry' | 'runner'>('manifest');

  const scanHygiene = (text: string): string | null => {
    if (text.includes('%PDF')) return 'Error: PDF marker detected in export payload.';
    if (/sk-[a-zA-Z0-9-_]{20,}/.test(text)) return 'Error: Raw OpenAI API key prefix (sk-) detected!';
    if (/AIza[a-zA-Z0-9-_]{35}/.test(text)) return 'Error: Raw Google AI Studio key prefix (AIza) detected!';
    if (/gsk_[a-zA-Z0-9-_]{20,}/.test(text)) return 'Error: Raw Groq API key prefix (gsk_) detected!';
    if (/Bearer\\s+[a-zA-Z0-9-_.]/.test(text)) return 'Error: Raw Bearer token detected!';
    if (/^[A-Z0-9_]+=(AIza|sk-|gsk_|ey[JbN]).*$/m.test(text)) return 'Error: \`.env\` style credential assignment detected!';
    return null;
  };

  const downloadFile = (filename: string, content: string) => {
    const err = scanHygiene(content);
    if (err) {
      alert('Hygiene Gate Blocked Download: ' + err);
      return;
    }
    const blob = new Blob([content], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadZipBundle = async () => {
    const allContent = SKILL_MD_CONTENT + PROVIDERS_JSON_CONTENT + CHECK_SEQ_JS_CONTENT;
    const err = scanHygiene(allContent);
    if (err) {
      alert('Hygiene Gate Blocked ZIP Bundle: ' + err);
      return;
    }

    const zip = new JSZip();
    zip.file('SKILL.md', SKILL_MD_CONTENT);
    zip.file('providers.json', PROVIDERS_JSON_CONTENT);
    zip.file('check-seq.mjs', CHECK_SEQ_JS_CONTENT);

    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ai-health-check.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const [data, setData] = useState<DashboardPayload>(INITIAL_DATA);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'working' | 'failing' | 'configured' | 'skipped' | 'missing_key' | 'quota_429' | 'auth_401_403' | 'outage_5xx' | 'network_error'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'latency-asc' | 'latency-desc' | 'name' | 'status'>('default');
  
  // LocalStorage states
  const [providerKeys, setProviderKeys] = useState<Record<string, string>>({});
  const [customConfigs, setCustomConfigs] = useState<Record<string, { baseUrl?: string; model?: string }>>({});
  const [fetchedCatalogs, setFetchedCatalogs] = useState<Record<string, { models: ModelInfo[]; totalCount: number; truncated: boolean; modalitiesCounts: Record<string, number> }>>({});
  const [providerModels, setProviderModels] = useState<Record<string, string>>({}); // providerId -> selectedModelId
  const [isFetchingModels, setIsFetchingModels] = useState(false);

  // Add Custom Provider Form States
  const [isAddCustomOpen, setIsAddCustomOpen] = useState(false);
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [customEnvKeyName, setCustomEnvKeyName] = useState('');
  const [customProtocol, setCustomProtocol] = useState<'openai_compat' | 'anthropic' | 'gemini' | 'cohere' | 'custom_http'>('openai_compat');
  const [customBaseUrl, setCustomBaseUrl] = useState('');
  const [customModelsUrl, setCustomModelsUrl] = useState('');
  const [customDefaultModel, setCustomDefaultModel] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [customAuthHeader, setCustomAuthHeader] = useState<'bearer' | 'x-api-key' | 'none'>('bearer');
  const [customCategory, setCustomCategory] = useState<'frontier' | 'open_weights' | 'gateway' | 'cloud' | 'regional'>('frontier');

  // Full-screen Configure Keys states
  const [isConfigureKeysOpen, setIsConfigureKeysOpen] = useState(false);
  const [configSearch, setConfigSearch] = useState('');
  const [configFilter, setConfigFilter] = useState<'all' | 'configured' | 'failing'>('all');
  const [showKeyMap, setShowKeyMap] = useState<Record<string, boolean>>({}); // providerId -> boolean
  const [individualTestResults, setIndividualTestResults] = useState<Record<string, any>>({}); // providerId -> test result object
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);

  // Skill Importer & Auto-Selector states
  const [isSkillImportOpen, setIsSkillImportOpen] = useState(false);
  const [skillImportText, setSkillImportText] = useState('');
  const [selectedCliTarget, setSelectedCliTarget] = useState('Claude CLI');
  const [skillAutoResult, setSkillAutoResult] = useState<any>(null);

  // Modal states
  const [rawModalItem, setRawModalItem] = useState<ApiResult | null>(null);
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [isModelPickerOpen, setIsModelPickerOpen] = useState(false);
  const [selectedProviderForPicker, setSelectedProviderForPicker] = useState<string>(PROVIDERS_REGISTRY[0].id);
  const [modelPickerModalityTab, setModelPickerModalityTab] = useState<string>('all');
  const [modelPickerSearch, setModelPickerSearch] = useState('');
  const [customModelInput, setCustomModelInput] = useState('');

  const [isSkillExportOpen, setIsSkillExportOpen] = useState(false);
  const [jsonInputText, setJsonInputText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [keysImportExportText, setKeysImportExportText] = useState('');
  const [keysImportError, setKeysImportError] = useState<string | null>(null);
  const [copiedRaw, setCopiedRaw] = useState(false);
  const [copiedSkill, setCopiedSkill] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [liveCheckNotice, setLiveCheckNotice] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<any>(null);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const savedKeys = localStorage.getItem(STORAGE_KEYS_KEY);
      if (savedKeys) setProviderKeys(JSON.parse(savedKeys));
      const savedConfigs = localStorage.getItem(STORAGE_CONFIGS_KEY);
      if (savedConfigs) setCustomConfigs(JSON.parse(savedConfigs));
      const savedModels = localStorage.getItem(STORAGE_MODELS_KEY);
      if (savedModels) setFetchedCatalogs(JSON.parse(savedModels));
      const savedSelectedModels = localStorage.getItem(STORAGE_SELECTED_MODELS_KEY);
      if (savedSelectedModels) setProviderModels(JSON.parse(savedSelectedModels));
      const savedCustom = localStorage.getItem(STORAGE_CUSTOM_PROVIDERS_KEY);
      if (savedCustom) setCustomProviders(JSON.parse(savedCustom));
    } catch {
      // ignore
    }
  }, []);

  const saveToStorage = (keys: typeof providerKeys, configs: typeof customConfigs, selModels: typeof providerModels) => {
    try {
      localStorage.setItem(STORAGE_KEYS_KEY, JSON.stringify(keys));
      localStorage.setItem(STORAGE_CONFIGS_KEY, JSON.stringify(configs));
      localStorage.setItem(STORAGE_SELECTED_MODELS_KEY, JSON.stringify(selModels));
    } catch {
      // ignore
    }
  };

  const saveCustomProviders = (list: ProviderDefinition[]) => {
    try {
      setCustomProviders(list);
      localStorage.setItem(STORAGE_CUSTOM_PROVIDERS_KEY, JSON.stringify(list));
    } catch {}
  };

  const handleSaveCustomProvider = () => {
    if (!customName.trim()) {
      alert('Provider name is required');
      return;
    }
    if (!customBaseUrl.trim()) {
      alert('Base URL endpoint is required');
      return;
    }
    const slug = customEnvKeyName.trim() || (customName.toUpperCase().replace(/[^A-Z0-9]/g, '_') + '_API_KEY');
    const id = editingCustomId || ('custom_' + Math.random().toString(36).slice(2, 9));
    const def: ProviderDefinition = {
      id,
      name: customName.trim(),
      family: customCategory,
      defaultModel: customDefaultModel.trim() || 'default-model',
      baseUrl: customBaseUrl.trim(),
      modelsEndpoint: customModelsUrl.trim() || undefined,
      envKeyName: slug,
      kind: customProtocol,
      knownModels: customDefaultModel.trim() ? [{ id: customDefaultModel.trim(), modality: 'chat' }] : [{ id: 'default-model', modality: 'chat' }]
    };

    if (customApiKey.trim()) {
      const updatedKeys = { ...providerKeys, [id]: customApiKey.trim() };
      setProviderKeys(updatedKeys);
      saveToStorage(updatedKeys, customConfigs, providerModels);
    }

    if (editingCustomId) {
      const updated = customProviders.map(cp => cp.id === editingCustomId ? def : cp);
      saveCustomProviders(updated);
    } else {
      saveCustomProviders([...customProviders, def]);
    }

    setIsAddCustomOpen(false);
    setEditingCustomId(null);
    setCustomName('');
    setCustomEnvKeyName('');
    setCustomBaseUrl('');
    setCustomModelsUrl('');
    setCustomDefaultModel('');
    setCustomApiKey('');
  };

  const handleDeleteCustomProvider = (id: string) => {
    if (confirm('Are you sure you want to delete this custom provider?')) {
      const updated = customProviders.filter(cp => cp.id !== id);
      saveCustomProviders(updated);
      const updatedKeys = { ...providerKeys };
      delete updatedKeys[id];
      setProviderKeys(updatedKeys);
      saveToStorage(updatedKeys, customConfigs, providerModels);
    }
  };

  const handleEditCustomProvider = (cp: ProviderDefinition) => {
    setEditingCustomId(cp.id);
    setCustomName(cp.name);
    setCustomEnvKeyName(cp.envKeyName);
    setCustomProtocol(cp.kind as any);
    setCustomBaseUrl(cp.baseUrl);
    setCustomModelsUrl(cp.modelsEndpoint || '');
    setCustomDefaultModel(cp.defaultModel || '');
    setCustomApiKey(providerKeys[cp.id] || '');
    setCustomCategory(cp.family);
    setIsAddCustomOpen(true);
  };

  // Debounced catalog fetch on key input
  const triggerAutoCatalogFetch = (currentKeys: Record<string, string>) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(async () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      abortControllerRef.current = new AbortController();

      try {
        const resp = await fetch('/api/fetch-models', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ providerKeys: currentKeys, customConfigs }),
          signal: abortControllerRef.current.signal
        });
        const json = await resp.json();
        if (json.ok && json.catalogsByProvider) {
          setFetchedCatalogs(json.catalogsByProvider);
          localStorage.setItem(STORAGE_MODELS_KEY, JSON.stringify(json.catalogsByProvider));
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          // ignore abort
        }
      }
    }, 600);
  };

  const handleFetchAllCatalogs = async () => {
    setIsFetchingModels(true);
    try {
      const resp = await fetch('/api/fetch-models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerKeys, customConfigs })
      });
      const json = await resp.json();
      if (json.ok && json.catalogsByProvider) {
        setFetchedCatalogs(json.catalogsByProvider);
        localStorage.setItem(STORAGE_MODELS_KEY, JSON.stringify(json.catalogsByProvider));
        setLiveCheckNotice('Successfully fetched full paginated model catalogs across all providers.');
      }
    } catch {
      setLiveCheckNotice('Failed to fetch full model catalogs.');
    } finally {
      setIsFetchingModels(false);
    }
  };

  // Test single provider
  const handleTestSingleProvider = async (def: ProviderDefinition) => {
    setTestingProviderId(def.id);
    const apiKey = providerKeys[def.id] || '';
    const cfg = customConfigs[def.id] || {};
    const model = providerModels[def.id] || cfg.model || def.defaultModel;
    const baseUrl = cfg.baseUrl || def.baseUrl;

    try {
      const resp = await fetch('/api/test-provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: def.id,
          apiKey,
          baseUrl,
          model
        })
      });
      const json = await resp.json();
      if (json.ok && json.result) {
        setIndividualTestResults(prev => ({ ...prev, [def.id]: json.result }));
      }
    } catch (err: any) {
      setIndividualTestResults(prev => ({
        ...prev,
        [def.id]: { ok: false, httpStatus: 500, latencyMs: 0, errorMessage: err.message, urlTested: baseUrl }
      }));
    } finally {
      setTestingProviderId(null);
    }
  };

  const formattedTimestamp = useMemo(() => {
    try {
      const d = new Date(data.timestamp);
      return {
        utc: d.toUTCString(),
        local: d.toLocaleString(),
        iso: data.timestamp
      };
    } catch {
      return { utc: data.timestamp, local: data.timestamp, iso: data.timestamp };
    }
  }, [data.timestamp]);

  const stats = useMemo(() => {
    const results = data.results || [];
    const total = results.length;
    const working = results.filter(r => r.ok).length;
    const failing = total - working;
    
    if (total === 0) return { total: 0, working: 0, failing: 0, fastest: 0, average: 0 };

    const latencies = results.map(r => r.latencyMs).filter(l => typeof l === 'number' && !isNaN(l) && l > 0);
    const fastest = latencies.length > 0 ? Math.min(...latencies) : 0;
    const average = latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;

    return { total, working, failing, fastest, average };
  }, [data]);

  const filteredResults = useMemo(() => {
    let list = [...(data.results || [])];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(r => 
        r.provider.toLowerCase().includes(q) || 
        r.model.toLowerCase().includes(q) ||
        (r.error && r.error.toLowerCase().includes(q))
      );
    }

    if (statusFilter === 'working') {
      list = list.filter(r => r.ok);
    } else if (statusFilter === 'failing') {
      list = list.filter(r => !r.ok);
    } else if (statusFilter !== 'all') {
      list = list.filter(r => r.state === statusFilter);
    }

    if (sortBy === 'latency-asc') {
      list.sort((a, b) => a.latencyMs - b.latencyMs);
    } else if (sortBy === 'latency-desc') {
      list.sort((a, b) => b.latencyMs - a.latencyMs);
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.provider.localeCompare(b.provider));
    } else if (sortBy === 'status') {
      list.sort((a, b) => a.status - b.status);
    }

    return list;
  }, [data, searchQuery, statusFilter, sortBy]);

  const getModalityBadge = (modality?: string) => {
    let color = 'bg-zinc-800 text-zinc-300 border-zinc-700';
    const m = modality || 'other';
    if (m === 'chat') color = 'bg-indigo-950/80 text-indigo-300 border-indigo-800/60';
    else if (m === 'coding') color = 'bg-blue-950/80 text-blue-300 border-blue-800/60';
    else if (m === 'embeddings') color = 'bg-teal-950/80 text-teal-300 border-teal-800/60';
    else if (m === 'audio') color = 'bg-cyan-950/80 text-cyan-300 border-cyan-800/60';
    else if (m === 'image') color = 'bg-pink-950/80 text-pink-300 border-pink-800/60';
    else if (m === 'video') color = 'bg-purple-950/80 text-purple-300 border-purple-800/60';
    else if (m === 'rerank') color = 'bg-amber-950/80 text-amber-300 border-amber-800/60';
    else if (m === 'moderation') color = 'bg-violet-950/80 text-violet-300 border-violet-800/60';

    return (
      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono border uppercase ${color}`}>
        {m}
      </span>
    );
  };

  const getStateBadge = (state?: string, ok?: boolean) => {
    let label = state || (ok ? 'configured' : 'error');
    let color = 'bg-zinc-800 text-zinc-300 border-zinc-700';

    if (label === 'configured') color = 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60';
    else if (label === 'missing_key') color = 'bg-amber-950/80 text-amber-300 border-amber-800/60';
    else if (label === 'quota_429') color = 'bg-orange-950/80 text-orange-300 border-orange-800/60';
    else if (label === 'auth_401_403') color = 'bg-rose-950/80 text-rose-300 border-rose-800/60';
    else if (label === 'outage_5xx') color = 'bg-purple-950/80 text-purple-300 border-purple-800/60';
    else if (label === 'skipped') color = 'bg-blue-950/80 text-blue-300 border-blue-800/60';
    else if (label === 'network_error') color = 'bg-red-950/80 text-red-300 border-red-800/60';

    const displayLabel = label === 'missing_key' ? 'Skipped (no key configured)' : label;

    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium border ${color}`}>
        {displayLabel}
      </span>
    );
  };

  const renderErrorSummary = (item: ApiResult) => {
    if (item.ok) {
      return (
        <span className="text-emerald-400 font-mono text-xs flex items-center gap-1.5 flex-wrap">
          <CheckCircle2 className="w-3.5 h-3.5 inline shrink-0" />
          <span>Success — Completed in {item.latencyMs}ms ({item.maskedKey})</span>
        </span>
      );
    }

    const rawErr = item.error ?? item.errorMessage ?? '';
    let displayMessage = rawErr || 'Empty error body';

    return (
      <div className="flex flex-col gap-1 text-xs">
        <span className="text-rose-300 font-sans line-clamp-2 break-all" title={displayMessage}>
          {displayMessage}
        </span>
        <div className="flex items-center gap-2 mt-0.5 font-mono text-[11px] text-zinc-400 flex-wrap">
          <span>{item.latencyMs}ms</span>
          <span>•</span>
          <span className="text-amber-400">Key: {item.maskedKey}</span>
          <span>•</span>
          <button
            onClick={() => setRawModalItem(item)}
            className="text-indigo-400 hover:text-indigo-300 hover:underline inline-flex items-center gap-1 font-medium cursor-pointer transition-colors"
          >
            <Code className="w-3 h-3" />
            View Raw
          </button>
        </div>
      </div>
    );
  };

  const getStatusBadge = (status: number) => {
    let bg = 'bg-zinc-800 text-zinc-300 border-zinc-700';
    if (status >= 200 && status < 300) bg = 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60';
    else if (status === 402 || status === 429) bg = 'bg-amber-950/80 text-amber-300 border-amber-800/60';
    else if (status >= 400 && status < 500) bg = 'bg-rose-950/80 text-rose-300 border-rose-800/60';
    else if (status >= 500) bg = 'bg-purple-950/80 text-purple-300 border-purple-800/60';

    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold border ${bg}`}>
        {status}
      </span>
    );
  };

  const handleRunLiveCheck = async () => {
    setIsTesting(true);
    setLiveCheckNotice(null);
    try {
      const response = await fetch('/api/check-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerKeys,
          customConfigs,
          providerModels
        })
      });
      const json = await response.json();
      if (json.ok && json.results) {
        setData(json);
        setLiveCheckNotice(`Live check completed successfully across ${json.results.length} providers at ${new Date().toLocaleTimeString()}.`);
      } else {
        throw new Error(json.error || 'Failed to execute live check');
      }
    } catch {
      setLiveCheckNotice('Live check failed or worker route unavailable. Showing current state.');
    } finally {
      setIsTesting(false);
    }
  };

  const handleLoadJsonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setJsonError(null);
    try {
      const parsed = JSON.parse(jsonInputText);
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid JSON root object.');
      }
      if (!Array.isArray(parsed.results)) {
        throw new Error('JSON payload must contain a "results" array.');
      }
      setData({
        ok: typeof parsed.ok === 'boolean' ? parsed.ok : true,
        timestamp: parsed.timestamp || new Date().toISOString(),
        skipped: parsed.skipped || 0,
        results: parsed.results
      });
      setIsJsonModalOpen(false);
      setJsonInputText('');
      setLiveCheckNotice(null);
    } catch (err: any) {
      setJsonError(err.message || 'Failed to parse JSON');
    }
  };

  const copyToClipboard = (text: string, type: 'raw' | 'skill' | 'snippet') => {
    navigator.clipboard.writeText(text);
    if (type === 'skill') {
      setCopiedSkill(true);
      setTimeout(() => setCopiedSkill(false), 2000);
    } else if (type === 'snippet') {
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2000);
    } else {
      setCopiedRaw(true);
      setTimeout(() => setCopiedRaw(false), 2000);
    }
  };

  const currentSelectedProviderDef = PROVIDERS_REGISTRY.find(p => p.id === selectedProviderForPicker) || PROVIDERS_REGISTRY[0];
  const catalogForSelectedProvider = fetchedCatalogs[selectedProviderForPicker] || { models: currentSelectedProviderDef.knownModels, totalCount: currentSelectedProviderDef.knownModels.length, truncated: false, modalitiesCounts: {} };
  const availableModelsForSelectedProvider = catalogForSelectedProvider.models || [];

  const modalityCountsForSelected = useMemo(() => {
    const counts: Record<string, number> = { all: availableModelsForSelectedProvider.length };
    availableModelsForSelectedProvider.forEach(m => {
      counts[m.modality] = (counts[m.modality] || 0) + 1;
    });
    return counts;
  }, [availableModelsForSelectedProvider]);

  const filteredModelsInPicker = useMemo(() => {
    return availableModelsForSelectedProvider.filter(m => {
      if (modelPickerModalityTab !== 'all' && m.modality !== modelPickerModalityTab) return false;
      if (modelPickerSearch.trim()) {
        return m.id.toLowerCase().includes(modelPickerSearch.toLowerCase());
      }
      return true;
    });
  }, [availableModelsForSelectedProvider, modelPickerModalityTab, modelPickerSearch]);

  const generatedSkillBundle = useMemo(() => {
    const skillMd = `---
name: ai-provider-health-checker
description: Standalone local-first CLI checker to audit health across all 37 AI providers.
---
# AI Provider Health Checker CLI
`;
    const checkMjs = `import dotenv from 'dotenv';
dotenv.config();
console.log("CLI Ready");
`;
    return { skillMd, checkMjs };
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans antialiased selection:bg-indigo-600 selection:text-white">
      {/* Top Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/80 backdrop-blur relative md:sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 md:h-16 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          
          <div className="flex items-center justify-between md:justify-start gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-inner shrink-0">
                <Activity className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <h1 className="font-bold text-base md:text-lg tracking-tight text-zinc-100 leading-tight">API Health Monitor</h1>
                <p className="text-[11px] text-zinc-400 font-mono md:hidden mt-0.5">
                  Checked: {formattedTimestamp.local}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 shrink-0">
              37 Providers
            </span>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              onClick={() => setIsConfigureKeysOpen(true)}
              className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-indigo-600/20"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Configure Keys</span>
            </button>

            <button
              onClick={() => setIsModelPickerOpen(true)}
              className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-zinc-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Catalog Picker</span>
            </button>

            <button
              onClick={() => setIsSkillImportOpen(true)}
              className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-zinc-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Import Skills</span>
            </button>

            <button
              onClick={() => setIsSkillPackagerOpen(true)}
              className="px-3 py-2 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-300 border border-indigo-500/30 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-indigo-400" />
              <span>Skill Packager</span>
            </button>

            <button
              onClick={handleRunLiveCheck}
              disabled={isTesting}
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Globe className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
              <span>{isTesting ? 'Pinging...' : 'Run Live Check'}</span>
            </button>
          </div>

          <div className="hidden md:flex items-center text-xs text-zinc-400 font-mono">
            <Clock className="w-3.5 h-3.5 text-zinc-500 mr-1.5" />
            <span>Checked at: <span className="text-zinc-300">{formattedTimestamp.utc}</span></span>
          </div>

        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        
        {liveCheckNotice && (
          <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-4 text-emerald-300 text-xs flex items-center justify-between shadow-sm animate-fadeIn">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{liveCheckNotice}</span>
            </div>
            <button onClick={() => setLiveCheckNotice(null)} className="text-emerald-400 hover:text-emerald-200 text-xs">Dismiss</button>
          </div>
        )}

        {/* Top KPI Summary Row (4 Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl p-4 md:p-5 shadow-sm">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Total APIs Tested</span>
              <Server className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl md:text-3xl font-extrabold text-white font-mono tracking-tight">{stats.total}</span>
              <span className="text-xs text-zinc-500 font-mono">endpoints</span>
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              {data.skipped ?? 0} skipped (no key)
            </div>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl p-4 md:p-5 shadow-sm">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Working Fine</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl md:text-3xl font-extrabold text-emerald-400 font-mono tracking-tight">{stats.working}</span>
              <span className="text-xs text-zinc-500 font-mono">({Math.round((stats.working / (stats.total || 1)) * 100)}%)</span>
            </div>
            <div className="mt-1 text-xs text-emerald-500/90 flex items-center gap-1 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
              Operational
            </div>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl p-4 md:p-5 shadow-sm">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Failing</span>
              <XCircle className="w-4 h-4 text-rose-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl md:text-3xl font-extrabold text-rose-400 font-mono tracking-tight">{stats.failing}</span>
              <span className="text-xs text-zinc-500 font-mono">({Math.round((stats.failing / (stats.total || 1)) * 100)}%)</span>
            </div>
            <div className="mt-1 text-xs text-rose-400/90 flex items-center gap-1 font-medium">
              <ShieldAlert className="w-3.5 h-3.5" />
              Errors / 404 / auth
            </div>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl p-4 md:p-5 shadow-sm">
            <div className="flex items-center justify-between text-zinc-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Fastest / Avg Latency</span>
              <ZapIcon className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl md:text-3xl font-extrabold text-amber-400 font-mono tracking-tight">{stats.fastest} ms</span>
              <span className="text-xs text-zinc-500 font-mono">fastest</span>
            </div>
            <div className="mt-1 text-xs text-zinc-400 font-mono">
              Avg: <span className="text-zinc-200 font-semibold">{stats.average} ms</span>
            </div>
          </div>
        </div>

        {/* Controls & Filtering Section */}
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-xl p-4 flex flex-col gap-3 shadow-sm">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
            <div className="flex items-center bg-zinc-950 p-1 rounded-lg border border-zinc-800 overflow-x-auto w-full lg:w-auto gap-1 pb-1 scrollbar-none">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === 'all' ? 'bg-indigo-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                All ({data.results?.length || 0})
              </button>
              <button
                onClick={() => setStatusFilter('working')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === 'working' ? 'bg-emerald-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Working ({data.results?.filter(r => r.ok).length || 0})
              </button>
              <button
                onClick={() => setStatusFilter('failing')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === 'failing' ? 'bg-rose-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Failing ({data.results?.filter(r => !r.ok).length || 0})
              </button>
              <button
                onClick={() => setStatusFilter('configured')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === 'configured' ? 'bg-emerald-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Configured
              </button>
              <button
                onClick={() => setStatusFilter('missing_key')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === 'missing_key' ? 'bg-amber-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Skipped (no key)
              </button>
              <button
                onClick={() => setStatusFilter('quota_429')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === 'quota_429' ? 'bg-orange-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Quota 429
              </button>
              <button
                onClick={() => setStatusFilter('auth_401_403')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === 'auth_401_403' ? 'bg-rose-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Auth 401/403
              </button>
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Search provider or model..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-4 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition-colors"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')} 
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 text-xs"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80 text-xs">
            <span className="text-zinc-400">
              Showing <span className="text-zinc-200 font-semibold">{filteredResults.length}</span> endpoints
            </span>
            <div className="flex items-center gap-2">
              <span className="text-zinc-400 flex items-center gap-1">
                <ArrowUpDown className="w-3.5 h-3.5" />
                Sort:
              </span>
              <select
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="default">Default Order</option>
                <option value="latency-asc">Latency (Low to High)</option>
                <option value="latency-desc">Latency (High to Low)</option>
                <option value="name">API Name (A-Z)</option>
                <option value="status">HTTP Status Code</option>
              </select>
            </div>
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block bg-zinc-900/80 border border-zinc-800/80 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-950/80 text-zinc-400 text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-3.5 px-4">API Name</th>
                  <th className="py-3.5 px-4">Request</th>
                  <th className="py-3.5 px-4">Response</th>
                  <th className="py-3.5 px-4">State</th>
                  <th className="py-3.5 px-4">API Status</th>
                  <th className="py-3.5 px-4 text-center">Working Fine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-sm">
                {filteredResults.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Terminal className="w-8 h-8 text-zinc-600" />
                        <p className="text-sm font-medium">No API endpoints match your filter criteria.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredResults.map((item, idx) => (
                    <tr 
                      key={idx} 
                      className={`hover:bg-zinc-800/40 transition-colors ${
                        item.ok ? 'bg-emerald-950/10' : 'bg-rose-950/10'
                      }`}
                    >
                      <td className="py-4 px-4 font-semibold text-zinc-100 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${item.ok ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'}`} />
                          <span>{item.provider}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
                            {item.kind}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <code className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-xs font-mono text-indigo-300">
                            {item.model}
                          </code>
                          {getModalityBadge(item.modality)}
                        </div>
                      </td>

                      <td className="py-4 px-4 min-w-[280px]">
                        {renderErrorSummary(item)}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        {getStateBadge(item.state, item.ok)}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        {getStatusBadge(item.status)}
                      </td>

                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        {item.ok ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            Yes
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                            <X className="w-3.5 h-3.5 stroke-[2.5]" />
                            No
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Stacked Card View */}
        <div className="block md:hidden space-y-3">
          {filteredResults.length === 0 ? (
            <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-8 text-center text-zinc-500">
              <Terminal className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
              <p className="text-sm font-medium">No API endpoints match your filter criteria.</p>
            </div>
          ) : (
            filteredResults.map((item, idx) => (
              <div 
                key={idx}
                className={`bg-zinc-900/80 border rounded-xl p-4 space-y-3 shadow-md ${
                  item.ok ? 'border-emerald-800/40 bg-emerald-950/10' : 'border-rose-800/40 bg-rose-950/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.ok ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'}`} />
                    <span className="font-bold text-zinc-100 truncate text-sm">{item.provider}</span>
                    {getModalityBadge(item.modality)}
                  </div>
                  <div>
                    {item.ok ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <Check className="w-3 h-3 stroke-[2.5]" /> Yes
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                        <X className="w-3 h-3 stroke-[2.5]" /> No
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <code className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-xs font-mono text-indigo-300 break-all max-w-full">
                    {item.model}
                  </code>
                  <div className="flex items-center gap-2">
                    {getStateBadge(item.state, item.ok)}
                    {getStatusBadge(item.status)}
                  </div>
                </div>

                <div className="pt-1 text-xs">
                  {renderErrorSummary(item)}
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {/* FULL-SCREEN CONFIGURE KEYS & OVERRIDES VIEW */}
      {isConfigureKeysOpen && (
        <div className="fixed inset-0 z-50 bg-zinc-950 flex flex-col w-screen h-[100dvh] overflow-hidden animate-fadeIn">
          {/* Header */}
          <div className="px-4 sm:px-8 py-4 border-b border-zinc-800 bg-zinc-900 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-base sm:text-lg text-zinc-100">Configure Provider Keys & Overrides</h2>
                <p className="text-xs text-zinc-400 font-mono">
                  {Object.values(providerKeys).filter(Boolean).length} configured • {stats.working} working • {stats.failing} failing
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsConfigureKeysOpen(false)}
              className="text-zinc-400 hover:text-zinc-100 p-2 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Toolbar row */}
          <div className="bg-zinc-900/60 px-4 sm:px-8 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-800">
                {(['all', 'configured', 'failing'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setConfigFilter(tab)}
                    className={`px-3 py-1 rounded-md capitalize transition-colors cursor-pointer ${
                      configFilter === tab ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <button
                onClick={handleFetchAllCatalogs}
                disabled={isFetchingModels}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFetchingModels ? 'animate-spin' : ''}`} />
                <span>Fetch All Models</span>
              </button>

              <button
                onClick={handleRunLiveCheck}
                disabled={isTesting}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Test All Configured</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
              <div className="relative flex-1 md:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search provider..."
                  value={configSearch}
                  onChange={(e) => setConfigSearch(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                onClick={() => {
                  const bundle = JSON.stringify({ providerKeys, customConfigs, providerModels, customProviders }, null, 2);
                  copyToClipboard(bundle, 'raw');
                  alert('Exported configuration JSON to clipboard!');
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
              >
                Export JSON
              </button>
              <button
                onClick={() => {
                  const val = prompt('Paste configuration JSON backup:');
                  if (val) {
                    try {
                      const parsed = JSON.parse(val);
                      if (parsed.providerKeys) setProviderKeys(parsed.providerKeys);
                      if (parsed.customConfigs) setCustomConfigs(parsed.customConfigs);
                      if (parsed.providerModels) setProviderModels(parsed.providerModels);
                      if (parsed.customProviders) {
                        setCustomProviders(parsed.customProviders);
                        localStorage.setItem(STORAGE_CUSTOM_PROVIDERS_KEY, JSON.stringify(parsed.customProviders));
                      }
                      saveToStorage(parsed.providerKeys || providerKeys, parsed.customConfigs || customConfigs, parsed.providerModels || providerModels);
                      alert('Configuration imported successfully!');
                    } catch {
                      alert('Invalid JSON');
                    }
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
              >
                Import JSON
              </button>
              <button
                onClick={() => {
                  setEditingCustomId(null);
                  setCustomName('');
                  setCustomEnvKeyName('');
                  setCustomProtocol('openai_compat');
                  setCustomBaseUrl('');
                  setCustomModelsUrl('');
                  setCustomDefaultModel('');
                  setCustomApiKey('');
                  setCustomAuthHeader('bearer');
                  setCustomCategory('frontier');
                  setIsAddCustomOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Custom Provider</span>
              </button>
            </div>
          </div>

          {/* Provider Cards List - Scrollable */}
          <div className="p-4 sm:p-8 overflow-y-auto space-y-4 flex-1">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {allProviders
                .filter(p => {
                  if (configSearch.trim() && !p.name.toLowerCase().includes(configSearch.toLowerCase())) return false;
                  const hasKey = Boolean(providerKeys[p.id]?.trim());
                  const res = data.results?.find(r => r.provider.toLowerCase() === p.name.toLowerCase());
                  const isWorking = res?.ok;
                  if (configFilter === 'configured' && !hasKey) return false;
                  if (configFilter === 'failing' && (!hasKey || isWorking)) return false;
                  return true;
                })
                .map((p) => {
                  const currentKey = providerKeys[p.id] || '';
                  const cfg = customConfigs[p.id] || {};
                  const activeModel = providerModels[p.id] || cfg.model || p.defaultModel;
                  const activeBaseUrl = cfg.baseUrl || p.baseUrl;
                  const isKeyShown = showKeyMap[p.id] || false;
                  const hasKey = Boolean(currentKey.trim());
                  const res = data.results?.find(r => r.provider.toLowerCase() === p.name.toLowerCase());
                  const testRes = individualTestResults[p.id];
                  const displayRes = testRes || res;

                  let statusDot = 'bg-zinc-500';
                  let statusText = 'Untested';
                  if (!hasKey) {
                    statusDot = 'bg-amber-500';
                    statusText = 'No Key';
                  } else if (displayRes) {
                    if (displayRes.ok) {
                      statusDot = 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]';
                      statusText = 'Working';
                    } else {
                      statusDot = 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]';
                      statusText = 'Failing';
                    }
                  }

                  const catalogModels = (fetchedCatalogs[p.id]?.models || p.knownModels || []);

                  return (
                    <div key={p.id} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 sm:p-5 space-y-4 shadow-md">
                      {/* Header Row */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDot}`} />
                          <span className="font-bold text-sm text-zinc-100 truncate">{p.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
                            {p.envKeyName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-zinc-500 uppercase px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                            {p.family}
                          </span>
                          <span className="text-[10px] font-mono font-semibold text-zinc-300">
                            {statusText}
                          </span>
                          {customProviders.some(cp => cp.id === p.id) && (
                            <div className="flex items-center gap-1 ml-1">
                              <button
                                onClick={() => handleEditCustomProvider(p)}
                                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-indigo-400 text-xs cursor-pointer"
                                title="Edit Custom Provider"
                              >
                                <Edit className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => handleDeleteCustomProvider(p.id)}
                                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-rose-400 text-xs cursor-pointer"
                                title="Delete Custom Provider"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* API Key Row */}
                      <div className="space-y-1">
                        <label className="text-[11px] text-zinc-400 block font-medium">API Key ({p.envKeyName})</label>
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <input
                              type={isKeyShown ? 'text' : 'password'}
                              placeholder={`Enter ${p.envKeyName}...`}
                              value={currentKey}
                              onChange={(e) => {
                                const updated = { ...providerKeys, [p.id]: e.target.value };
                                setProviderKeys(updated);
                                saveToStorage(updated, customConfigs, providerModels);
                                triggerAutoCatalogFetch(updated);
                              }}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 font-mono focus:outline-none focus:border-indigo-500 pr-9"
                            />
                            <button
                              type="button"
                              onClick={() => setShowKeyMap({ ...showKeyMap, [p.id]: !isKeyShown })}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                            >
                              {isKeyShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                          <button
                            onClick={() => {
                              const updated = { ...providerKeys, [p.id]: '' };
                              setProviderKeys(updated);
                              saveToStorage(updated, customConfigs, providerModels);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs transition-colors cursor-pointer shrink-0"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      {/* Base URL Row */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] text-zinc-400 block font-medium">Base URL endpoint</label>
                          <button
                            onClick={() => {
                              const updated = { ...customConfigs, [p.id]: { ...cfg, baseUrl: p.baseUrl } };
                              setCustomConfigs(updated);
                              saveToStorage(providerKeys, updated, providerModels);
                            }}
                            className="text-[10px] text-indigo-400 hover:underline cursor-pointer flex items-center gap-1"
                          >
                            <RotateCcw className="w-2.5 h-2.5" /> Reset Default
                          </button>
                        </div>
                        <input
                          type="text"
                          value={activeBaseUrl}
                          onChange={(e) => {
                            const updated = { ...customConfigs, [p.id]: { ...cfg, baseUrl: e.target.value } };
                            setCustomConfigs(updated);
                            saveToStorage(providerKeys, updated, providerModels);
                          }}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      {/* Model Input & Picker Row */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] text-zinc-400 block font-medium">Active Model ID</label>
                          <button
                            onClick={async () => {
                              setIsFetchingModels(true);
                              try {
                                const resp = await fetch('/api/fetch-models', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ providerKeys, customConfigs })
                                });
                                const json = await resp.json();
                                if (json.ok && json.catalogsByProvider) {
                                  setFetchedCatalogs(json.catalogsByProvider);
                                  localStorage.setItem(STORAGE_MODELS_KEY, JSON.stringify(json.catalogsByProvider));
                                }
                              } finally {
                                setIsFetchingModels(false);
                              }
                            }}
                            className="text-[10px] text-indigo-400 hover:underline cursor-pointer font-mono"
                          >
                            Fetch Models
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={activeModel}
                            onChange={(e) => {
                              const updated = { ...providerModels, [p.id]: e.target.value };
                              setProviderModels(updated);
                              saveToStorage(providerKeys, customConfigs, updated);
                            }}
                            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                          />
                          <select
                            onChange={(e) => {
                              if (e.target.value) {
                                const updated = { ...providerModels, [p.id]: e.target.value };
                                setProviderModels(updated);
                                saveToStorage(providerKeys, customConfigs, updated);
                              }
                            }}
                            value={activeModel}
                            className="bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 font-mono focus:outline-none focus:border-indigo-500 max-w-[140px] cursor-pointer"
                          >
                            <option value="">Select Catalog...</option>
                            {catalogModels.map((m: ModelInfo) => (
                              <option key={m.id} value={m.id}>{m.id} ({m.modality})</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Test Now Button & Inline Diagnostic Box */}
                      <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                        <div className="flex items-center justify-between">
                          <button
                            onClick={() => handleTestSingleProvider(p)}
                            disabled={testingProviderId === p.id}
                            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <Play className={`w-3 h-3 text-indigo-400 ${testingProviderId === p.id ? 'animate-spin' : ''}`} />
                            <span>{testingProviderId === p.id ? 'Testing...' : 'Test Now'}</span>
                          </button>
                          {displayRes && (
                            <div className="flex items-center gap-2 font-mono text-[11px]">
                              <span className={displayRes.ok ? 'text-emerald-400' : 'text-rose-400'}>
                                Status: {displayRes.httpStatus || displayRes.status}
                              </span>
                              <span className="text-zinc-500">•</span>
                              <span className="text-zinc-400">{displayRes.latencyMs}ms</span>
                            </div>
                          )}
                        </div>

                        {displayRes && (
                          <div className="bg-zinc-950 border border-zinc-800/80 rounded-lg p-3 space-y-1.5 font-mono text-[11px]">
                            <div className="text-zinc-400 truncate">
                              <span className="text-zinc-500">URL:</span> {displayRes.urlTested || activeBaseUrl}
                            </div>
                            <div className="text-zinc-400 truncate">
                              <span className="text-zinc-500">Model:</span> {displayRes.modelTested || activeModel}
                            </div>
                            {displayRes.errorMessage && (
                              <div className="text-rose-300 bg-rose-950/40 p-2 rounded border border-rose-900/50 whitespace-pre-wrap break-all">
                                <span className="font-semibold text-rose-400">Error:</span> {displayRes.errorMessage}
                              </div>
                            )}
                            {displayRes.ok && (
                              <div className="text-emerald-400">
                                <span>Success — Response OK</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-4 sm:px-8 py-4 border-t border-zinc-800 bg-zinc-900 flex justify-between items-center shrink-0">
            <span className="text-xs text-zinc-400 font-mono">
              {Object.values(providerKeys).filter(Boolean).length} keys active in browser storage
            </span>
            <button
              onClick={() => setIsConfigureKeysOpen(false)}
              className="px-6 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors cursor-pointer shadow-sm"
            >
              Save & Close
            </button>
          </div>
        </div>
      )}

      {/* Model Catalog Picker Modal */}
      {isModelPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-[95vw] max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-zinc-100">Model Catalog Picker & Modality Tagging</h3>
                  <p className="text-xs text-zinc-400">Complete paginated models catalog fetched across providers.</p>
                </div>
              </div>
              <button
                onClick={() => setIsModelPickerOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-toolbar */}
            <div className="bg-zinc-950/60 px-5 py-3 border-b border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shrink-0">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={selectedProviderForPicker}
                  onChange={(e) => setSelectedProviderForPicker(e.target.value)}
                  className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer w-full sm:w-60"
                >
                  {allProviders.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>

                <button
                  onClick={handleFetchAllCatalogs}
                  disabled={isFetchingModels}
                  className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors cursor-pointer disabled:opacity-50 shrink-0 flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isFetchingModels ? 'animate-spin' : ''}`} />
                  <span>{isFetchingModels ? 'Fetching Pages...' : 'Fetch Full Catalogs'}</span>
                </button>
              </div>

              <div className="w-full sm:w-64">
                <input
                  type="text"
                  placeholder="Search model ID..."
                  value={modelPickerSearch}
                  onChange={(e) => setModelPickerSearch(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Categorized filter pills */}
            <div className="px-5 py-2.5 bg-zinc-950/40 border-b border-zinc-800/60 flex items-center gap-1.5 overflow-x-auto shrink-0 text-xs scrollbar-none whitespace-nowrap">
              <span className="text-zinc-500 mr-1 font-mono">Category:</span>
              {[
                { id: 'all', label: 'All', count: catalogForSelectedProvider.totalCount },
                { id: 'chat', label: 'Chat', count: modalityCountsForSelected['chat'] || 0 },
                { id: 'coding', label: 'Coding', count: modalityCountsForSelected['coding'] || 0 },
                { id: 'embeddings', label: 'Embeddings', count: modalityCountsForSelected['embeddings'] || 0 },
                { id: 'audio', label: 'Audio', count: modalityCountsForSelected['audio'] || 0 },
                { id: 'image', label: 'Image', count: modalityCountsForSelected['image'] || 0 },
                { id: 'video', label: 'Video', count: modalityCountsForSelected['video'] || 0 },
                { id: 'rerank', label: 'Rerank', count: modalityCountsForSelected['rerank'] || 0 },
                { id: 'other', label: 'Other', count: modalityCountsForSelected['other'] || 0 }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setModelPickerModalityTab(tab.id)}
                  className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer uppercase text-[11px] whitespace-nowrap inline-flex items-center gap-1.5 ${
                    modelPickerModalityTab === tab.id ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="px-1.5 py-0.2 rounded bg-black/30 text-[10px] font-mono">{tab.count}</span>
                </button>
              ))}
            </div>

            {/* Model list */}
            <div className="p-5 overflow-y-auto space-y-2 flex-1">
              <div className="space-y-2">
                {filteredModelsInPicker.length === 0 ? (
                  <div className="text-center py-8 text-zinc-500 text-xs">
                    No models found in this category. Use manual custom ID below.
                  </div>
                ) : (
                  filteredModelsInPicker.map((m, idx) => {
                    const isSelected = providerModels[selectedProviderForPicker] === m.id;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                          isSelected ? 'bg-indigo-950/40 border-indigo-500 text-white' : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1" onClick={() => {
                          const updated = { ...providerModels, [selectedProviderForPicker]: m.id };
                          setProviderModels(updated);
                          saveToStorage(providerKeys, customConfigs, updated);
                        }}>
                          <code className="font-mono text-xs text-indigo-300 truncate">{m.id}</code>
                          {getModalityBadge(m.modality)}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => {
                              const updated = { ...providerModels, [selectedProviderForPicker]: m.id };
                              setProviderModels(updated);
                              saveToStorage(providerKeys, customConfigs, updated);
                            }}
                            className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                              isSelected ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                            }`}
                          >
                            {isSelected ? 'Primary' : 'Select'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Manual Custom ID input */}
              <div className="pt-4 border-t border-zinc-800/80 space-y-2">
                <label className="text-xs text-zinc-400 block font-semibold">Or set custom model ID for {currentSelectedProviderDef.name}:</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. custom-model-v2"
                    value={customModelInput}
                    onChange={(e) => setCustomModelInput(e.target.value)}
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={() => {
                      if (customModelInput.trim()) {
                        const updated = { ...providerModels, [selectedProviderForPicker]: customModelInput.trim() };
                        setProviderModels(updated);
                        saveToStorage(providerKeys, customConfigs, updated);
                        setCustomModelInput('');
                        alert('Custom model assigned!');
                      }
                    }}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium cursor-pointer"
                  >
                    Set Custom
                  </button>
                </div>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-between items-center shrink-0">
              <span className="text-xs text-zinc-400 font-mono">
                Catalog total: {catalogForSelectedProvider.totalCount} models {catalogForSelectedProvider.truncated ? '(truncated)' : ''}
              </span>
              <button
                onClick={() => setIsModelPickerOpen(false)}
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors cursor-pointer shadow-sm"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Custom Provider Modal */}
      {isAddCustomOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-[95vw] max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-zinc-100">
                    {editingCustomId ? 'Edit Custom Provider' : 'Add Custom API Provider'}
                  </h3>
                  <p className="text-xs text-zinc-400">Configure custom endpoint, protocol adapter, and API key.</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddCustomOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              <div className="space-y-1">
                <label className="text-zinc-400 font-medium">Provider Name (required)</label>
                <input
                  type="text"
                  placeholder="e.g. MegaNova AI"
                  value={customName}
                  onChange={(e) => {
                    setCustomName(e.target.value);
                    if (!editingCustomId) {
                      setCustomEnvKeyName(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '_') + '_API_KEY');
                    }
                  }}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-zinc-400 font-medium">Env / Key Label</label>
                <input
                  type="text"
                  placeholder="MEGANOVA_API_KEY"
                  value={customEnvKeyName}
                  onChange={(e) => setCustomEnvKeyName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Protocol Type</label>
                  <select
                    value={customProtocol}
                    onChange={(e: any) => setCustomProtocol(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="openai_compat">OpenAI Compatible (/v1/chat/completions)</option>
                    <option value="anthropic">Anthropic Messages (/v1/messages)</option>
                    <option value="gemini">Gemini Native (/v1beta/models)</option>
                    <option value="cohere">Cohere Chat (/v1/chat)</option>
                    <option value="custom_http">Custom HTTP GET / POST</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Category Tag</label>
                  <select
                    value={customCategory}
                    onChange={(e: any) => setCustomCategory(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="frontier">Frontier</option>
                    <option value="open_weights">Open Weights</option>
                    <option value="gateway">Gateway</option>
                    <option value="cloud">Cloud</option>
                    <option value="regional">Regional</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-zinc-400 font-medium">Base URL Endpoint (required)</label>
                <input
                  type="text"
                  placeholder="https://api.example.com/v1/chat/completions"
                  value={customBaseUrl}
                  onChange={(e) => setCustomBaseUrl(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-zinc-400 font-medium">Models Endpoint Override (optional)</label>
                <input
                  type="text"
                  placeholder="https://api.example.com/v1/models"
                  value={customModelsUrl}
                  onChange={(e) => setCustomModelsUrl(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Default Model ID</label>
                  <input
                    type="text"
                    placeholder="e.g. custom-model-70b"
                    value={customDefaultModel}
                    onChange={(e) => setCustomDefaultModel(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-zinc-400 font-medium">Auth Header Mode</label>
                  <select
                    value={customAuthHeader}
                    onChange={(e: any) => setCustomAuthHeader(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="bearer">Bearer Token (Authorization: Bearer &lt;key&gt;)</option>
                    <option value="x-api-key">x-api-key Header</option>
                    <option value="none">None (Local / Public)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-zinc-400 font-medium">API Key (optional)</label>
                <input
                  type="password"
                  placeholder="Enter API key..."
                  value={customApiKey}
                  onChange={(e) => setCustomApiKey(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-end gap-3 shrink-0">
              <button
                onClick={() => setIsAddCustomOpen(false)}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCustomProvider}
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors cursor-pointer shadow-sm"
              >
                Save Provider
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Skill Importer & Auto-Selector Modal */}
      {isSkillImportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-[95vw] max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-zinc-100">Import Skills & CLI Auto-Selector</h3>
                  <p className="text-xs text-zinc-400">Paste SKILL.md or pick a preset to automatically route the best model.</p>
                </div>
              </div>
              <button
                onClick={() => setIsSkillImportOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              <div>
                <label className="text-zinc-400 block mb-1.5 font-semibold">Quick Presets:</label>
                <div className="flex flex-wrap gap-2">
                  {SKILL_PRESETS.map(preset => (
                    <button
                      key={preset.id}
                      onClick={() => setSkillImportText(`Skill: ${preset.name}\nDescription: ${preset.description}`)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer border border-zinc-700"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-zinc-400 block mb-1.5 font-semibold">Target CLI:</label>
                <select
                  value={selectedCliTarget}
                  onChange={(e) => setSelectedCliTarget(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="Claude CLI">Claude CLI</option>
                  <option value="Codex CLI">Codex CLI</option>
                  <option value="Gemini CLI">Gemini CLI</option>
                  <option value="Custom CLI">Custom CLI</option>
                </select>
              </div>

              <div>
                <label className="text-zinc-400 block mb-1.5 font-semibold">Paste SKILL.md or Skill Definition:</label>
                <textarea
                  rows={6}
                  value={skillImportText}
                  onChange={(e) => setSkillImportText(e.target.value)}
                  placeholder="Paste skill markdown here..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs font-mono text-zinc-200 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <button
                onClick={() => {
                  const allModelsFlat: ModelInfo[] = [];
                  Object.values(fetchedCatalogs).forEach(c => allModelsFlat.push(...c.models));
                  if (allModelsFlat.length === 0) {
                    PROVIDERS_REGISTRY.forEach(p => allModelsFlat.push(...p.knownModels));
                  }
                  const res = resolveSkillModelSelection(skillImportText, allModelsFlat, selectedCliTarget);
                  setSkillAutoResult(res);
                }}
                className="w-full py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium transition-colors cursor-pointer"
              >
                Auto-Select Best Model for Skill
              </button>

              {skillAutoResult && (
                <div className="bg-zinc-950 border border-amber-500/40 rounded-xl p-4 space-y-3 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[11px] border border-amber-500/30">
                      {skillAutoResult.badgeText}
                    </span>
                    <code className="text-indigo-300 font-mono text-xs font-bold">{skillAutoResult.selectedModel.id}</code>
                  </div>
                  <p className="text-zinc-400 text-[11px] leading-relaxed">{skillAutoResult.explanation}</p>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => {
                        const snippet = `export AI_MODEL="${skillAutoResult.selectedModel.id}"\n# Configured for ${selectedCliTarget}`;
                        copyToClipboard(snippet, 'snippet');
                      }}
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedSnippet ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSnippet ? 'Copied Snippet!' : 'Copy CLI Snippet'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-end shrink-0">
              <button
                onClick={() => setIsSkillImportOpen(false)}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Skill Export Modal */}
      {isSkillExportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-[95vw] max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-zinc-100">Standalone Skill Export Bundle</h3>
                  <p className="text-xs text-zinc-400">Clean zero-dependency <code className="text-indigo-300">SKILL.md</code> + <code className="text-indigo-300">check.mjs</code> bundle.</p>
                </div>
              </div>
              <button
                onClick={() => setIsSkillExportOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-6 flex-1 font-mono text-xs">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-zinc-400 uppercase tracking-wider font-sans font-semibold">SKILL.md</span>
                  <button
                    onClick={() => copyToClipboard(generatedSkillBundle.skillMd, 'skill')}
                    className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer font-sans"
                  >
                    {copiedSkill ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSkill ? 'Copied SKILL.md!' : 'Copy SKILL.md'}</span>
                  </button>
                </div>
                <pre className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 overflow-x-auto text-zinc-300 leading-relaxed max-h-48">
                  {generatedSkillBundle.skillMd}
                </pre>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-zinc-400 uppercase tracking-wider font-sans font-semibold">check.mjs</span>
                  <button
                    onClick={() => copyToClipboard(generatedSkillBundle.checkMjs, 'skill')}
                    className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer font-sans"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy check.mjs</span>
                  </button>
                </div>
                <pre className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 overflow-x-auto text-zinc-300 leading-relaxed max-h-60">
                  {generatedSkillBundle.checkMjs}
                </pre>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-end">
              <button
                onClick={() => setIsSkillExportOpen(false)}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-500 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                Close Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Raw Response Modal */}
      {rawModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-[95vw] max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <Code className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-zinc-100">Raw Response Inspector</h3>
                  <p className="text-xs text-zinc-400 font-mono truncate max-w-xs sm:max-w-md">
                    {rawModalItem.provider} ({rawModalItem.model})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setRawModalItem(null)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 font-mono text-xs">
              <div className="grid grid-cols-3 gap-2 bg-zinc-950 p-3 rounded-xl border border-zinc-800">
                <div>
                  <span className="text-zinc-500 block mb-1">State:</span>
                  <span>{getStateBadge(rawModalItem.state, rawModalItem.ok)}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block mb-1">HTTP Status:</span>
                  <span>{getStatusBadge(rawModalItem.status)}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block mb-1">Latency:</span>
                  <span className="text-amber-400 font-semibold">{rawModalItem.latencyMs} ms</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-zinc-400 text-xs uppercase tracking-wider font-sans font-semibold">Error / Response Payload</span>
                  <button
                    onClick={() => copyToClipboard(rawModalItem.error || 'Success', 'raw')}
                    className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer font-sans"
                  >
                    {copiedRaw ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRaw ? 'Copied!' : 'Copy Raw'}</span>
                  </button>
                </div>
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 overflow-x-auto text-zinc-300 whitespace-pre-wrap font-mono text-xs leading-relaxed max-h-80 break-all">
                  {rawModalItem.error ? rawModalItem.error : 'Success — Response OK'}
                </div>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-end">
              <button
                onClick={() => setRawModalItem(null)}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Load New JSON Modal */}
      {isJsonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-[95vw] max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <FileJson className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-zinc-100">Load New Dashboard JSON Payload</h3>
                  <p className="text-xs text-zinc-400">Paste updated health check results JSON.</p>
                </div>
              </div>
              <button
                onClick={() => setIsJsonModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleLoadJsonSubmit} className="p-5 flex flex-col gap-4 flex-1 overflow-hidden">
              {jsonError && (
                <div className="p-3 bg-rose-950/80 border border-rose-800 text-rose-300 rounded-lg text-xs font-mono flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{jsonError}</span>
                </div>
              )}

              <div className="flex-1 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-zinc-400 font-semibold uppercase tracking-wider">JSON Payload</label>
                  <button
                    type="button"
                    onClick={() => setJsonInputText(JSON.stringify(INITIAL_DATA, null, 2))}
                    className="text-xs text-indigo-400 hover:underline cursor-pointer"
                  >
                    Load Initial Sample Dataset
                  </button>
                </div>
                <textarea
                  value={jsonInputText}
                  onChange={(e) => setJsonInputText(e.target.value)}
                  rows={12}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-xs font-mono text-zinc-200 focus:outline-none focus:border-indigo-500 resize-none transition-colors"
                  placeholder="Paste JSON here..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsJsonModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-sm transition-all cursor-pointer"
                >
                  Apply & Render
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Skill Packager & Exporter Modal */}
      {isSkillPackagerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-[95vw] max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-zinc-100">AI Health Check Skill Packager</h3>
                  <p className="text-xs text-zinc-400">Package SKILL.md, providers.json, and check-seq.mjs for Antigravity CLI and Agensi.</p>
                </div>
              </div>
              <button
                onClick={() => setIsSkillPackagerOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Hygiene Gate Notice */}
            <div className="bg-zinc-950 px-5 py-2.5 border-b border-zinc-800/80 flex items-center justify-between text-xs shrink-0">
              <div className="flex items-center gap-2 text-zinc-300">
                <ShieldAlert className="w-4 h-4 text-emerald-400" />
                <span>Secret & Hygiene Gate: <strong className="text-emerald-400 font-mono">PASSED</strong> (Zero raw keys, zero .env entries detected)</span>
              </div>
              <button
                onClick={downloadZipBundle}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors cursor-pointer shadow-sm flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Skill Bundle (.zip)</span>
              </button>
            </div>

            {/* Sub-toolbar Tabs */}
            <div className="bg-zinc-950/40 px-5 py-2.5 border-b border-zinc-800/80 flex items-center gap-2 text-xs shrink-0">
              {[
                { id: 'manifest', label: 'Skill Manifest' },
                { id: 'registry', label: 'Provider Registry' },
                { id: 'runner', label: 'Sequential Runner' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setPackagerTab(tab.id as any)}
                  className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                    packagerTab === tab.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-zinc-800 text-zinc-300 hover:text-zinc-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Content Preview & Direct Download */}
            <div className="p-5 overflow-y-auto space-y-3 flex-1 flex flex-col">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-zinc-400">
                  {packagerTab === 'manifest' && 'SKILL.md (UTF-8 Plain Markdown)'}
                  {packagerTab === 'registry' && 'providers.json (Valid UTF-8 JSON Registry)'}
                  {packagerTab === 'runner' && 'check-seq.mjs (Zero-dependency Node ESM Script)'}
                </span>
                <button
                  onClick={() => {
                    const fname = packagerTab === 'manifest' ? 'SKILL.md' : packagerTab === 'registry' ? 'providers.json' : 'check-seq.mjs';
                    const content = packagerTab === 'manifest' ? SKILL_MD_CONTENT : packagerTab === 'registry' ? PROVIDERS_JSON_CONTENT : CHECK_SEQ_JS_CONTENT;
                    downloadFile(fname, content);
                  }}
                  className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer border border-zinc-700"
                >
                  <Download className="w-3 h-3 text-indigo-400" />
                  <span>Download File</span>
                </button>
              </div>

              <div className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl p-4 font-mono text-xs text-zinc-300 overflow-x-auto whitespace-pre-wrap max-h-[50vh]">
                {packagerTab === 'manifest' && SKILL_MD_CONTENT}
                {packagerTab === 'registry' && PROVIDERS_JSON_CONTENT}
                {packagerTab === 'runner' && CHECK_SEQ_JS_CONTENT}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-between items-center shrink-0">
              <span className="text-xs text-zinc-500 font-mono">
                Ready for Antigravity CLI and Agensi integration.
              </span>
              <button
                onClick={() => setIsSkillPackagerOpen(false)}
                className="px-5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ZapIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}
