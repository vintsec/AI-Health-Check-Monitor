export type AdapterKind = 'openai_compat' | 'anthropic' | 'anthropic_compat' | 'gemini' | 'gemini_native' | 'cohere' | 'cohere_native' | 'custom_http';
export type ModelModality = 'chat' | 'coding' | 'embeddings' | 'audio' | 'image' | 'video' | 'rerank' | 'moderation' | 'other';

export interface ModelInfo {
  id: string;
  name?: string;
  modality: ModelModality;
}

export interface ProviderDefinition {
  id: string;
  name: string;
  family: 'frontier' | 'open_weights' | 'gateway' | 'cloud' | 'regional';
  defaultModel: string;
  baseUrl: string;
  modelsEndpoint?: string;
  envKeyName: string;
  kind: AdapterKind;
  requiresCustomHeaders?: boolean;
  knownModels: ModelInfo[];
}

export function detectModality(modelId: string): ModelModality {
  const lower = modelId.toLowerCase();
  if (lower.includes('embed') || lower.includes('embedding')) return 'embeddings';
  if (lower.includes('audio') || lower.includes('whisper') || lower.includes('tts') || lower.includes('speech') || lower.includes('voice')) return 'audio';
  if (lower.includes('image') || lower.includes('dall-e') || lower.includes('flux') || lower.includes('stable-diffusion') || lower.includes('imagen')) return 'image';
  if (lower.includes('video') || lower.includes('sora') || lower.includes('gen-3') || lower.includes('runway')) return 'video';
  if (lower.includes('rerank') || lower.includes('reranker')) return 'rerank';
  if (lower.includes('moderation') || lower.includes('guard')) return 'moderation';
  if (lower.includes('coder') || lower.includes('code') || lower.includes('starcoder') || lower.includes('deepseek-coder') || lower.includes('qwen-coder')) return 'coding';
  if (lower.includes('chat') || lower.includes('instruct') || lower.includes('gpt') || lower.includes('claude') || lower.includes('gemini') || lower.includes('llama') || lower.includes('qwen') || lower.includes('deepseek') || lower.includes('mistral') || lower.includes('command') || lower.includes('sonar') || lower.includes('jamba') || lower.includes('grok')) {
    return 'chat';
  }
  return 'other';
}

export interface SkillPreset {
  id: string;
  name: string;
  description: string;
  preferredModality: ModelModality;
  keywordHints: string[];
}

export const SKILL_PRESETS: SkillPreset[] = [
  {
    id: 'coding-agent',
    name: 'Coding Agent',
    description: 'Autonomous software engineering and code generation agent',
    preferredModality: 'coding',
    keywordHints: ['coder', 'code', 'starcoder', 'deepseek-coder', 'sonnet']
  },
  {
    id: 'rag-embeddings',
    name: 'RAG & Semantic Embeddings',
    description: 'Document chunking, vector search, and retrieval pipelines',
    preferredModality: 'embeddings',
    keywordHints: ['embed', 'embedding', 'retrieval', 'v3.0']
  },
  {
    id: 'claude-seo',
    name: 'SEO Content Generator',
    description: 'Long-form structured content and keyword optimization',
    preferredModality: 'chat',
    keywordHints: ['gpt-4o', 'sonnet', 'opus', 'large', 'chat']
  },
  {
    id: 'claude-ads',
    name: 'Ad Copy & Marketing',
    description: 'High-converting ad copy and social media posts',
    preferredModality: 'chat',
    keywordHints: ['flash', 'mini', 'instant', 'fast']
  },
  {
    id: 'linkedin-skills',
    name: 'Professional & LinkedIn Outreach',
    description: 'B2B messaging, executive summaries, and profile optimization',
    preferredModality: 'chat',
    keywordHints: ['chat', 'instruct', 'gpt', 'claude']
  }
];

export function resolveSkillModelSelection(skillText: string, fetchedModels: ModelInfo[], targetCli: string) {
  const lowerText = skillText.toLowerCase();
  let targetModality: ModelModality = 'chat';

  if (lowerText.includes('embed') || lowerText.includes('vector') || lowerText.includes('rag')) {
    targetModality = 'embeddings';
  } else if (lowerText.includes('code') || lowerText.includes('program') || lowerText.includes('debug')) {
    targetModality = 'coding';
  } else if (lowerText.includes('audio') || lowerText.includes('speech')) {
    targetModality = 'audio';
  } else if (lowerText.includes('image') || lowerText.includes('photo')) {
    targetModality = 'image';
  }

  // Rank models: matching modality first, then general chat
  const sorted = [...fetchedModels].sort((a, b) => {
    if (a.modality === targetModality && b.modality !== targetModality) return -1;
    if (b.modality === targetModality && a.modality !== targetModality) return 1;
    return 0;
  });

  const selected = sorted[0] || { id: 'default-model', modality: targetModality };
  const cliName = targetCli || 'Claude CLI';

  return {
    selectedModel: selected,
    badgeText: `Auto-selected by ${cliName}`,
    explanation: `Inferred modality '${targetModality}' based on skill context. Ranked '${selected.id}' as top match.`
  };
}

export const PROVIDERS_REGISTRY: ProviderDefinition[] = [
  {
    id: 'groq',
    name: 'Groq',
    family: 'frontier',
    defaultModel: 'llama-3.1-8b-instant',
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    modelsEndpoint: 'https://api.groq.com/openai/v1/models',
    envKeyName: 'GROQ_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'llama-3.1-8b-instant', modality: 'chat' },
      { id: 'llama-3.3-70b-versatile', modality: 'chat' },
      { id: 'mixtral-8x7b-32768', modality: 'chat' },
      { id: 'whisper-large-v3', modality: 'audio' }
    ]
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    family: 'gateway',
    defaultModel: 'openrouter/free',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    modelsEndpoint: 'https://openrouter.ai/api/v1/models',
    envKeyName: 'OPENROUTER_API_KEY',
    kind: 'openai_compat',
    requiresCustomHeaders: true,
    knownModels: [
      { id: 'openrouter/free', modality: 'chat' },
      { id: 'openai/gpt-4o-mini', modality: 'chat' },
      { id: 'anthropic/claude-3.5-sonnet', modality: 'chat' },
      { id: 'meta-llama/llama-3.3-70b-instruct', modality: 'chat' }
    ]
  },
  {
    id: 'openai',
    name: 'OpenAI',
    family: 'frontier',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    modelsEndpoint: 'https://api.openai.com/v1/models',
    envKeyName: 'OPENAI_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'gpt-4o-mini', modality: 'chat' },
      { id: 'gpt-4o', modality: 'chat' },
      { id: 'o1-mini', modality: 'coding' },
      { id: 'text-embedding-3-small', modality: 'embeddings' },
      { id: 'whisper-1', modality: 'audio' },
      { id: 'dall-e-3', modality: 'image' }
    ]
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    family: 'frontier',
    defaultModel: 'claude-3-5-sonnet-20241022',
    baseUrl: 'https://api.anthropic.com/v1/messages',
    envKeyName: 'ANTHROPIC_API_KEY',
    kind: 'anthropic',
    knownModels: [
      { id: 'claude-3-5-sonnet-20241022', modality: 'chat' },
      { id: 'claude-3-5-haiku-20241022', modality: 'chat' },
      { id: 'claude-3-opus-20240229', modality: 'chat' }
    ]
  },
  {
    id: 'gemini',
    name: 'Google AI Studio (Gemini)',
    family: 'frontier',
    defaultModel: 'gemini-3.5-flash-lite',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    envKeyName: 'GEMINI_API_KEY',
    kind: 'gemini',
    knownModels: [
      { id: 'gemini-3.5-flash-lite', modality: 'chat' },
      { id: 'gemini-1.5-pro', modality: 'chat' },
      { id: 'text-embedding-004', modality: 'embeddings' }
    ]
  },
  {
    id: 'cohere',
    name: 'Cohere',
    family: 'frontier',
    defaultModel: 'command',
    baseUrl: 'https://api.cohere.com/v1/chat',
    modelsEndpoint: 'https://api.cohere.com/v1/models',
    envKeyName: 'COHERE_API_KEY',
    kind: 'cohere',
    knownModels: [
      { id: 'command', modality: 'chat' },
      { id: 'command-r-plus', modality: 'chat' },
      { id: 'embed-english-v3.0', modality: 'embeddings' },
      { id: 'rerank-v3.5', modality: 'rerank' }
    ]
  }
];
