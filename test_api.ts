import { GoogleGenAI } from "@google/genai";

async function main() {
  console.log("GEMINI_API_KEY length:", process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.length : "undefined");
  if (!process.env.GEMINI_API_KEY) {
    console.error("No API key configured!");
    return;
  }
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  try {
    const res = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: "Hello! Tell me in 1 word if you are working."
    });
    console.log("Gemini API works!", res.text);
  } catch (err: any) {
    console.error("Gemini API error:", err);
  }
}

main();
