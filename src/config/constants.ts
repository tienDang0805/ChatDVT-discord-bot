import dotenv from 'dotenv';
dotenv.config();

export const DISCORD_TOKEN = process.env.DISCORD_TOKEN || '';
export const CLIENT_ID = process.env.CLIENT_ID || '';
export const GUILD_ID = process.env.GUILD_ID || '';
export const MONGODB_URI = process.env.MONGODB_URI || '';
export const ADMIN_ID = process.env.ADMIN_ID || '';

// Default System Prompt (Backup)
export const DEFAULT_SYSTEM_PROMPT = process.env.SYSTEM_PROMPT || '';

export const GEMINI_CHAT_CONFIG = {
  model: "gemini-3.1-flash-lite",
  modelName: "gemini-3.1-flash-lite",
  generationConfig: {
    temperature: 1.0,
    topP: 0.95,
    topK: 40,
    maxOutputTokens: 2048,
  }
};

export const GEMINI_REQUEST_TIMEOUT_MS = 20_000;

export const WEB_CHAT_MODEL_FALLBACKS: readonly string[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemma-4-26b-a4b-it",
];

export const WEB_CHAT_GENERATION_CONFIG = {
  temperature: 0.9,
  topP: 0.95,
  topK: 64,
  maxOutputTokens: 1024,
};

export const GEMINI_LOGIC_CONFIG = {
  modelName: "gemini-3.1-flash-lite",
  generationConfig: {
    temperature: 0.9,
    topK: 1,
    topP: 1,
  }
};

export const GEMINI_TTS_MODEL = "gemini-2.5-flash-preview-tts";

export const GEMINI_IMAGE_MODEL = "gemini-3.1-flash-image";

export const FB_PAGE_ACCESS_TOKEN = process.env.FB_PAGE_ACCESS_TOKEN || '';
export const FB_VERIFY_TOKEN = process.env.FB_VERIFY_TOKEN || '';
export const FB_APP_SECRET = process.env.FB_APP_SECRET || '';
