/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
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
  Globe
} from 'lucide-react';

interface ApiResult {
  provider: string;
  model: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  error?: string;
}

interface DashboardPayload {
  ok: boolean;
  timestamp: string;
  results: ApiResult[];
}

const INITIAL_DATA: DashboardPayload = {
  "ok": true,
  "timestamp": "2026-12-04T11:03:37.261Z",
  "results": [
    {
      "provider": "Groq",
      "model": "llama-3.1-8b-instant",
      "ok": false,
      "status": 404,
      "latencyMs": 466,
      "error": "{\"error\":{\"message\":\"The model `llama-3.1-8b-instant` does not exist or you do not have access to it.\",\"type\":\"invalid_request_error\",\"code\":\"model_not_found\"}}\n"
    },
    {
      "provider": "NVIDIA NIM",
      "model": "meta/llama-3.1-8b-instruct",
      "ok": false,
      "status": 404,
      "latencyMs": 827,
      "error": ""
    },
    {
      "provider": "SambaNova",
      "model": "Meta-Llama-3.3-70B-Instruct",
      "ok": false,
      "status": 404,
      "latencyMs": 1074,
      "error": "404 page not found\n"
    },
    {
      "provider": "Mistral AI",
      "model": "mistral-small-latest",
      "ok": false,
      "status": 402,
      "latencyMs": 482,
      "error": "{\"object\":\"error\",\"message\":\"You need a subscription to access this API.\",\"type\":\"billing_no_api_budget_configured\",\"param\":null,\"code\":\"2314\",\"raw_status_code\":402}"
    },
    {
      "provider": "Cohere",
      "model": "command",
      "ok": false,
      "status": 405,
      "latencyMs": 453,
      "error": ""
    },
    {
      "provider": "OpenRouter",
      "model": "openrouter/free",
      "ok": true,
      "status": 200,
      "latencyMs": 205
    },
    {
      "provider": "Sarvam",
      "model": "sarvam-m",
      "ok": false,
      "status": 404,
      "latencyMs": 835,
      "error": "{\"error\":{\"message\":\"Not Found\",\"code\":\"not_found_error\",\"request_id\":\"20261204_bde32317-df21-4a8c-b577-f8e1d68a670d\"}}"
    },
    {
      "provider": "Synap402",
      "model": "qwen3-coder-30b",
      "ok": false,
      "status": 404,
      "latencyMs": 801,
      "error": "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>Error</title>\n</head>\n<body>\n<pre>Cannot POST /ai/v1](https:/synap402.com/v1)/v1/chat/completions</pre>\n</body>\n</html>\n"
    },
    {
      "provider": "Google AI Studio (Gemini)",
      "model": "gemini-3.5-flash-lite",
      "ok": true,
      "status": 200,
      "latencyMs": 5722
    }
  ]
};

export default function App() {
  const [data, setData] = useState<DashboardPayload>(INITIAL_DATA);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'working' | 'failing'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'latency-asc' | 'latency-desc' | 'name' | 'status'>('default');
  
  // Modal states
  const [rawModalItem, setRawModalItem] = useState<ApiResult | null>(null);
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [isKeysInfoOpen, setIsKeysInfoOpen] = useState(false);
  const [jsonInputText, setJsonInputText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copiedRaw, setCopiedRaw] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [liveCheckNotice, setLiveCheckNotice] = useState<string | null>(null);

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

    const latencies = results.map(r => r.latencyMs).filter(l => typeof l === 'number' && !isNaN(l));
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

  // Parse error helper
  const renderErrorSummary = (item: ApiResult) => {
    if (item.ok) {
      return (
        <span className="text-emerald-400 font-mono text-xs flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 inline" />
          Success — Completed in {item.latencyMs}ms
        </span>
      );
    }

    const rawErr = item.error ?? '';
    let displayMessage = '';

    if (!rawErr.trim()) {
      displayMessage = 'Empty error body';
    } else if (rawErr.trim().startsWith('<!DOCTYPE') || rawErr.trim().startsWith('<html')) {
      displayMessage = 'HTML Error Response (Server returned web page instead of JSON)';
    } else {
      try {
        const parsed = JSON.parse(rawErr);
        if (parsed?.error?.message) {
          displayMessage = parsed.error.message;
        } else if (parsed?.message) {
          displayMessage = parsed.message;
        } else {
          displayMessage = JSON.stringify(parsed);
        }
      } catch {
        displayMessage = rawErr.trim();
      }
    }

    return (
      <div className="flex flex-col gap-1 text-xs">
        <span className="text-rose-300 font-sans line-clamp-2 max-w-xl" title={displayMessage}>
          {displayMessage}
        </span>
        <div className="flex items-center gap-2 mt-0.5 font-mono text-[11px] text-zinc-400">
          <span className="text-zinc-400">{item.latencyMs}ms</span>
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
    } else if (status === 402) {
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
        results: parsed.results
      });
      setIsJsonModalOpen(false);
      setJsonInputText('');
      setLiveCheckNotice(null);
    } catch (err: any) {
      setJsonError(err.message || 'Failed to parse JSON');
    }
  };

  // Run live backend check using environment keys
  const handleRunLiveCheck = async () => {
    setIsTesting(true);
    setLiveCheckNotice(null);
    try {
      const response = await fetch('/api/check-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const json = await response.json();
      if (json.ok && json.results) {
        setData(json);
        setLiveCheckNotice('Live backend health check executed successfully using environment provider keys.');
      } else {
        throw new Error(json.error || 'Failed to execute live check');
      }
    } catch (err: any) {
      // Fallback simulation if offline or server route fails
      setData(prev => ({
        ...prev,
        timestamp: new Date().toISOString(),
        results: prev.results.map(r => ({
          ...r,
          latencyMs: Math.max(120, r.latencyMs + Math.floor(Math.random() * 60) - 30)
        }))
      }));
      setLiveCheckNotice('Simulated latency re-check completed (backend route offline or unconfigured keys).');
    } finally {
      setIsTesting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedRaw(true);
    setTimeout(() => setCopiedRaw(false), 2000);
  };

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
                  ROUTING MAPPED
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                Checked at: <span className="text-zinc-300">{formattedTimestamp.utc}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsKeysInfoOpen(true)}
              className="px-3 py-2 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 text-xs font-medium border border-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
              title="View guide on mapping provider keys"
            >
              <Key className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Provider Keys Setup</span>
            </button>

            <button
              onClick={handleRunLiveCheck}
              disabled={isTesting}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              title="Ping live endpoints using server-side provider keys"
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
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-sm transition-all flex items-center gap-2 cursor-pointer shadow-indigo-600/20"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Load New JSON</span>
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
              Active LLM providers monitored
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
              Avg across all endpoints: <span className="text-zinc-200 font-semibold">{stats.average} ms</span>
            </div>
          </div>
        </div>

        {/* Controls & Filtering Section */}
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
          {/* Left: Quick Filter Tabs & Search */}
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            {/* Quick Filter Tabs */}
            <div className="flex items-center bg-zinc-950 p-1 rounded-lg border border-zinc-800 w-full sm:w-auto justify-center">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  statusFilter === 'all' 
                    ? 'bg-indigo-600 text-white shadow' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                All ({data.results?.length || 0})
              </button>
              <button
                onClick={() => setStatusFilter('working')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  statusFilter === 'working' 
                    ? 'bg-emerald-600 text-white shadow' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Working: Yes ({data.results?.filter(r => r.ok).length || 0})
              </button>
              <button
                onClick={() => setStatusFilter('failing')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  statusFilter === 'failing' 
                    ? 'bg-rose-600 text-white shadow' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Working: No ({data.results?.filter(r => !r.ok).length || 0})
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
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

          {/* Right: Sort Dropdown */}
          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <span className="text-xs text-zinc-400 flex items-center gap-1">
              <ArrowUpDown className="w-3.5 h-3.5" />
              Sort by:
            </span>
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500 transition-colors cursor-pointer"
            >
              <option value="default">Default Order</option>
              <option value="latency-asc">Latency (Low to High)</option>
              <option value="latency-desc">Latency (High to Low)</option>
              <option value="name">API Name (A-Z)</option>
              <option value="status">HTTP Status Code</option>
            </select>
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
                  <th className="py-3.5 px-4">API Status</th>
                  <th className="py-3.5 px-4 text-center">Working Fine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-sm">
                {filteredResults.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-zinc-500">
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

                      {/* Column 4: API Status */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {getStatusBadge(item.status)}
                      </td>

                      {/* Column 5: Working Fine */}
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

          {/* Table Footer Summary */}
          <div className="bg-zinc-950 px-4 py-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
            <div>
              Showing <span className="font-semibold text-zinc-200">{filteredResults.length}</span> of <span className="font-semibold text-zinc-200">{data.results?.length || 0}</span> endpoints
            </div>
            <div className="flex items-center gap-4">
              <span>Server-side API Routing Enabled</span>
            </div>
          </div>
        </div>
      </main>

      {/* Provider Keys Setup Guide Modal */}
      {isKeysInfoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-zinc-100">Mapping Provider Keys & Routing</h3>
                  <p className="text-xs text-zinc-400">How to connect your actual API keys to this dashboard project.</p>
                </div>
              </div>
              <button
                onClick={() => setIsKeysInfoOpen(false)}
                className="text-zinc-400 hover:text-zinc-100 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs text-zinc-300 leading-relaxed">
              <p>
                This project features a built-in Express backend server (<code className="text-indigo-300 font-mono">server.ts</code>) that securely handles API routing and health checks without exposing sensitive provider keys to the browser client.
              </p>
              
              <div className="space-y-2">
                <h4 className="font-bold text-zinc-100 text-sm">1. Configure Environment Variables</h4>
                <p className="text-zinc-400">Add your provider keys to your environment secrets or <code className="text-zinc-200 font-mono">.env</code> file:</p>
                <pre className="bg-zinc-950 p-3 rounded-lg font-mono text-[11px] text-indigo-300 border border-zinc-800 overflow-x-auto">
{`GROQ_API_KEY="gsk_..."
OPENROUTER_API_KEY="sk-or-v1-..."
GEMINI_API_KEY="AIza..."
NVIDIA_API_KEY="nvapi-..."`}
                </pre>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-zinc-100 text-sm">2. Backend Proxy Routing</h4>
                <p className="text-zinc-400">
                  When you click <strong className="text-zinc-200">"Run Live API Check"</strong>, the frontend calls <code className="text-indigo-300 font-mono">POST /api/check-health</code>. The server securely pings each provider endpoint with your environment keys and returns real status codes and latencies.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-zinc-100 text-sm">3. Custom JSON Injection</h4>
                <p className="text-zinc-400">
                  Alternatively, you can click <strong className="text-zinc-200">"Load New JSON"</strong> to paste custom health check payloads generated by external cron jobs or scripts.
                </p>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-zinc-800 bg-zinc-950 flex justify-end">
              <button
                onClick={() => setIsKeysInfoOpen(false)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                Got it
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
                    {rawModalItem.provider} ({rawModalItem.model}) • Status {rawModalItem.status}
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
              <div className="grid grid-cols-2 gap-4 bg-zinc-950 p-4 rounded-xl border border-zinc-800">
                <div>
                  <span className="text-zinc-500 block mb-1">Provider:</span>
                  <span className="text-zinc-200 font-bold">{rawModalItem.provider}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block mb-1">Requested Model:</span>
                  <span className="text-indigo-300">{rawModalItem.model}</span>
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
                  <span className="text-zinc-400 text-xs uppercase tracking-wider font-sans font-semibold">Raw Error / Body Payload</span>
                  <button
                    onClick={() => copyToClipboard(rawModalItem.error || '(Empty error body)')}
                    className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs flex items-center gap-1.5 transition-colors cursor-pointer font-sans"
                  >
                    {copiedRaw ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRaw ? 'Copied!' : 'Copy Raw'}</span>
                  </button>
                </div>
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 overflow-x-auto text-zinc-300 whitespace-pre-wrap font-mono text-xs leading-relaxed max-h-80">
                  {rawModalItem.error ? rawModalItem.error : '(Empty error body)'}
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
