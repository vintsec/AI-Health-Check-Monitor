export type AdapterKind = 'openai_compat' | 'anthropic' | 'gemini' | 'cohere' | 'custom_http';

export interface ProviderDefinition {
  id: string;
  name: string;
  family: 'frontier' | 'open_weights' | 'gateway' | 'cloud' | 'regional';
  defaultModel: string;
  baseUrl: string;
  envKeyName: string;
  kind: AdapterKind;
  requiresCustomHeaders?: boolean;
}

export const PROVIDERS_REGISTRY: ProviderDefinition[] = [
  // Existing / Tracked
  {
    id: 'groq',
    name: 'Groq',
    family: 'frontier',
    defaultModel: 'llama-3.1-8b-instant',
    baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    envKeyName: 'GROQ_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    family: 'gateway',
    defaultModel: 'openrouter/free',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    envKeyName: 'OPENROUTER_API_KEY',
    kind: 'openai_compat',
    requiresCustomHeaders: true
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    family: 'open_weights',
    defaultModel: 'meta/llama-3.1-8b-instruct',
    baseUrl: 'https://integrate.api.nvidia.com/v1/chat/completions',
    envKeyName: 'NVIDIA_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    family: 'frontier',
    defaultModel: 'mistral-small-latest',
    baseUrl: 'https://api.mistral.ai/v1/chat/completions',
    envKeyName: 'MISTRAL_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'cohere',
    name: 'Cohere',
    family: 'frontier',
    defaultModel: 'command',
    baseUrl: 'https://api.cohere.com/v1/chat',
    envKeyName: 'COHERE_API_KEY',
    kind: 'cohere'
  },
  {
    id: 'sambanova',
    name: 'SambaNova',
    family: 'open_weights',
    defaultModel: 'Meta-Llama-3.3-70B-Instruct',
    baseUrl: 'https://api.sambanova.ai/v1/chat/completions',
    envKeyName: 'SAMBANOVA_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'sarvam',
    name: 'Sarvam',
    family: 'regional',
    defaultModel: 'sarvam-m',
    baseUrl: 'https://api.sarvam.ai/v1/chat/completions',
    envKeyName: 'SARVAM_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'synap402',
    name: 'Synap402',
    family: 'gateway',
    defaultModel: 'qwen3-coder-30b',
    baseUrl: 'https://synap402.com/v1/chat/completions',
    envKeyName: 'SYNAP402_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'zai',
    name: 'Zhipu AI (ZAI)',
    family: 'frontier',
    defaultModel: 'glm-4',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    envKeyName: 'ZAI_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'meganova',
    name: 'Meganova',
    family: 'open_weights',
    defaultModel: 'meganova-70b',
    baseUrl: 'https://api.meganova.ai/v1/chat/completions',
    envKeyName: 'MEGANOVA_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'lynkrra',
    name: 'Lynkrra',
    family: 'gateway',
    defaultModel: 'lynkrra-base',
    baseUrl: 'https://api.lynkrra.ai/v1/chat/completions',
    envKeyName: 'LYNKRRA_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'gonka',
    name: 'Gonka',
    family: 'gateway',
    defaultModel: 'gonka-v1',
    baseUrl: 'https://api.gonka.ai/v1/chat/completions',
    envKeyName: 'GONKA_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'gemini',
    name: 'Google AI Studio (Gemini)',
    family: 'frontier',
    defaultModel: 'gemini-3.5-flash-lite',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    envKeyName: 'GEMINI_API_KEY',
    kind: 'gemini'
  },

  // Frontier / Native
  {
    id: 'openai',
    name: 'OpenAI',
    family: 'frontier',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    envKeyName: 'OPENAI_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    family: 'frontier',
    defaultModel: 'claude-3-5-sonnet-20241022',
    baseUrl: 'https://api.anthropic.com/v1/messages',
    envKeyName: 'ANTHROPIC_API_KEY',
    kind: 'anthropic'
  },
  {
    id: 'xai',
    name: 'xAI',
    family: 'frontier',
    defaultModel: 'grok-beta',
    baseUrl: 'https://api.x.ai/v1/chat/completions',
    envKeyName: 'XAI_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    family: 'frontier',
    defaultModel: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com/chat/completions',
    envKeyName: 'DEEPSEEK_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    family: 'frontier',
    defaultModel: 'sonar',
    baseUrl: 'https://api.perplexity.ai/chat/completions',
    envKeyName: 'PERPLEXITY_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'ai21',
    name: 'AI21 Labs',
    family: 'frontier',
    defaultModel: 'jamba-1.5-mini',
    baseUrl: 'https://api.ai21.com/studio/v1/chat/completions',
    envKeyName: 'AI21_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'voyage',
    name: 'Voyage AI',
    family: 'frontier',
    defaultModel: 'voyage-3',
    baseUrl: 'https://api.voyageai.com/v1/embeddings',
    envKeyName: 'VOYAGE_API_KEY',
    kind: 'openai_compat'
  },

  // Open-weights / Hosts
  {
    id: 'together',
    name: 'Together AI',
    family: 'open_weights',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    baseUrl: 'https://api.together.xyz/v1/chat/completions',
    envKeyName: 'TOGETHER_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    family: 'open_weights',
    defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct',
    baseUrl: 'https://api.fireworks.ai/inference/v1/chat/completions',
    envKeyName: 'FIREWORKS_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    family: 'open_weights',
    defaultModel: 'llama-3.3-70b',
    baseUrl: 'https://api.cerebras.ai/v1/chat/completions',
    envKeyName: 'CEREBRAS_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'hyperbolic',
    name: 'Hyperbolic',
    family: 'open_weights',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct',
    baseUrl: 'https://api.hyperbolic.xyz/v1/chat/completions',
    envKeyName: 'HYPERBOLIC_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'novita',
    name: 'Novita AI',
    family: 'open_weights',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    baseUrl: 'https://api.novita.ai/v1/openai/chat/completions',
    envKeyName: 'NOVITA_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'nebius',
    name: 'Nebius AI',
    family: 'open_weights',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct',
    baseUrl: 'https://api.studio.nebius.ai/v1/chat/completions',
    envKeyName: 'NEBIUS_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow',
    family: 'open_weights',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    baseUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    envKeyName: 'SILICONFLOW_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'lambda',
    name: 'Lambda Labs',
    family: 'open_weights',
    defaultModel: 'llama-3-70b-instruct',
    baseUrl: 'https://api.lambdalabs.com/v1/chat/completions',
    envKeyName: 'LAMBDA_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'replicate',
    name: 'Replicate',
    family: 'open_weights',
    defaultModel: 'meta/llama-3-3-70b-instruct',
    baseUrl: 'https://api.replicate.com/v1/predictions',
    envKeyName: 'REPLICATE_API_KEY',
    kind: 'custom_http'
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    family: 'open_weights',
    defaultModel: 'meta-llama/Llama-3.3-70B-Instruct',
    baseUrl: 'https://router.huggingface.co/v1/chat/completions',
    envKeyName: 'HUGGINGFACE_API_KEY',
    kind: 'openai_compat'
  },

  // Gateways / Clouds
  {
    id: 'cloudflare_ai_gateway',
    name: 'Cloudflare AI Gateway',
    family: 'gateway',
    defaultModel: 'meta/llama-3.1-8b-instruct',
    baseUrl: 'https://gateway.ai.cloudflare.com/v1/account_id/gateway_name/openai/chat/completions',
    envKeyName: 'CLOUDFLARE_AIG_API_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'azure_openai',
    name: 'Azure OpenAI',
    family: 'cloud',
    defaultModel: 'gpt-4o',
    baseUrl: 'https://YOUR_RESOURCE_NAME.openai.azure.com/openai/deployments/YOUR_DEPLOYMENT_NAME/chat/completions?api-version=2024-08-01-preview',
    envKeyName: 'AZURE_OPENAI_API_KEY',
    kind: 'openai_compat',
    requiresCustomHeaders: true
  },
  {
    id: 'bedrock',
    name: 'AWS Bedrock',
    family: 'cloud',
    defaultModel: 'anthropic.claude-3-5-sonnet-20241022-v2:0',
    baseUrl: 'https://bedrock-runtime.us-east-1.amazonaws.com',
    envKeyName: 'AWS_ACCESS_KEY_ID',
    kind: 'custom_http'
  },
  {
    id: 'vertex_ai',
    name: 'Google Cloud Vertex AI',
    family: 'cloud',
    defaultModel: 'gemini-1.5-pro',
    baseUrl: 'https://us-central1-aiplatform.googleapis.com/v1/projects/PROJECT/locations/us-central1/publishers/google/models/gemini-1.5-pro:generateContent',
    envKeyName: 'VERTEX_AI_API_KEY',
    kind: 'gemini'
  },
  {
    id: 'litellm',
    name: 'LiteLLM Proxy',
    family: 'gateway',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'http://localhost:4000/v1/chat/completions',
    envKeyName: 'LITELLM_MASTER_KEY',
    kind: 'openai_compat'
  },
  {
    id: 'portkey',
    name: 'Portkey AI Gateway',
    family: 'gateway',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'https://api.portkey.ai/v1/chat/completions',
    envKeyName: 'PORTKEY_API_KEY',
    kind: 'openai_compat',
    requiresCustomHeaders: true
  },
  {
    id: 'helicone',
    name: 'Helicone Gateway',
    family: 'gateway',
    defaultModel: 'gpt-4o-mini',
    baseUrl: 'https://oai.helicone.ai/v1/chat/completions',
    envKeyName: 'HELICONE_API_KEY',
    kind: 'openai_compat',
    requiresCustomHeaders: true
  }
];
