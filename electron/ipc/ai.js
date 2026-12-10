import { ipcMain } from "electron";
import Groq from "groq-sdk";

export function registerAIHandlers() {
  ipcMain.handle("ai:complete", async (_, messages, options = {}) => {
    const apiKey = process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY;
    if (!apiKey) throw new Error("Set GROQ_API_KEY in the app environment to use chat.");
    const groq = new Groq({ apiKey });
    return groq.chat.completions.create({
      messages,
      model: options.model || "openai/gpt-oss-20b",
      temperature: options.temperature ?? 0.6,
      max_tokens: options.max_tokens ?? 2048,
      top_p: options.top_p ?? 0.95,
      stream: false,
      response_format: options.response_format || { type: "json_object" },
    });
  });
}
