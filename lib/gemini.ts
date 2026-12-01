import { GoogleGenAI, type Content } from "@google/genai";
import type { ChatTurn } from "@/lib/chat/types";

export function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model) return null;
  return { ai: new GoogleGenAI({ apiKey }), model };
}

export function toContents(turns: ChatTurn[]): Content[] {
  return turns.map((turn) => ({
    role: turn.role === "assistant" ? "model" : "user",
    parts: [{ text: turn.content }],
  }));
}
