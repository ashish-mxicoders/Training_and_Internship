import {GoogleGenAI} from "@google/genai"
import {env} from "../../config/env.js"

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// Agar GEMINI_API_KEY set nahi hai toh null return karega (app crash nahi hogi)
export const geminiClient = env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: env.GEMINI_API_KEY })
  : null;