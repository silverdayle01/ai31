import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Helper for retrying with exponential backoff
async function retryWithBackoff<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: any;
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      if (error?.status === 429 || error?.code === 429 || error?.message?.includes('429')) {
        // Check if it is a permanent quota exhaustion (Daily limit) vs transient rate limit
        if (error?.message?.toLowerCase().includes('quota') || error?.message?.toLowerCase().includes('exhausted')) {
          console.error(`[Gemini] Quota Exhausted: ${error.message}`);
          throw new Error("מכסת השימוש היומית בבינה מלאכותית הסתיימה. אנא נסה שוב מחר או השתמש במפתח API משלך.");
        }

        const wait = Math.pow(2, i) * 1000 + Math.random() * 1000;
        console.log(`[Gemini] Rate limited. Retrying in ${Math.round(wait)}ms (Attempt ${i + 1}/${maxRetries + 1})`);
        await new Promise(resolve => setTimeout(resolve, wait));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

async function startServer() {
  // Initialize Database
  const db = new Database("database.sqlite");

  // Create the requested table
  db.exec(`
      CREATE TABLE IF NOT EXISTS label_font_standards (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          min_weight_grams REAL,
          max_weight_grams REAL, -- NULL מייצג "ומעלה"
          food_name_size_mm REAL,
          manufacturer_info_size_mm REAL,
          date_size_mm REAL,
          ingredients_allergens_size_mm REAL,
          min_surface_area_cm2 REAL DEFAULT 0,
          exemption_threshold_cm2 REAL DEFAULT 10
      );
  `);

  // Apply migrations if columns don't exist
  try {
      db.exec("ALTER TABLE label_font_standards ADD COLUMN min_surface_area_cm2 REAL DEFAULT 0");
  } catch (e) {}
  try {
      db.exec("ALTER TABLE label_font_standards ADD COLUMN exemption_threshold_cm2 REAL DEFAULT 10");
  } catch (e) {}

  // Seed or Update the table (Israeli Standards SI 1145)
  db.exec("DELETE FROM label_font_standards"); // Clear old data for clean start as requested

  const insert = db.prepare(`
      INSERT INTO label_font_standards (id, min_weight_grams, max_weight_grams, food_name_size_mm, manufacturer_info_size_mm, date_size_mm, ingredients_allergens_size_mm, min_surface_area_cm2, exemption_threshold_cm2)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const standards = [
      [1, 0, 10, 1.5, 1.5, 1.0, 1.0, 10, 10],      // אריזות זעירות (עד 10 סמ"ר פנים כולל)
      [2, 10.01, 25, 1.5, 1.5, 1.0, 0.9, 80, 10],   // אריזות קטנות (עד 80 סמ"ר חזית) - הקלה ל-0.9 מ"מ
      [3, 25.01, 50, 1.5, 1.5, 1.5, 1.5, 0, 10],    // חטיפים ומוצרים בינוניים
      [4, 50.01, 250, 2.0, 1.5, 1.5, 1.5, 0, 10],   // מוצרים סטנדרטיים
      [5, 250.01, 900, 3.0, 2.0, 2.0, 1.5, 0, 10],  // אריזות גדולות
      [6, 900.01, null, 4.0, 2.0, 2.0, 1.5, 0, 10]  // אריזות גדולות מאוד
  ];

  const sqliteTransaction = db.transaction((data) => {
      for (const row of data) insert.run(...row);
  });
  sqliteTransaction(standards);

  // API Routes
  app.use(express.json());

  app.get("/api/font-standards", (req, res) => {
      try {
          const standards = db.prepare("SELECT * FROM label_font_standards").all();
          res.json(standards);
      } catch (error) {
          res.status(500).json({ error: (error as Error).message });
      }
  });

  app.post("/api/font-standards/:id", (req, res) => {
      try {
          const { id } = req.params;
          const { 
              food_name_size_mm, 
              manufacturer_info_size_mm, 
              date_size_mm, 
              ingredients_allergens_size_mm,
              min_surface_area_cm2,
              exemption_threshold_cm2
          } = req.body;
          
          db.prepare(`
              UPDATE label_font_standards 
              SET food_name_size_mm = ?, 
                  manufacturer_info_size_mm = ?, 
                  date_size_mm = ?, 
                  ingredients_allergens_size_mm = ?,
                  min_surface_area_cm2 = ?,
                  exemption_threshold_cm2 = ?
              WHERE id = ?
          `).run(
              food_name_size_mm, 
              manufacturer_info_size_mm, 
              date_size_mm, 
              ingredients_allergens_size_mm, 
              min_surface_area_cm2,
              exemption_threshold_cm2,
              id
          );
          
          res.json({ success: true });
      } catch (error) {
          res.status(500).json({ error: (error as Error).message });
      }
  });

  // Gemini API Routes
  app.post("/api/ai/analyze", async (req, res) => {
    try {
      const { prompt, model = "gemini-flash-latest" } = req.body;
      console.log(`[Gemini] Starting analysis with model: ${model}`);
      
      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }

      const result = await retryWithBackoff(() => ai.models.generateContent({
        model: model,
        contents: prompt,
        config: { responseMimeType: "application/json" }
      }));

      res.json({ text: result.text });
    } catch (error: any) {
      console.error("[Gemini API Error]:", error);
      res.status(error.status || 500).json({ 
        error: error.message || "AI analysis failed",
        code: error.code || "unknown"
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

