import { prisma } from './prisma.js';

export const AI_PROVIDERS = ['gemini', 'ollama', 'gpt', 'claude', 'notebook', 'custom'];

export const DEFAULT_AI_CONFIG = {
  provider: process.env.AI_PROVIDER || 'gemini',
  geminiApiKey: process.env.AI_GEMINI_API_KEY || '',
  geminiModel: process.env.AI_GEMINI_MODEL || 'gemini-2.5-flash',
  ollamaBaseUrl: process.env.AI_OLLAMA_BASE_URL || 'http://ollama:11434',
  ollamaModel: process.env.AI_OLLAMA_MODEL || 'qwen3:8b',
  openaiApiKey: process.env.AI_OPENAI_API_KEY || '',
  openaiModel: process.env.AI_OPENAI_MODEL || 'gpt-4o-mini',
  claudeApiKey: process.env.AI_CLAUDE_API_KEY || '',
  claudeModel: process.env.AI_CLAUDE_MODEL || 'claude-3-5-haiku-latest',
  notebookEngine: 'gemini',
  notebookSources: '',
  customBaseUrl: process.env.AI_CUSTOM_BASE_URL || '',
  customApiKey: process.env.AI_CUSTOM_API_KEY || '',
  customModel: process.env.AI_CUSTOM_MODEL || '',
  fallbackToOllama: false,
  enableStudentTutor: true,
};

export async function getAiConfig() {
  const item = await prisma.cmsItem.findFirst({
    where: { section: 'ai_config' },
    orderBy: { updatedAt: 'desc' },
  });
  if (item?.meta && typeof item.meta === 'object') {
    return { ...DEFAULT_AI_CONFIG, ...item.meta };
  }
  return { ...DEFAULT_AI_CONFIG };
}

function maskSecret(val) {
  if (!val || val.length < 8) return val ? '••••' : '';
  return `${val.slice(0, 4)}••••${val.slice(-4)}`;
}

export function maskAiConfig(cfg) {
  return {
    ...cfg,
    hasGeminiKey: Boolean(cfg.geminiApiKey),
    hasOpenaiKey: Boolean(cfg.openaiApiKey),
    hasClaudeKey: Boolean(cfg.claudeApiKey),
    hasCustomKey: Boolean(cfg.customApiKey),
    geminiApiKey: maskSecret(cfg.geminiApiKey),
    openaiApiKey: maskSecret(cfg.openaiApiKey),
    claudeApiKey: maskSecret(cfg.claudeApiKey),
    customApiKey: maskSecret(cfg.customApiKey),
  };
}

export function parseJsonFromAi(rawText) {
  const cleaned = String(rawText || '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const startObj = cleaned.indexOf('{');
    const startArr = cleaned.indexOf('[');
    const start =
      startArr !== -1 && (startObj === -1 || startArr < startObj) ? startArr : startObj;
    const end = start === startArr ? cleaned.lastIndexOf(']') : cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('AI response did not contain valid JSON');
  }
}

async function callGemini(cfg, systemPrompt, userPrompt) {
  if (!cfg.geminiApiKey) throw new Error('Gemini API key is not configured');
  const model = cfg.geminiModel || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  if (!text) throw new Error('Empty response from Gemini');
  return text;
}

async function callOpenAiCompatible(baseUrl, apiKey, model, systemPrompt, userPrompt, providerLabel) {
  if (!baseUrl) throw new Error(`${providerLabel} base URL is not configured`);
  const endpoint = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.4,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `${providerLabel} HTTP ${res.status}`);
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text) throw new Error(`Empty response from ${providerLabel}`);
  return text;
}

async function callClaude(cfg, systemPrompt, userPrompt) {
  if (!cfg.claudeApiKey) throw new Error('Claude API key is not configured');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cfg.claudeApiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: cfg.claudeModel || 'claude-3-5-haiku-latest',
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Claude HTTP ${res.status}`);
  const text = data?.content?.map((c) => c.text).join('') || '';
  if (!text) throw new Error('Empty response from Claude');
  return text;
}

async function callOllama(cfg, systemPrompt, userPrompt) {
  const baseUrl = (cfg.ollamaBaseUrl || 'http://ollama:11434').replace(/\/$/, '');
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: cfg.ollamaModel || 'qwen3:8b',
      stream: false,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `Ollama HTTP ${res.status}`);
  const text = data?.message?.content || data?.response || '';
  if (!text) throw new Error('Empty response from Ollama');
  return text;
}

export async function generateAiCompletion({ systemPrompt, userPrompt, overrideProvider, notebookContext }) {
  const cfg = await getAiConfig();
  let activeProvider = overrideProvider || cfg.provider || 'gemini';

  let finalUserPrompt = userPrompt;
  if (activeProvider === 'notebook') {
    const sources = [cfg.notebookSources, notebookContext].filter(Boolean).join('\n\n---\n\n');
    if (sources) {
      finalUserPrompt = `Use ONLY the following Notebook / Syllabus Sources as your primary knowledge base:\n\n${sources}\n\nTask:\n${userPrompt}`;
    }
    activeProvider = cfg.notebookEngine || 'gemini';
  }

  const runProvider = async (prov) => {
    switch (prov) {
      case 'gemini':
        return callGemini(cfg, systemPrompt, finalUserPrompt);
      case 'gpt':
        if (!cfg.openaiApiKey) throw new Error('OpenAI (GPT) API key is not configured');
        return callOpenAiCompatible('https://api.openai.com/v1', cfg.openaiApiKey, cfg.openaiModel || 'gpt-4o-mini', systemPrompt, finalUserPrompt, 'GPT');
      case 'claude':
        return callClaude(cfg, systemPrompt, finalUserPrompt);
      case 'ollama':
        return callOllama(cfg, systemPrompt, finalUserPrompt);
      case 'custom':
        return callOpenAiCompatible(cfg.customBaseUrl, cfg.customApiKey, cfg.customModel, systemPrompt, finalUserPrompt, 'Custom AI');
      default:
        throw new Error(`Unsupported AI provider: ${prov}`);
    }
  };

  try {
    const text = await runProvider(activeProvider);
    return { text, providerUsed: activeProvider };
  } catch (err) {
    if (cfg.fallbackToOllama && activeProvider !== 'ollama') {
      const text = await callOllama(cfg, systemPrompt, finalUserPrompt);
      return { text, providerUsed: 'ollama (fallback)' };
    }
    throw err;
  }
}
