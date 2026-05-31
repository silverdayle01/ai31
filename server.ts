import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import moduleLib from "module";

dotenv.config();

const app = express();
const PORT = 3000;

// Helper to map string types to GoogleGenAI Type enums
const mapStringToSchemaType = (schema: any): any => {
  if (!schema || typeof schema !== "object") return schema;

  const result = { ...schema };
  if (typeof result.type === "string") {
    const typeUpper = result.type.toUpperCase();
    if (typeUpper in Type) {
      result.type = Type[typeUpper as keyof typeof Type];
    }
  }

  if (result.properties) {
    const mappedProps: any = {};
    for (const key of Object.keys(result.properties)) {
      mappedProps[key] = mapStringToSchemaType(result.properties[key]);
    }
    result.properties = mappedProps;
  }

  if (result.items) {
    result.items = mapStringToSchemaType(result.items);
  }

  return result;
};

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
      
      // Retry on Rate Limit (429), Service Unavailable (503), or high demand
      const isRateLimit = error?.status === 429 || error?.code === 429 || error?.message?.includes('429');
      const isServiceUnavailable = error?.status === 503 || error?.code === 503 || error?.message?.includes('503');
      const isHighDemand = error?.message?.toLowerCase().includes('high demand') || error?.message?.toLowerCase().includes('unavailable');

      if (isRateLimit || isServiceUnavailable || isHighDemand) {
        // Check if it is a permanent quota exhaustion (Daily limit) vs transient rate limit
        if (error?.message?.toLowerCase().includes('quota') || error?.message?.toLowerCase().includes('exhausted')) {
          console.error(`[Gemini] Quota Exhausted: ${error.message}`);
          throw new Error("מכסת השימוש היומית בבינה מלאכותית הסתיימה. אנא נסה שוב מחר או השתמש במפתח API משלך.");
        }

        if (i === maxRetries) throw error;

        const wait = Math.pow(2, i) * 1000 + Math.random() * 1000;
        console.log(`[Gemini] Transient error (${error.status || error.code}). Retrying in ${Math.round(wait)}ms (Attempt ${i + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, wait));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

// Pure JS Database Mock for Serverless/Vercel environments without native compile flags
class MockDatabase {
  private data: any[] = [];
  
  constructor(dbPath: string) {
    console.log(`[MockDatabase] Active - Using pure JS in-memory database for: ${dbPath}`);
  }

  exec(sql: string) {
    if (sql.includes("DELETE FROM label_font_standards")) {
      this.data = [];
    }
    return this;
  }

  prepare(sql: string) {
    const self = this;
    const lowerSql = sql.toLowerCase();
    
    if (lowerSql.includes("insert into label_font_standards")) {
      return {
        run: (...args: any[]) => {
          const [
            id, 
            min_weight_grams, 
            max_weight_grams, 
            food_name_size_mm, 
            manufacturer_info_size_mm, 
            date_size_mm, 
            ingredients_allergens_size_mm, 
            min_surface_area_cm2, 
            exemption_threshold_cm2
          ] = args;
          self.data.push({
            id: Number(id),
            min_weight_grams: Number(min_weight_grams),
            max_weight_grams: max_weight_grams === null ? null : Number(max_weight_grams),
            food_name_size_mm: Number(food_name_size_mm),
            manufacturer_info_size_mm: Number(manufacturer_info_size_mm),
            date_size_mm: Number(date_size_mm),
            ingredients_allergens_size_mm: Number(ingredients_allergens_size_mm),
            min_surface_area_cm2: Number(min_surface_area_cm2 || 0),
            exemption_threshold_cm2: Number(exemption_threshold_cm2 || 10)
          });
          return { changes: 1, lastInsertRowid: id };
        }
      };
    }
    
    if (lowerSql.includes("select * from label_font_standards")) {
      return {
        all: () => {
          return [...self.data];
        }
      };
    }
    
    if (lowerSql.includes("update label_font_standards")) {
      return {
        run: (...args: any[]) => {
          const [
            food_name_size_mm, 
            manufacturer_info_size_mm, 
            date_size_mm, 
            ingredients_allergens_size_mm, 
            min_surface_area_cm2,
            exemption_threshold_cm2,
            id
          ] = args;
          const record = self.data.find(r => r.id === Number(id));
          if (record) {
            record.food_name_size_mm = Number(food_name_size_mm);
            record.manufacturer_info_size_mm = Number(manufacturer_info_size_mm);
            record.date_size_mm = Number(date_size_mm);
            record.ingredients_allergens_size_mm = Number(ingredients_allergens_size_mm);
            record.min_surface_area_cm2 = Number(min_surface_area_cm2);
            record.exemption_threshold_cm2 = Number(exemption_threshold_cm2);
          }
          return { changes: record ? 1 : 0 };
        }
      };
    }

    return {
      run: () => ({ changes: 0 }),
      all: () => []
    };
  }

  transaction(fn: Function) {
    return (...args: any[]) => {
      return fn(...args);
    };
  }
}

// Initialize Database dynamically to prevent static imports of native addons
let db: any;
const dbPath = process.env.VERCEL ? "/tmp/database.sqlite" : "database.sqlite";

if (process.env.VERCEL) {
  console.log("[Database] Running on VERCEL, using MockDatabase");
  db = new MockDatabase(dbPath);
} else {
  try {
    const createRequireFn = moduleLib.createRequire || (moduleLib as any).default?.createRequire;
    if (createRequireFn) {
      const metaUrl = (typeof import.meta !== "undefined" && import.meta.url) ? import.meta.url : "file:///";
      const requireModule = createRequireFn(metaUrl);
      const pkgName = ["better", "sqlite3"].join("-");
      const DatabaseConstructor = requireModule(pkgName);
      db = new DatabaseConstructor(dbPath);
      console.log("[Database] Loaded native better-sqlite3 successfully");
    } else {
      throw new Error("createRequire function is not available on this platform");
    }
  } catch (error: any) {
    console.log("[Database] Falling back to pure JS in-memory database mock because:", error?.message || error);
    db = new MockDatabase(dbPath);
  }
}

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

const sqliteTransaction = db.transaction((data: any) => {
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
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: "מפתח ה-Gemini API חסר בהגדרות המערכת. אנא הגדר את GEMINI_API_KEY.",
        code: "missing_api_key"
      });
    }
    try {
      const { prompt, model = "gemini-3.5-flash", config = {} } = req.body;
      console.log(`[Gemini] Starting analysis with model: ${model}`);
      
      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }

      if (config.responseSchema) {
        config.responseSchema = mapStringToSchemaType(config.responseSchema);
      }

      const result = await retryWithBackoff(() => ai.models.generateContent({
        model: model,
        contents: prompt,
        config: { 
          responseMimeType: "application/json",
          ...config
        }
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

  app.post("/api/ai/recommend-shelf-life", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: "מפתח ה-Gemini API חסר. לא ניתן לקבל המלצות.",
        code: "missing_api_key"
      });
    }
    try {
      const { name, description, ingredients, existingDeclarations, availableDeclarations } = req.body;
      
      const prompt = `
        System Role:
        אתה מומחה לבטיחות מזון וטכנולוגיית מזון. עליך להמליץ על חיי מדף (ימים) ועל הצהרות מתאימות למוצר מזון.
        
        Logic:
        1. נתח את שם המוצר, התיאור והרכיבים כדי להבין את רמת הרגישות המיקרוביאלית (חלב, בשר, דגים -> רגישות גבוהה; רטבים, שימורים -> בינונית; יבשים -> נמוכה).
        2. המלץ על מספר ימים ל"מומלץ לשימוש עד" (חיי מדף כלליים).
        3. המלץ על מספר ימים ל"שימוש לאחר פתיחה".
        4. חשוב מאוד: עליך לבחור אך ורק מתוך "רשימת הצהרות זמינות במערכת" שמוצגת לעיל! המלץ רק על הצהרות בטיחותיות או תנאי אחסון שמתאימות למוצר וקשורות ישירות לחיי המדף.
           אל תמציא הצהרות חדשות שלא קיימות ברשימה זו! כל הצהרה מומלצת במערך 'recommended_declarations' חייבת להיות זהה לחלוטין (מילה במילה) לאחת מההצהרות שנמצאות ברשימה שסופקה.
           אם אין הצהרה שגרתית מתאימה ברשימה לעיל, אנא אל תחזיר שום הצהרה במערך המלצות זה.
        5. הסבר את ההיגיון שלך בעברית, כולל התייחסות לרגישות המוצר.
        
        Input:
        - שם המוצר: ${name}
        - תיאור: ${description}
        - רכיבים: ${ingredients.join(", ")}
        - הצהרות קיימות: ${existingDeclarations.join(", ")}
        
        - רשימת הצהרות זמינות במערכת (מתוכן עליך לבחור בלבד!):
        ${Array.isArray(availableDeclarations) ? availableDeclarations.map((d: any) => `- ${d.text}`).join('\n') : ''}
      `;

      const result = await retryWithBackoff(() => ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT" as any, // Cast to any to avoid Type enum issues if not imported here
            properties: {
              best_before_days: { type: "NUMBER" as any },
              shelf_life_after_opening_days: { type: "NUMBER" as any },
              recommended_declarations: { 
                type: "ARRAY" as any,
                items: { type: "STRING" as any }
              },
              explanation: { type: "STRING" as any },
              sensitivity: {
                type: "OBJECT" as any,
                properties: {
                  level: { type: "STRING" as any, enum: ['high', 'medium', 'low'] },
                  reason: { type: "STRING" as any }
                },
                required: ["level", "reason"]
              }
            },
            required: ["best_before_days", "shelf_life_after_opening_days", "recommended_declarations", "explanation", "sensitivity"]
          }
        }
      }));

      res.json(JSON.parse(result.text));
    } catch (error: any) {
      console.error("[Gemini Shelf Life Error]:", error);
      res.status(error.status || 500).json({ error: error.message });
    }
  });

  app.post("/api/ai/recommend-packaging", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: "מפתח ה-Gemini API חסר.",
        code: "missing_api_key"
      });
    }
    try {
      const { name, description, weight } = req.body;
      
      const prompt = `
        System Role:
        אתה מומחה לאריזות מזון וטכנולוגיית ייצור. עליך להמליץ על סוג האריזה והמידות המתאימות ביותר למוצר מזון בהתבסס על השם, התיאור והמשקל שלו.
        
        Logic:
        1. נתח את שם המוצר והתיאור כדי להבין את השוק והמוצרים הדומים לו (למשל: דגני בוקר -> תיבה, שתייה -> גליל, חטיף -> שקית שטוחה).
        2. המלץ על סוג אריזה: 'box' (תיבה), 'cylinder' (גליל/בקבוק), או 'flat' (אריזה שטוחה/שקית).
        3. המלץ על מידות הגיוניות בס"מ בהתאם למשקל (${weight} גרם).
        4. ספק הסבר קצר בעברית למה בחרת באריזה זו ועל איזה מוצרים דומים זה מתבסס.
        
        Input:
        - שם המוצר: ${name}
        - תיאור: ${description}
        - משקל נטו: ${weight} גרם
        
        Requirements:
        - עבור 'box': ספק length, height, depth.
        - עבור 'cylinder': ספק diameter, height.
        - עבור 'flat': ספק width, height.
        - כל המידות בס"מ.
      `;

      const result = await retryWithBackoff(() => ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT" as any,
            properties: {
              packaging_type: { type: "STRING" as any, enum: ['box', 'cylinder', 'flat'] },
              dimensions: {
                type: "OBJECT" as any,
                properties: {
                  length: { type: "NUMBER" as any },
                  height: { type: "NUMBER" as any },
                  depth: { type: "NUMBER" as any },
                  diameter: { type: "NUMBER" as any },
                  width: { type: "NUMBER" as any }
                }
              },
              explanation: { type: "STRING" as any }
            },
            required: ["packaging_type", "dimensions", "explanation"]
          }
        }
      }));

      res.json(JSON.parse(result.text));
    } catch (error: any) {
      console.error("[Gemini Packaging Error]:", error);
      res.status(error.status || 500).json({ error: error.message });
    }
  });

async function startServer() {
  if (process.env.VERCEL) {
    // Skip dev server and listen on Vercel
    return;
  }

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

export default app;

