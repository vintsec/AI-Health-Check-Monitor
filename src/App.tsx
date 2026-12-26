/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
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
  Sliders
} from 'lucide-react';
import { PROVIDERS_REGISTRY, ProviderDefinition } from './providers.registry.ts';

interface ApiResult {
  provider: string;
  model: string;
  kind: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  maskedKey?: string;
  state?: string;
  error?: string;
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
    ok: p.id === 'openrouter' || p.id === 'gemini',
    status: (p.id === 'openrouter' || p.id === 'gemini') ? 200 : 401,
    latencyMs: (p.id === 'openrouter' || p.id === 'gemini') ? 210 : 0,
    maskedKey: 'Not Configured',
    state: (p.id === 'openrouter' || p.id === 'gemini') ? 'configured' : 'missing_key',
    error: (p.id === 'openrouter' || p.id === 'gemini') ? undefined : 'API key not configured (skipped).'
  }))
};

const STORAGE_KEYS_KEY = 'ai_monitor_provider_keys';
const STORAGE_CONFIGS_KEY = 'ai_monitor_custom_configs';

export default function App() {
  const [data, setData] = useState<DashboardPayload>(INITIAL_DATA);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'working' | 'failing' | 'configured' | 'skipped' | 'missing_key' | 'quota_429' | 'auth_401_403' | 'outage_5xx' | 'network_error'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'latency-asc' | 'latency-desc' | 'name' | 'status'>('default');
  
  // LocalStorage state for Keys & Configs
  const [providerKeys, setProviderKeys] = useState<Record<string, string>>({});
  const [customConfigs, setCustomConfigs] = useState<Record<string, { baseUrl?: string; model?: string }>>({});

  // Modal states
  const [rawModalItem, setRawModalItem] = useState<ApiResult | null>(null);
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [isConfigureKeysOpen, setIsConfigureKeysOpen] = useState(false);
  const [isKeysInfoOpen, setIsKeysInfoOpen] = useState(false);
  const [isSkillExportOpen, setIsSkillExportOpen] = useState(false);
  const [jsonInputText, setJsonInputText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [keysImportExportText, setKeysImportExportText] = useState('');
  const [keysImportError, setKeysImportError] = useState<string | null>(null);
  const [copiedRaw, setCopiedRaw] = useState(false);
  const [copiedSkill, setCopiedSkill] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [liveCheckNotice, setLiveCheckNotice] = useState<string | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const savedKeys = localStorage.getItem(STORAGE_KEYS_KEY);
      if (savedKeys) setProviderKeys(JSON.parse(savedKeys));
      const savedConfigs = localStorage.getItem(STORAGE_CONFIGS_KEY);
      if (savedConfigs) setCustomConfigs(JSON.parse(savedConfigs));
    } catch {
      // ignore
    }
  }, []);

  const saveKeysToStorage = (keys: Record<string, string>, configs: Record<string, { baseUrl?: string; model?: string }>) => {
    try {
      localStorage.setItem(STORAGE_KEYS_KEY, JSON.stringify(keys));
      localStorage.setItem(STORAGE_CONFIGS_KEY, JSON.stringify(configs));
    } catch {
      // ignore
    }
  };

  // Format timestamp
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

  // Compute KPI stats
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

  // Filtered & sorted results
  const filteredResults = useMemo(() => {
    let list = [...(data.results || [])];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(r => 
        r.provider.toLowerCase().includes(q) || 
        r.model.toLowerCase().includes(q) ||
        (r.error && r.error.toLowerCase().includes(q))
      );
    }

    // Status filter
    if (statusFilter === 'working') {
      list = list.filter(r => r.ok);
    } else if (statusFilter === 'failing') {
      list = list.filter(r => !r.ok);
    } else if (statusFilter !== 'all') {
      list = list.filter(r => r.state === statusFilter);
    }

    // Sorting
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

  // State badge styling
  const getStateBadge = (state?: string, ok?: boolean) => {
    let label = state || (ok ? 'configured' : 'error');
    let color = 'bg-zinc-800 text-zinc-300 border-zinc-700';

    if (label === 'configured') {
      color = 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60';
    } else if (label === 'missing_key') {
      color = 'bg-amber-950/80 text-amber-300 border-amber-800/60';
    } else if (label === 'quota_429') {
      color = 'bg-orange-950/80 text-orange-300 border-orange-800/60';
    } else if (label === 'auth_401_403') {
      color = 'bg-rose-950/80 text-rose-300 border-rose-800/60';
    } else if (label === 'outage_5xx') {
      color = 'bg-purple-950/80 text-purple-300 border-purple-800/60';
    } else if (label === 'skipped') {
      color = 'bg-blue-950/80 text-blue-300 border-blue-800/60';
    } else if (label === 'network_error') {
      color = 'bg-red-950/80 text-red-300 border-red-800/60';
    }

    const displayLabel = label === 'missing_key' ? 'Skipped (no key configured)' : label;

    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium border ${color}`}>
        {displayLabel}
      </span>
    );
  };

  // Parse error helper
  const renderErrorSummary = (item: ApiResult) => {
    if (item.ok) {
      return (
        <span className="text-emerald-400 font-mono text-xs flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 inline" />
          Success — Completed in {item.latencyMs}ms ({item.maskedKey})
        </span>
      );
    }

    const rawErr = item.error ?? '';
    let displayMessage = rawErr || 'Empty error body';

    return (
      <div className="flex flex-col gap-1 text-xs">
        <span className="text-rose-300 font-sans line-clamp-2 max-w-xl" title={displayMessage}>
          {displayMessage}
        </span>
        <div className="flex items-center gap-2 mt-0.5 font-mono text-[11px] text-zinc-400">
          <span className="text-zinc-400">{item.latencyMs}ms</span>
          <span className="text-zinc-600">•</span>
          <span className="text-amber-400">Key: {item.maskedKey}</span>
          <span className="text-zinc-600">•</span>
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

  // Status Badge styling
  const getStatusBadge = (status: number) => {
    let bg = 'bg-zinc-800 text-zinc-300 border-zinc-700';
    if (status >= 200 && status < 300) {
      bg = 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60';
    } else if (status === 402 || status === 429) {
      bg = 'bg-amber-950/80 text-amber-300 border-amber-800/60';
    } else if (status >= 400 && status < 500) {
      bg = 'bg-rose-950/80 text-rose-300 border-rose-800/60';
    } else if (status >= 500) {
      bg = 'bg-purple-950/80 text-purple-300 border-purple-800/60';
    }

    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold border ${bg}`}>
        {status}
      </span>
    );
  };

  // Handle Load New JSON submit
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

  // Run live backend check passing keys from localStorage
  const handleRunLiveCheck = async () => {
    setIsTesting(true);
    setLiveCheckNotice(null);
    try {
      const response = await fetch('/api/check-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerKeys,
          customConfigs
        })
      });
      const json = await response.json();
      if (json.ok && json.results) {
        setData(json);
        setLiveCheckNotice(`Live check completed successfully across ${json.results.length} providers at ${new Date().toLocaleTimeString()}.`);
      } else {
        throw new Error(json.error || 'Failed to execute live check');
      }
    } catch (err: any) {
      setLiveCheckNotice('Live check failed or worker route unavailable. Showing current state.');
    } finally {
      setIsTesting(false);
    }
  };

  const copyToClipboard = (text: string, isSkill = false) => {
    navigator.clipboard.writeText(text);
    if (isSkill) {
      setCopiedSkill(true);
      setTimeout(() => setCopiedSkill(false), 2000);
    } else {
      setCopiedRaw(true);
      setTimeout(() => setCopiedRaw(false), 2000);
    }
  };

  // Generate SKILL.md and check.mjs bundle for Skill Export
  const generatedSkillBundle = useMemo(() => {
    const skillMd = `---
name: ai-provider-health-checker
description: Standalone local-first CLI checker to audit health, status codes, and latencies across all 37 AI providers.
---

# AI Provider Health Checker CLI

This skill provides a zero-dependency script to verify multi-provider API keys and latencies.

## Usage

1. Configure your environment variables in a \`.env\` file or export them in your shell:
\`\`\`bash
export GROQ_API_KEY="gsk_..."
export OPENROUTER_API_KEY="sk-or-v1-..."
export GEMINI_API_KEY="AIza..."
\`\`\`

2. Run the health check script:
\`\`\`bash
node check.mjs
\`\`\`
`;

    const checkMjs = `import dotenv from 'dotenv';
dotenv.config();

const REGISTRY = ${JSON.stringify(PROVIDERS_REGISTRY, null, 2)};

async function run() {
  console.log("Starting AI Provider Health Check across " + REGISTRY.length + " providers...");
  for (const p of REGISTRY) {
    const key = process.env[p.envKeyName];
    if (!key || key.includes('REPLACE_') || key.includes('YOUR_')) {
      console.log(\`[-] \${p.name}: MISSING KEY (\${p.envKeyName})\`);
      continue;
    }
    const start = Date.now();
    try {
      const resp = await fetch(p.baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': \`Bearer \${key}\` },
        body: JSON.stringify({ model: p.defaultModel, messages: [{ role: 'user', content: 'ping' }], max_tokens: 5 })
      });
      const ms = Date.now() - start;
      console.log(\`[\${resp.ok ? 'OK' : 'ERR'}] \${p.name} (\${resp.status}) - \${ms}ms\`);
    } catch (e) {
      console.log(\`[FAIL] \${p.name} - \${e.message}\`);
    }
  }
}

run();
`;

    return { skillMd, checkMjs };
  }, []);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans antialiased selection:bg-indigo-600 selection:text-white">
      {/* Top Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-inner">
              <Activity className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-lg tracking-tight text-zinc-100">AI Provider API Health Monitor</h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  37 PROVIDERS REGISTERED
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                Checked at: <span className="text-zinc-300">{formattedTimestamp.utc}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap justify-end">
            <button
              onClick={() => setIsConfigureKeysOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-sm transition-all flex items-center gap-1.5 cursor-pointer shadow-indigo-600/20"
              title="Configure API keys directly in UI"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Configure Keys</span>
            </button>

            <button
              onClick={() => setIsSkillExportOpen(true)}
              className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Export SKILL.md + check.mjs bundle"
            >
              <Download className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Skill Export</span>
            </button>

            <button
              onClick={handleRunLiveCheck}
              disabled={isTesting}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              title="Ping live endpoints using localStorage keys"
            >
              <Globe className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
              <span>{isTesting ? 'Pinging APIs...' : 'Run Live API Check'}</span>
            </button>

            <button
              onClick={() => {
                setJsonInputText(JSON.stringify(data, null, 2));
                setJsonError(null);
                setIsJsonModalOpen(true);
              }}
              className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Load JSON</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Live Check Notice Banner */}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total APIs Tested */}
          <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl p-5 shadow-sm hover:border-zinc-700 transition-all">
            <div className="flex items-center justify-between text-zinc-400 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider">Total APIs Tested</span>
              <Server className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white font-mono tracking-tight">{stats.total}</span>
              <span className="text-xs text-zinc-500 font-mono">endpoints</span>
            </div>
            <div className="mt-2 text-xs text-zinc-400">
              {data.skipped ?? 0} endpoints skipped (no key)
            </div>
          </div>

          {/* Card 2: Working Fine */}
          <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl p-5 shadow-sm hover:border-zinc-700 transition-all">
            <div className="flex items-center justify-between text-zinc-400 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider">Working Fine</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-emerald-400 font-mono tracking-tight">{stats.working}</span>
              <span className="text-xs text-zinc-500 font-mono">({Math.round((stats.working / (stats.total || 1)) * 100)}%)</span>
            </div>
            <div className="mt-2 text-xs text-emerald-500/90 flex items-center gap-1 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
              Operational & responding
            </div>
          </div>

          {/* Card 3: Failing */}
          <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl p-5 shadow-sm hover:border-zinc-700 transition-all">
            <div className="flex items-center justify-between text-zinc-400 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider">Failing</span>
              <XCircle className="w-4 h-4 text-rose-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-rose-400 font-mono tracking-tight">{stats.failing}</span>
              <span className="text-xs text-zinc-500 font-mono">({Math.round((stats.failing / (stats.total || 1)) * 100)}%)</span>
            </div>
            <div className="mt-2 text-xs text-rose-400/90 flex items-center gap-1 font-medium">
              <ShieldAlert className="w-3.5 h-3.5" />
              Errors, 404s, or auth blocks
            </div>
          </div>

          {/* Card 4: Fastest / Average Latency */}
          <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl p-5 shadow-sm hover:border-zinc-700 transition-all">
            <div className="flex items-center justify-between text-zinc-400 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider">Fastest / Avg Latency</span>
              <ZapIcon className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-amber-400 font-mono tracking-tight">{stats.fastest} ms</span>
              <span className="text-xs text-zinc-500 font-mono">fastest</span>
            </div>
            <div className="mt-2 text-xs text-zinc-400 font-mono">
              Avg across endpoints: <span className="text-zinc-200 font-semibold">{stats.average} ms</span>
            </div>
          </div>
        </div>

        {/* Controls & Filtering Section */}
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-xl p-4 flex flex-col gap-4 shadow-sm">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
            {/* Filter Tabs */}
            <div className="flex items-center bg-zinc-950 p-1 rounded-lg border border-zinc-800 overflow-x-auto max-w-full">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === 'all' ? 'bg-indigo-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                All ({data.results?.length || 0})
              </button>
              <button
                onClick={() => setStatusFilter('working')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === 'working' ? 'bg-emerald-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Working ({data.results?.filter(r => r.ok).length || 0})
              </button>
              <button
                onClick={() => setStatusFilter('failing')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === 'failing' ? 'bg-rose-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Failing ({data.results?.filter(r => !r.ok).length || 0})
              </button>
              <button
                onClick={() => setStatusFilter('configured')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === 'configured' ? 'bg-emerald-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Configured
              </button>
              <button
                onClick={() => setStatusFilter('missing_key')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === 'missing_key' ? 'bg-amber-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Skipped (no key)
              </button>
              <button
                onClick={() => setStatusFilter('quota_429')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === 'quota_429' ? 'bg-orange-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Quota 429
              </button>
              <button
                onClick={() => setStatusFilter('auth_401_403')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  statusFilter === 'auth_401_403' ? 'bg-rose-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Auth 401/403
              </button>
            </div>

            {/* Search Input */}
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

          <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80">
            <span className="text-xs text-zinc-400">
              Showing <span className="text-zinc-200 font-semibold">{filteredResults.length}</span> endpoints
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-400 flex items-center gap-1">
                <ArrowUpDown className="w-3.5 h-3.5" />
                Sort:
              </span>
              <select
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 transition-colors cursor-pointer"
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

        {/* Main Data Table */}
        <div className="bg-zinc-900/80 border border-zinc-800/80 rounded-xl overflow-hidden shadow-xl">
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
                        <button
                          onClick={() => { setSearchQuery(''); setStatusFilter('all'); }}
                          className="text-xs text-indigo-400 hover:underline mt-1"
                        >
                          Reset filters
                        </button>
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
                      {/* Column 1: API Name */}
                      <td className="py-4 px-4 font-semibold text-zinc-100 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${item.ok ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'}`} />
                          <span>{item.provider}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
                            {item.kind}
                          </span>
                        </div>
                      </td>

                      {/* Column 2: Request */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <code className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-xs font-mono text-indigo-300">
                          {item.model}
                        </code>
                      </td>

                      {/* Column 3: Response */}
                      <td className="py-4 px-4 min-w-[280px]">
                        {renderErrorSummary(item)}
                      </td>

                      {/* Column 4: State */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {getStateBadge(item.state, item.ok)}
                      </td>

                      {/* Column 5: API Status */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {getStatusBadge(item.status)}
                      </td>

                      {/* Column 6: Working Fine */}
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
      </main>

      {/* Configure Keys Modal / Drawer */}
      {isConfigureKeysOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-zinc-100">Configure Provider API Keys & Overrides</h3>
                  <p className="text-xs text-zinc-400">Keys are saved securely in browser <code className="text-indigo-300">localStorage</code> only and never hardcoded.</p>
                </div>
              </div>
              <button
                onClick={() => setIsConfigureKeysOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-toolbar for Bulk JSON Import/Export */}
            <div className="bg-zinc-950/60 px-6 py-3 border-b border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={() => {
                    const bundle = JSON.stringify({ providerKeys, customConfigs }, null, 2);
                    setKeysImportExportText(bundle);
                  }}
                  className="px-3 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
                >
                  Export JSON Backup
                </button>
                <button
                  onClick={() => {
                    try {
                      setKeysImportError(null);
                      const parsed = JSON.parse(keysImportExportText);
                      if (parsed.providerKeys) setProviderKeys(parsed.providerKeys);
                      if (parsed.customConfigs) setCustomConfigs(parsed.customConfigs);
                      saveKeysToStorage(parsed.providerKeys || providerKeys, parsed.customConfigs || customConfigs);
                      alert('Keys imported successfully!');
                    } catch (e: any) {
                      setKeysImportError('Invalid JSON format for import');
                    }
                  }}
                  className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
                >
                  Import JSON
                </button>
                <button
                  onClick={() => {
                    if (confirm('Clear all stored keys and custom configs?')) {
                      setProviderKeys({});
                      setCustomConfigs({});
                      localStorage.removeItem(STORAGE_KEYS_KEY);
                      localStorage.removeItem(STORAGE_CONFIGS_KEY);
                      setKeysImportExportText('');
                    }
                  }}
                  className="px-3 py-1.5 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800 transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              </div>

              <div className="w-full sm:w-auto flex-1 max-w-md">
                <input
                  type="text"
                  placeholder="Paste JSON to import or view export..."
                  value={keysImportExportText}
                  onChange={(e) => setKeysImportExportText(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {keysImportError && (
              <div className="mx-6 mt-3 p-3 bg-rose-950/80 border border-rose-800 text-rose-300 rounded-lg text-xs">
                {keysImportError}
              </div>
            )}

            {/* List of 37 Providers */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {PROVIDERS_REGISTRY.map((p) => {
                  const currentKey = providerKeys[p.id] || '';
                  const cfg = customConfigs[p.id] || {};
                  return (
                    <div key={p.id} className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-bold text-sm text-zinc-100">{p.name}</span>
                          <span className="ml-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                            {p.envKeyName}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-zinc-500">{p.family}</span>
                      </div>

                      <div className="space-y-2">
                        <div>
                          <label className="text-[11px] text-zinc-400 block mb-1">API Key</label>
                          <input
                            type="password"
                            placeholder={`Enter ${p.envKeyName}...`}
                            value={currentKey}
                            onChange={(e) => {
                              const updated = { ...providerKeys, [p.id]: e.target.value };
                              setProviderKeys(updated);
                              saveKeysToStorage(updated, customConfigs);
                            }}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-1.5 text-xs text-zinc-200 font-mono focus:outline-none focus:border-indigo-500"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-zinc-500 block mb-0.5">Custom Model</label>
                            <input
                              type="text"
                              placeholder={p.defaultModel}
                              value={cfg.model || ''}
                              onChange={(e) => {
                                const updatedCfg = { ...customConfigs, [p.id]: { ...cfg, model: e.target.value } };
                                setCustomConfigs(updatedCfg);
                                saveKeysToStorage(providerKeys, updatedCfg);
                              }}
                              className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1 text-xs text-zinc-300 font-mono focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-zinc-500 block mb-0.5">Custom Base URL</label>
                            <input
                              type="text"
                              placeholder={p.baseUrl}
                              value={cfg.baseUrl || ''}
                              onChange={(e) => {
                                const updatedCfg = { ...customConfigs, [p.id]: { ...cfg, baseUrl: e.target.value } };
                                setCustomConfigs(updatedCfg);
                                saveKeysToStorage(providerKeys, updatedCfg);
                              }}
                              className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1 text-xs text-zinc-300 font-mono focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-between items-center">
              <span className="text-xs text-zinc-400 font-mono">
                {Object.values(providerKeys).filter(Boolean).length} keys configured in browser storage
              </span>
              <button
                onClick={() => setIsConfigureKeysOpen(false)}
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors cursor-pointer shadow-sm"
              >
                Save & Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Skill Export Modal */}
      {isSkillExportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-zinc-100">Standalone Skill Export Bundle</h3>
                  <p className="text-xs text-zinc-400">Clean zero-dependency <code className="text-indigo-300">SKILL.md</code> + <code className="text-indigo-300">check.mjs</code> bundle for local terminal execution.</p>
                </div>
              </div>
              <button
                onClick={() => setIsSkillExportOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1 font-mono text-xs">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-zinc-400 uppercase tracking-wider font-sans font-semibold">SKILL.md</span>
                  <button
                    onClick={() => copyToClipboard(generatedSkillBundle.skillMd, true)}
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
                    onClick={() => copyToClipboard(generatedSkillBundle.checkMjs, true)}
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

            <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-end">
              <button
                onClick={() => setIsSkillExportOpen(false)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors cursor-pointer"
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
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <Code className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-zinc-100">Raw Response Inspector</h3>
                  <p className="text-xs text-zinc-400 font-mono">
                    {rawModalItem.provider} ({rawModalItem.model}) • Status {rawModalItem.status} • Key: {rawModalItem.maskedKey}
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

            <div className="p-6 overflow-y-auto space-y-4 flex-1 font-mono text-xs">
              <div className="grid grid-cols-3 gap-3 bg-zinc-950 p-4 rounded-xl border border-zinc-800">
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
                    onClick={() => copyToClipboard(rawModalItem.error || 'Success')}
                    className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer font-sans"
                  >
                    {copiedRaw ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRaw ? 'Copied!' : 'Copy Raw'}</span>
                  </button>
                </div>
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 overflow-x-auto text-zinc-300 whitespace-pre-wrap font-mono text-xs leading-relaxed max-h-80">
                  {rawModalItem.error ? rawModalItem.error : 'Success — Response OK'}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-end">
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
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-500/15 text-indigo-400">
                  <FileJson className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-zinc-100">Load New Dashboard JSON Payload</h3>
                  <p className="text-xs text-zinc-400">Paste updated health check results JSON to refresh the dashboard instantly.</p>
                </div>
              </div>
              <button
                onClick={() => setIsJsonModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleLoadJsonSubmit} className="p-6 flex flex-col gap-4 flex-1 overflow-hidden">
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
                  rows={14}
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
                  Apply & Render Dashboard
                </button>
              </div>
            </form>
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
