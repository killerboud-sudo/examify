import { anthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { openai } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';

export type ProviderId = 'claude' | 'gemini' | 'gemini-3.8-flash' | 'gemini-helium' | 'openai';
type Provider = { label: string; envKey: string; model: () => LanguageModel };

const geminiKey = () => process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
const geminiModel = (name: string) => createGoogleGenerativeAI({ apiKey: geminiKey() })(name);

export const PROVIDERS: Record<ProviderId, Provider> = {
  claude: { label: 'Claude', envKey: 'ANTHROPIC_API_KEY', model: () => anthropic(process.env.CLAUDE_MODEL ?? 'claude-sonnet-5-5') },
  gemini: {
    label: 'gemini-3.5-flash-lite',
    envKey: 'GOOGLE_GENERATIVE_AI_API_KEY',
    model: () => geminiModel(process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite'),
  },
  'gemini-3.8-flash': {
    label: 'gemini-3.8-flash',
    envKey: 'GOOGLE_GENERATIVE_AI_API_KEY',
    model: () => geminiModel('gemini-3.8-flash'),
  },
  'gemini-helium': {
    label: 'gemini-helium',
    envKey: 'GOOGLE_GENERATIVE_AI_API_KEY',
    model: () => geminiModel('gemini-helium'),
  },
  openai: { label: 'ChatGPT', envKey: 'OPENAI_API_KEY', model: () => openai(process.env.OPENAI_MODEL ?? 'gpt-4o') },
};

export const enabledProviders = () =>
  (Object.keys(PROVIDERS) as ProviderId[]).filter((id) =>
    PROVIDERS[id].envKey === 'GOOGLE_GENERATIVE_AI_API_KEY' ? !!geminiKey() : !!process.env[PROVIDERS[id].envKey]
  );
