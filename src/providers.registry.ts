export type AdapterKind = 'openai_compat' | 'anthropic' | 'gemini' | 'cohere' | 'custom_http';
export type ModelModality = 'chat' | 'embeddings' | 'audio' | 'image' | 'rerank' | 'moderation' | 'other';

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
  if (lower.includes('rerank') || lower.includes('reranker')) return 'rerank';
  if (lower.includes('moderation') || lower.includes('guard')) return 'moderation';
  if (lower.includes('chat') || lower.includes('instruct') || lower.includes('gpt') || lower.includes('claude') || lower.includes('gemini') || lower.includes('llama') || lower.includes('qwen') || lower.includes('deepseek') || lower.includes('mistral') || lower.includes('command') || lower.includes('sonar') || lower.includes('jamba') || lower.includes('grok')) {
    return 'chat';
  }
  return 'other';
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
    id: 'nvidia',
    name: 'NVIDIA NIM',
    family: 'open_weights',
    defaultModel: 'meta/llama-3.1-8b-instruct',
    baseUrl: 'https://integrate.api.nvidia.com/v1/chat/completions',
    modelsEndpoint: 'https://integrate.api.nvidia.com/v1/models',
    envKeyName: 'NVIDIA_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'meta/llama-3.1-8b-instruct', modality: 'chat' },
      { id: 'meta/llama-3.3-70b-instruct', modality: 'chat' },
      { id: 'nvidia/embed-qa-4', modality: 'embeddings' }
    ]
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    family: 'frontier',
    defaultModel: 'mistral-small-latest',
    baseUrl: 'https://api.mistral.ai/v1/chat/completions',
    modelsEndpoint: 'https://api.mistral.ai/v1/models',
    envKeyName: 'MISTRAL_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'mistral-small-latest', modality: 'chat' },
      { id: 'mistral-large-latest', modality: 'chat' },
      { id: 'mistral-embed', modality: 'embeddings' }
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
  },
  {
    id: 'sambanova',
    name: 'SambaNova',
    family: 'open_weights',
    defaultModel: 'Meta-Llama-3.3-70B-Instruct',
    baseUrl: 'https://api.sambanova.ai/v1/chat/completions',
    modelsEndpoint: 'https://api.sambanova.ai/v1/models',
    envKeyName: 'SAMBANOVA_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'Meta-Llama-3.3-70B-Instruct', modality: 'chat' },
      { id: 'Meta-Llama-3.1-8B-Instruct', modality: 'chat' }
    ]
  },
  {
    id: 'sarvam',
    name: 'Sarvam',
    family: 'regional',
    defaultModel: 'sarvam-m',
    baseUrl: 'https://api.sarvam.ai/v1/chat/completions',
    envKeyName: 'SARVAM_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'sarvam-m', modality: 'chat' },
      { id: 'sarvam-translate', modality: 'other' }
    ]
  },
  {
    id: 'synap402',
    name: 'Synap402',
    family: 'gateway',
    defaultModel: 'qwen3-coder-30b',
    baseUrl: 'https://synap402.com/v1/chat/completions',
    envKeyName: 'SYNAP402_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'qwen3-coder-30b', modality: 'chat' }
    ]
  },
  {
    id: 'zai',
    name: 'Zhipu AI (ZAI)',
    family: 'frontier',
    defaultModel: 'glm-4',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    envKeyName: 'ZAI_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'glm-4', modality: 'chat' },
      { id: 'glm-4-flash', modality: 'chat' },
      { id: 'embedding-2', modality: 'embeddings' }
    ]
  },
  {
    id: 'meganova',
    name: 'Meganova',
    family: 'open_weights',
    defaultModel: 'meganova-70b',
    baseUrl: 'https://api.meganova.ai/v1/chat/completions',
    envKeyName: 'MEGANOVA_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'meganova-70b', modality: 'chat' }
    ]
  },
  {
    id: 'lynkrra',
    name: 'Lynkrra',
    family: 'gateway',
    defaultModel: 'lynkrra-base',
    baseUrl: 'https://api.lynkrra.ai/v1/chat/completions',
    envKeyName: 'LYNKRRA_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'lynkrra-base', modality: 'chat' }
    ]
  },
  {
    id: 'gonka',
    name: 'Gonka',
    family: 'gateway',
    defaultModel: 'gonka-v1',
    baseUrl: 'https://api.gonka.ai/v1/chat/completions',
    envKeyName: 'GONKA_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'gonka-v1', modality: 'chat' }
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
      { id: 'text-embedding-3-small', modality: 'embeddings' },
      { id: 'whisper-1', modality: 'audio' },
      { id: 'tts-1', modality: 'audio' },
      { id: 'dall-e-3', modality: 'image' },
      { id: 'omni-moderation-latest', modality: 'moderation' }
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
    id: 'xai',
    name: 'xAI',
    family: 'frontier',
    defaultModel: 'grok-beta',
    baseUrl: 'https://api.x.ai/v1/chat/completions',
    modelsEndpoint: 'https://api.x.ai/v1/models',
    envKeyName: 'XAI_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'grok-beta', modality: 'chat' },
      { id: 'grok-2', modality: 'chat' }
    ]
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    family: 'frontier',
    defaultModel: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com/chat/completions',
    modelsEndpoint: 'https://api.deepseek.com/v1/models',
    envKeyName: 'DEEPSEEK_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'deepseek-chat', modality: 'chat' },
      { id: 'deepseek-reasoner', modality: 'chat' }
    ]
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    family: 'frontier',
    defaultModel: 'sonar',
    baseUrl: 'https://api.perplexity.ai/chat/completions',
    envKeyName: 'PERPLEXITY_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'sonar', modality: 'chat' },
      { id: 'sonar-pro', modality: 'chat' }
    ]
  },
  {
    id: 'ai21',
    name: 'AI21 Labs',
    family: 'frontier',
    defaultModel: 'jamba-1.5-mini',
    baseUrl: 'https://api.ai21.com/studio/v1/chat/completions',
    envKeyName: 'AI21_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'jamba-1.5-mini', modality: 'chat' },
      { id: 'jamba-1.5-large', modality: 'chat' }
    ]
  },
  {
    id: 'voyage',
    name: 'Voyage AI',
    family: 'frontier',
    defaultModel: 'voyage-3',
    baseUrl: 'https://api.voyageai.com/v1/embeddings',
    modelsEndpoint: 'https://api.voyageai.com/v1/models',
    envKeyName: 'VOYAGE_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'voyage-3', modality: 'embeddings' },
      { id: 'voyage-code-2', modality: 'embeddings' }
    ]
  },
  {
    id: 'together',
    name: 'Together AI',
    family: 'open_weights',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    baseUrl: 'https://api.together.xyz/v1/chat/completions',
    modelsEndpoint: 'https://api.together.xyz/v1/models',
    envKeyName: 'TOGETHER_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', modality: 'chat' },
      { id: 'meta-llama/Llama-3.1-8B-Instruct-Turbo', modality: 'chat' },
      { id: 'togethercomputer/m2-bert-80M-8k-retrieval', modality: 'embeddings' }
    ]
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    family: 'open_weights',
    defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct',
    baseUrl: 'https://api.fireworks.ai/inference/v1/chat/completions',
    modelsEndpoint: 'https://api.fireworks.ai/inference/v1/models',
    envKeyName: 'FIREWORKS_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'accounts/fireworks/models/llama-v3p3-70b-instruct', modality: 'chat' }
    ]
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    family: 'open_weights',
    defaultModel: 'llama-3.3-70b',
    baseUrl: 'https://api.cerebras.ai/v1/chat/completions',
    modelsEndpoint: 'https://api.cerebras.ai/v1/models',
    envKeyName: 'CEREBRAS_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'llama-3.3-70b', modality: 'chat' },
      { id: 'llama-3.1-8b', modality: 'chat' }
    ]
  },
  {
    id: 'hyperbolic',
    name: 'Hyperbolic',
    family: 'open_weights',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct',
    baseUrl: 'https://api.hyperbolic.xyz/v1/chat/completions',
    modelsEndpoint: 'https://api.hyperbolic.xyz/v1/models',
    envKeyName: 'HYPERBOLIC_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'meta-llama/Llama-3.3-70B-Instruct', modality: 'chat' }
    ]
  },
  {
    id: 'novita',
    name: 'Novita AI',
    family: 'open_weights',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    baseUrl: 'https://api.novita.ai/v1/openai/chat/completions',
    modelsEndpoint: 'https://api.novita.ai/v1/openai/models',
    envKeyName: 'NOVITA_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'meta-llama/llama-3.3-70b-instruct', modality: 'chat' }
    ]
  },
  {
    id: 'nebius',
    name: 'Nebius AI',
    family: 'open_weights',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct',
    baseUrl: 'https://api.studio.nebius.ai/v1/chat/completions',
    modelsEndpoint: 'https://api.studio.nebius.ai/v1/models',
    envKeyName: 'NEBIUS_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'meta-llama/Llama-3.3-70B-Instruct', modality: 'chat' }
    ]
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow',
    family: 'open_weights',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    baseUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    modelsEndpoint: 'https://api.siliconflow.cn/v1/models',
    envKeyName: 'SILICONFLOW_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'Qwen/Qwen2.5-72B-Instruct', modality: 'chat' }
    ]
  },
  {
    id: 'lambda',
    name: 'Lambda Labs',
    family: 'open_weights',
    defaultModel: 'llama-3-70b-instruct',
    baseUrl: 'https://api.lambdalabs.com/v1/chat/completions',
    modelsEndpoint: 'https://api.lambdalabs.com/v1/models',
    envKeyName: 'LAMBDA_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'llama-3-70b-instruct', modality: 'chat' }
    ]
  },
  {
    id: 'replicate',
    name: 'Replicate',
    family: 'open_weights',
    defaultModel: 'meta/llama-3-3-70b-instruct',
    baseUrl: 'https://api.replicate.com/v1/predictions',
    envKeyName: 'REPLICATE_API_KEY',
    kind: 'custom_http',
    knownModels: [
      { id: 'meta/llama-3-3-70b-instruct', modality: 'chat' }
    ]
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    family: 'open_weights',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct',
    baseUrl: 'https://router.huggingface.co/v1/chat/completions',
    modelsEndpoint: 'https://router.huggingface.co/v1/models',
    envKeyName: 'HUGGINGFACE_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'meta-llama/Llama-3.3-70B-Instruct', modality: 'chat' }
    ]
  },
  {
    id: 'cloudflare_ai_gateway',
    name: 'Cloudflare AI Gateway',
    family: 'gateway',
    defaultModel: 'meta/llama-3.1-8b-instruct',
    baseUrl: 'https://gateway.ai.cloudflare.com/v1/account_id/gateway_name/openai/chat/completions',
    envKeyName: 'CLOUDFLARE_AIG_API_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'meta/llama-3.1-8b-instruct', modality: 'chat' }
    ]
  },
  {
    id: 'azure_openai',
    name: 'Azure OpenAI',
    family: 'cloud',
    defaultModel: 'gpt-4o',
    baseUrl: 'https://YOUR_RESOURCE_NAME.openai.azure.com/openai/deployments/YOUR_DEPLOYMENT_NAME/chat/completions?api-version=2024-08-01-preview',
    envKeyName: 'AZURE_OPENAI_API_KEY',
    kind: 'openai_compat',
    requiresCustomHeaders: true,
    knownModels: [
      { id: 'gpt-4o', modality: 'chat' },
      { id: 'text-embedding-3-small', modality: 'embeddings' }
    ]
  },
  {
    id: 'bedrock',
    name: 'AWS Bedrock',
    family: 'cloud',
    defaultModel: 'anthropic.claude-3-5-sonnet-20241022-v2:0',
    baseUrl: 'https://bedrock-runtime.us-east-1.amazonaws.com',
    envKeyName: 'AWS_ACCESS_KEY_ID',
    kind: 'custom_http',
    knownModels: [
      { id: 'anthropic.claude-3-5-sonnet-20241022-v2:0', modality: 'chat' }
    ]
  },
  {
    id: 'vertex_ai',
    name: 'Google Cloud Vertex AI',
    family: 'cloud',
    defaultModel: 'gemini-1.5-pro',
    baseUrl: 'https://us-central1-aiplatform.googleapis.com/v1/projects/PROJECT/locations/us-central1/publishers/google/models/gemini-1.5-pro:generateContent',
    envKeyName: 'VERTEX_AI_API_KEY',
    kind: 'gemini',
    knownModels: [
      { id: 'gemini-1.5-pro', modality: 'chat' },
      { id: 'text-embedding-004', modality: 'embeddings' }
    ]
  },
  {
    id: 'litellm',
    name: 'LiteLLM Proxy',
    family: 'gateway',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'http://localhost:4000/v1/chat/completions',
    modelsEndpoint: 'http://localhost:4000/v1/models',
    envKeyName: 'LITELLM_MASTER_KEY',
    kind: 'openai_compat',
    knownModels: [
      { id: 'gpt-4o-mini', modality: 'chat' }
    ]
  },
  {
    id: 'portkey',
    name: 'Portkey AI Gateway',
    family: 'gateway',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'https://api.portkey.ai/v1/chat/completions',
    modelsEndpoint: 'https://api.portkey.ai/v1/models',
    envKeyName: 'PORTKEY_API_KEY',
    kind: 'openai_compat',
    requiresCustomHeaders: true,
    knownModels: [
      { id: 'gpt-4o-mini', modality: 'chat' }
    ]
  },
  {
    id: 'helicone',
    name: 'Helicone Gateway',
    family: 'gateway',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'https://oai.helicone.ai/v1/chat/completions',
    modelsEndpoint: 'https://oai.helicone.ai/v1/models',
    envKeyName: 'HELICONE_API_KEY',
    kind: 'openai_compat',
    requiresCustomHeaders: true,
    knownModels: [
      { id: 'gpt-4o-mini', modality: 'chat' }
    ]
  }
];
