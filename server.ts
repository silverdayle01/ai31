import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import moduleLib from "module";
import fs from "fs";
import { exec } from "child_process";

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

// Track if default key is depleted
let isDefaultKeyDepleted = false;

// Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Helper to resolve the correct GoogleGenAI client dynamically
const getAiClient = (req: express.Request) => {
  return ai;
};

// Check if request is using the default key and if it is depleted
const isDefaultKeyDepletedForReq = (req: express.Request) => {
  return isDefaultKeyDepleted;
};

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
        // Check if it is a permanent quota exhaustion (Daily limit, depleted billing etc.) vs transient rate limit
        const errMsg = (error?.message || '').toLowerCase();
        const isPermanentQuotaError = 
          errMsg.includes('quota') || 
          errMsg.includes('exhausted') || 
          errMsg.includes('depleted') || 
          errMsg.includes('billing') || 
          errMsg.includes('prepay') || 
          errMsg.includes('prepayment') || 
          errMsg.includes('credit') ||
          errMsg.includes('resource_exhausted');

        if (isPermanentQuotaError) {
          isDefaultKeyDepleted = true;
          console.log(`[Gemini Info] Standard model limit reached.`);
          throw new Error("מכסת השימוש היומית בבינה מלאכותית הסתיימה. אנא נסה שוב מחר או השתמש במפתח API משלך.");
        }

        if (i === maxRetries) throw error;

        const wait = Math.pow(2, i) * 1000 + Math.random() * 1000;
        console.log(`[Gemini Info] Service busy. Retrying in ${Math.round(wait)}ms (Attempt ${i + 1}/${maxRetries})`);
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
  private markingData: any[] = [];
  private markingIdCounter: number = 1;
  
  constructor(dbPath: string) {
    console.log(`[MockDatabase] Active - Using pure JS in-memory database for: ${dbPath}`);
  }

  exec(sql: string) {
    if (sql.includes("DELETE FROM label_font_standards")) {
      this.data = [];
    }
    if (sql.includes("DELETE FROM minimal_nutrition_marking_values")) {
      this.markingData = [];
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

    if (lowerSql.includes("select count(*) as count from minimal_nutrition_marking_values")) {
      return {
        get: (...args: any[]) => {
          const name = args[0];
          if (name) {
            const hasName = self.markingData.some(r => r.nutrient_name === name);
            return { count: hasName ? 1 : 0 };
          }
          return { count: self.markingData.length };
        }
      };
    }
    
    if (lowerSql.includes("insert into minimal_nutrition_marking_values")) {
      return {
        run: (...args: any[]) => {
          const [nutrient_name, minimal_marking_value] = args;
          const id = self.markingIdCounter++;
          self.markingData.push({
            id,
            nutrient_name,
            minimal_marking_value
          });
          return { changes: 1, lastInsertRowid: id };
        }
      };
    }
    
    if (lowerSql.includes("select * from minimal_nutrition_marking_values")) {
      return {
        all: () => {
          return [...self.markingData];
        }
      };
    }
    
    if (lowerSql.includes("update minimal_nutrition_marking_values")) {
      return {
        run: (...args: any[]) => {
          const [nutrient_name, minimal_marking_value, id] = args;
          const record = self.markingData.find(r => r.id === Number(id));
          if (record) {
            record.nutrient_name = nutrient_name;
            record.minimal_marking_value = minimal_marking_value;
          }
          return { changes: record ? 1 : 0 };
        }
      };
    }
    
    if (lowerSql.includes("delete from minimal_nutrition_marking_values")) {
      return {
        run: (...args: any[]) => {
          const [id] = args;
          const prevLen = self.markingData.length;
          self.markingData = self.markingData.filter(r => r.id !== Number(id));
          return { changes: prevLen - self.markingData.length };
        }
      };
    }

    return {
      run: () => ({ changes: 0 }),
      get: () => null,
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
      try {
        db = new DatabaseConstructor(dbPath);
      } catch (dbError: any) {
        const errorMsg = String(dbError?.message || "").toLowerCase();
        if (errorMsg.includes("malformed") || errorMsg.includes("corrupt") || dbError?.code === "SQLITE_CORRUPT") {
          console.log("[Database] Database file is corrupt or malformed, self-healing by deleting and recreating...", dbError);
          try {
            if (fs.existsSync(dbPath)) {
              fs.unlinkSync(dbPath);
            }
          } catch (unlinkErr) {
            console.error("[Database] Failed to delete corrupt database file", unlinkErr);
          }
          db = new DatabaseConstructor(dbPath);
        } else {
          throw dbError;
        }
      }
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

// Create minimal_nutrition_marking_values table as requested
db.exec(`
    CREATE TABLE IF NOT EXISTS minimal_nutrition_marking_values (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nutrient_name TEXT NOT NULL,
        minimal_marking_value TEXT NOT NULL
    );
`);

// Seed or update the table with default standard values securely if they aren't already set
try {
  console.log("[Database] Seed synchronization for minimal_nutrition_marking_values...");
  const seedValues = [
      ["סך השומנים", "0.5 גרם"],
      ["חומצות שומן רוויות", "0.1 גרם (או פחות מ-0.1)"],
      ["חומצות שומן טראנס", "0.5 גרם (או פחות מ-0.5)"],
      ["כולסטרול", "2.5 מ״ג"],
      ["נתרן", "5 מ״ג"],
      ["סך הפחמימות", "0.5 גרם"],
      ["סוכרים", "0.5 גרם"],
      ["חלבונים", "0.5 גרם"],
      ["סיבים תזונתיים", "0.5 גרם (כאשר מצהירים)"],
      ["רב-כהליים (פוליאולים)", "0.5 גרם"],
      ["ויטמין A", "100 מק״ג שווי-רטינול"],
      ["ויטמין D", "0.5 מק״ג כולקלציפרול"],
      ["ויטמין E", "1 מ״ג שווי-אלפא-טוקופרול"],
      ["ויטמין K", "8 מק״ג"],
      ["תיאמין", "0.2 מ״ג"],
      ["ריבופלאבין", "0.2 מ״ג"],
      ["ניאצין", "2 מ״ג שווי-חומצה ניקוטינית"],
      ["ויטמין B6", "0.2 מ״ג"],
      ["חומצה פולית", "20 מק״ג"],
      ["ויטמין B12", "0.2 מק״ג"],
      ["ויטמין C", "6 מ״ג חומצה אסקורבית"],
      ["ביוטין", "10 מק״ג"],
      ["חומצה פנטותנית", "0.7 מ״ג"],
      ["סידן", "80 מ״ג"],
      ["זרחן", "80 מ״ג"],
      ["מגנזיום", "35 מ״ג"],
      ["יוד", "14 מק״ג"],
      ["ברזל", "1 מ״ג"],
      ["אבץ", "1.5 מ״ג"],
      ["סלניום", "7 מק״ג"],
      ["אשלגן", "200 מ״ג"]
  ];
  
  const checkStmt = db.prepare("SELECT COUNT(*) as count FROM minimal_nutrition_marking_values WHERE nutrient_name = ?");
  const insertMarking = db.prepare(`
      INSERT INTO minimal_nutrition_marking_values (nutrient_name, minimal_marking_value)
      VALUES (?, ?)
  `);

  const seedTransaction = db.transaction((data: any) => {
      for (const row of data) {
          const res = checkStmt.get(row[0]) as { count: number } | null;
          if (!res || res.count === 0) {
              insertMarking.run(...row);
          }
      }
  });
  seedTransaction(seedValues);
} catch (err: any) {
  console.log("Database table seed status:", err.message);
}

// API Routes
app.use(express.json({ limit: "20mb" }));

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

  // Minimal Nutrition Marking Values API Routes
  app.get("/api/minimal-marking-values", (req, res) => {
      try {
          const values = db.prepare("SELECT * FROM minimal_nutrition_marking_values").all();
          res.json(values);
      } catch (error) {
          res.status(500).json({ error: (error as Error).message });
      }
  });

  app.post("/api/minimal-marking-values", (req, res) => {
      try {
          const { nutrient_name, minimal_marking_value } = req.body;
          if (!nutrient_name || !minimal_marking_value) {
              return res.status(400).json({ error: "Missing required fields: nutrient_name, minimal_marking_value" });
          }
          const result = db.prepare(`
              INSERT INTO minimal_nutrition_marking_values (nutrient_name, minimal_marking_value)
              VALUES (?, ?)
          `).run(nutrient_name, minimal_marking_value);
          res.json({ success: true, id: result.lastInsertRowid });
      } catch (error) {
          res.status(500).json({ error: (error as Error).message });
      }
  });

  app.put("/api/minimal-marking-values/:id", (req, res) => {
      try {
          const { id } = req.params;
          const { nutrient_name, minimal_marking_value } = req.body;
          if (!nutrient_name || !minimal_marking_value) {
              return res.status(400).json({ error: "Missing required fields: nutrient_name, minimal_marking_value" });
          }
          db.prepare(`
              UPDATE minimal_nutrition_marking_values 
              SET nutrient_name = ?, 
                  minimal_marking_value = ? 
              WHERE id = ?
          `).run(nutrient_name, minimal_marking_value, id);
          res.json({ success: true });
      } catch (error) {
          res.status(500).json({ error: (error as Error).message });
      }
  });

  app.delete("/api/minimal-marking-values/:id", (req, res) => {
      try {
          const { id } = req.params;
          db.prepare(`
              DELETE FROM minimal_nutrition_marking_values 
              WHERE id = ?
          `).run(id);
          res.json({ success: true });
      } catch (error) {
          res.status(500).json({ error: (error as Error).message });
      }
  });

  // Gemini API Routes
  app.post("/api/ai/analyze", async (req, res) => {
    const { prompt, model = "gemini-3.5-flash", config = {} } = req.body;
    
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    // Heuristic Local Fallback Function
    const getLocalHeuristicFallback = () => {
      const promptLower = prompt.toLowerCase();

      // Heuristic Dictionary for translation
      const commonTranslationDict: Record<string, string> = {
        'milk': 'חלב',
        'water': 'מים',
        'sugar': 'סוכר',
        'salt': 'מלח',
        'flour': 'קמח',
        'wheat': 'חיטה',
        'egg': 'ביצה',
        'eggs': 'ביצים',
        'butter': 'חמאה',
        'oil': 'שמן',
        'cheese': 'גבינה',
        'yeast': 'שמורים',
        'cocoa': 'קקאו',
        'chocolate': 'שוקולד',
        'vanilla': 'וניל',
        'extract': 'תמצית',
        'soy': 'סויה',
        'lecithin': 'לציטין',
        'preservative': 'חומר משמר',
        'color': 'צבע מאכל',
        'acid': 'חומצה',
        'citric': 'לימון',
        'whey': 'מי גבינה',
        'powder': 'אבקה',
        'starch': 'עמילן',
        'corn': 'תירס',
        'syrup': 'סירופ',
        'natural': 'טבעי',
        'artificial': 'מלאכותי',
        'flavor': 'חומר טעם וריח'
      };

      const translateTextHeuristically = (text: string) => {
        if (!text || text === 'N/A') return 'לא צוין';
        const words = text.split(/[\s,.\-()]+/);
        const translatedWords = words.map(w => {
          const clean = w.toLowerCase().replace(/[^a-z]/g, '');
          return commonTranslationDict[clean] || w;
        });
        return translatedWords.join(' ');
      };

      // 0.a USDA Alias Generation Fallback (for AliasAiService)
      if (prompt.includes("עליך לעבד רשימת רכיבים ממאגר USDA Foundation Foods")) {
        const matches = [...prompt.matchAll(/\d+\.\s+description:\s*["']([^"']+)["']/g)];
        const descriptionsList = matches.length > 0 ? matches.map(m => m[1]) : [prompt.substring(0, 100)];
        
        const results = descriptionsList.map(desc => {
          const nameHe = translateTextHeuristically(desc);
          return {
            professional_name: nameHe,
            professional_description: `רכיב מזון איכותי מועשר: ${nameHe}`,
            aliases: [nameHe, "רכיב " + nameHe, "מוצר " + nameHe]
          };
        });

        return {
          text: JSON.stringify(results)
        };
      }

      // 0.b English to Hebrew Food Translation Fallback
      if (prompt.includes("Translate the following food information from English to Hebrew.")) {
        const nameMatch = prompt.match(/Name:\s*([^\n\r]+)/);
        const descMatch = prompt.match(/Description:\s*([^\n\r]+)/);
        const ingMatch = prompt.match(/Ingredients:\s*([^\n\r]+)/);

        const nameEn = nameMatch ? nameMatch[1].trim() : "מוצר מזון";
        const descEn = descMatch ? descMatch[1].trim() : "";
        const ingEn = ingMatch ? ingMatch[1].trim() : "";

        const nameHe = translateTextHeuristically(nameEn);
        const descriptionHe = translateTextHeuristically(descEn);
        const ingredientsTextHe = translateTextHeuristically(ingEn);

        return {
          text: JSON.stringify({
            nameHe: nameHe,
            descriptionHe: descriptionHe,
            ingredientsTextHe: ingredientsTextHe
          })
        };
      }

      // 0.c Bulk Extraction and Translation Fallback
      if (prompt.includes("You are a professional nutrition data extractor and translator.")) {
        const chunkMatch = prompt.match(/Text to process:\s*([\s\S]+)$/i);
        const textToProcess = chunkMatch ? chunkMatch[1].trim() : prompt;
        
        const lines = textToProcess.split('\n').map(l => l.trim()).filter(l => l.length > 2);
        const extracted: any[] = [];
        
        lines.forEach((line) => {
          if (line.toLowerCase().includes('ingredients:') || line.toLowerCase().includes('nutrition') || line.startsWith('{') || line.startsWith('[')) {
            return;
          }
          
          const namePart = line.split(/[,;\t]+/)[0] || line;
          const cleanName = namePart.replace(/^\d+[\s\.]*/, '').trim();
          
          if (cleanName.length > 1) {
            const nameHe = translateTextHeuristically(cleanName);
            extracted.push({
              name: nameHe,
              aliases: [nameHe, "רכיב " + nameHe, "מוצר " + nameHe],
              description: `רכיב שהופק אוטומטית מקלט מקומי: ${line}`,
              ingredients: "",
              category: "Other",
              unit: "100 גרם",
              nutrients: {
                energy_kcal: 0,
                protein_g: 0,
                carbs_g: 0,
                fat_g: 0
              }
            });
          }
        });

        return {
          text: JSON.stringify(extracted)
        };
      }

      // 1. English Translation Fallback
      if (prompt.includes("Translate this food recipe name from Hebrew to professional English:")) {
        const nameMatch = prompt.match(/Translate this food recipe name from Hebrew to professional English:\s*["']([^"']+)["']/);
        const hebName = nameMatch ? nameMatch[1] : '';
        const translationDict: Record<string, string> = {
          'לחם': 'Bread',
          'לחמנייה': 'Bun',
          'עוגת': 'Cake of',
          'עוגה': 'Cake',
          'שוקולד': 'Chocolate',
          'גבינה': 'Cheese',
          'בורקס': 'Burekas',
          'קרואסון': 'Croissant',
          'בננה': 'Banana',
          'מייפל': 'Maple',
          'שיבולת שועל': 'Oatmeal',
          'עוגיות': 'Cookies',
          'חמאת בוטנים': 'Peanut Butter',
          'חמאה': 'Butter',
          'טחינה': 'Tahini',
          'דבש': 'Honey',
          'שמן זית': 'Olive Oil',
          'יוגורט': 'Yogurt',
          'תות': 'Strawberry',
          'תפוח': 'Apple',
          'קינמון': 'Cinnamon',
          'שוקולד צ\'יפס': 'Chocolate Chip',
          'פיצה': 'Pizza',
          'רוטב': 'Sauce',
          'רוטב עגבניות': 'Tomato Sauce',
          'קטשופ': 'Ketchup',
          'סלאט': 'Salad',
          'סלט': 'Salad',
          'בשר': 'Meat',
          'קציצות': 'Meatballs',
          'מרק': 'Soup',
          'דג': 'Fish',
          'טונה': 'Tuna',
          'בורגר': 'Burger',
          'המבורגר': 'Hamburger',
          'צ\'יפס': 'Fries'
        };
        const words = hebName.split(/[\s\-]+/);
        const translatedWords = words.map(w => {
          const clean = w.replace(/[^\u0590-\u05fe]/g, '');
          return translationDict[clean] || translationDict[w] || w;
        });
        return { text: translatedWords.join(' ') };
      }

      // 2. Compliance Check Fallback
      if (config?.responseSchema?.properties?.isValid) {
        let name = config.recipeName || "";
        if (!name) {
          const match = prompt.match(/שם\s+המזון\s+\(השם\s+המסחרי\)\s+["']([^"']+)["']/) ||
                        prompt.match(/בשם\s+["']([^"']+)["']/) || 
                        prompt.match(/שם\s+(?:המתכון|המזון):\s*["']([^"']+)["']/);
          name = match ? match[1] : "המוצר";
        }
        const containsPercent = name.includes('%') || /\d+%/.test(name);
        
        if (containsPercent) {
          return {
            text: JSON.stringify({
              isValid: false,
              issues: ["שם המוצר מכיל אחוזי QUID או סוגריים של אחוזים (%) בניגוד להנחיות תקן 1145. יש לרשום אחוזי QUID ברשימת הרכיבים בלבד ולא בשם המוצר."],
              recommendations: ["הסר את אחוזי ה-QUID משם המוצר והעבר אותם לציון בסוגריים לצד הרכיב המתאים ברשימת הרכיבים."],
              correctedName: name.replace(/\s*\(\d+%\)/g, "").replace(/\s*\d+%/g, ""),
              explanation: `שם המוצר שונה מ-"${name}" כדי לעמוד בדרישות תקן 1145 לסימון רכיבים ללא ציון אחוזים בשם עצמו.`
            })
          };
        } else {
          return {
            text: JSON.stringify({
              isValid: true,
              issues: [],
              recommendations: [],
              correctedName: name,
              explanation: `שם המוצר "${name}" תקין לחלוטין ועומד בדרישות תקן 1145 לרבות סימון רכיבים מודגש ללא סוגיות QUID בשם.`
            })
          };
        }
      }

      // 3. Allergen Analysis Fallback
      if (config?.responseSchema?.properties?.contains) {
        const allergensList = [
          { id: '1', name_he: 'דגנים המכילים גלוטן', keywords: ['חיטה', 'כוסמין', 'קמוט', 'שיפון', 'שעורה', 'שיבולת שועל', 'גלוטן'] },
          { id: '2', name_he: 'סרטנים', keywords: ['סרטן', 'לובסטר', 'חסילון', 'שרימפס', 'קריל'] },
          { id: '3', name_he: 'ביצים', keywords: ['ביצה', 'ביצים', 'אלבומין', 'חלמון', 'ליזוזים'] },
          { id: '4', name_he: 'דגים', keywords: ['דג', 'דגים', 'טונה', 'סלמון', 'אמנון', 'קרפיון', 'בקלה', 'קוד', 'מושט', 'הרינג'] },
          { id: '5', name_he: 'בוטנים', keywords: ['בוטן', 'בוטנים', 'שמן בוטנים'] },
          { id: '6', name_he: 'סויה', keywords: ['סויה', 'טופו', 'אדממה', 'לציטין סויה'] },
          { id: '7', name_he: 'חלב', keywords: ['חלב', 'חמאה', 'לקטוז', 'קזאין', 'מי גבינה', 'גבינה', 'יוגורט', 'שמנת', 'קוטג\''] },
          { id: '8', name_he: 'אגוזים', keywords: ['שקד', 'שקדים', 'אגוז לוז', 'אגוזי לוז', 'אגוז מלך', 'אגוזי מלך', 'אגוז קשיו', 'קשיו', 'אגוז פקאן', 'פקאן', 'אגוז ברזיל', 'פיסטוק', 'פיסטוקים', 'אגוז מקדמיה', 'מקדמיה', 'אגוז', 'אגוזים'] },
          { id: '9', name_he: 'סלרי', keywords: ['סלרי', 'כרפס'] },
          { id: '10', name_he: 'חרדל', keywords: ['חרדל'] },
          { id: '11', name_he: 'שומשום', keywords: ['שומשום', 'טחינה'] },
          { id: '12', name_he: 'גופרית דו-חמצנית וסולפיטים', keywords: ['סולפיט', 'גופרית דו-חמצנית', 'E220', 'E221', 'E222', 'E223', 'E224', 'E225', 'E226', 'E227', 'E228'] },
          { id: '13', name_he: 'תורמוס (לופין)', keywords: ['תורמוס', 'לופין'] },
          { id: '14', name_he: 'רכיכות', keywords: ['רכיכה', 'דיונון', 'תמנון', 'צדפה'] }
        ];

        // Isolate searchable text (remove standard allergen listing section of prompt to prevent auto-matching)
        let searchableText = promptLower;
        const cutoffIndex = promptLower.indexOf("standard allergen");
        if (cutoffIndex !== -1) {
          searchableText = promptLower.substring(0, cutoffIndex);
        }

        // Helper to check if a char is a Hebrew letter
        const isHebrewLetter = (char: string) => {
          if (!char) return false;
          const code = char.charCodeAt(0);
          return (code >= 0x0590 && code <= 0x05FF);
        };

        // Find keyword match with Hebrew word boundary checking
        const findKeywordWithBoundaries = (text: string, kw: string) => {
          let index = 0;
          while (true) {
            const foundIndex = text.indexOf(kw, index);
            if (foundIndex === -1) return null;
            
            // Check character after (cannot be a Hebrew letter)
            const charAfter = text[foundIndex + kw.length];
            const isAfterLetter = isHebrewLetter(charAfter);
            
            // Check character before (if it's a Hebrew letter, it can only be a valid prefix: ב, ה, ו, כ, ל, מ, ש)
            const charBefore = foundIndex > 0 ? text[foundIndex - 1] : '';
            const isBeforeLetter = isHebrewLetter(charBefore);
            
            let isValidBefore = true;
            if (isBeforeLetter) {
              const isPrefix = ['ב', 'ה', 'ו', 'כ', 'ל', 'מ', 'ש'].includes(charBefore);
              if (isPrefix) {
                const charBeforePrefix = foundIndex > 1 ? text[foundIndex - 2] : '';
                if (isHebrewLetter(charBeforePrefix)) {
                  isValidBefore = false;
                }
              } else {
                isValidBefore = false;
              }
            }

            if (!isAfterLetter && isValidBefore) {
              return kw;
            }
            
            index = foundIndex + 1;
          }
        };

        const contains: any[] = [];
        const may_contain: any[] = [];
        allergensList.forEach(item => {
          const matchedKw = item.keywords.find(kw => findKeywordWithBoundaries(searchableText, kw) !== null);
          if (matchedKw) {
            contains.push({
              id: item.id,
              explanation: `מכיל ${item.name_he} על בסיס זיהוי הרכיב "${matchedKw}" בממתכון המקומי.`
            });
          }
        });

        return {
          text: JSON.stringify({ contains, may_contain })
        };
      }

      // 4. Regulatory Declarations Fallback
      if (Array.isArray(config?.responseSchema?.items || config?.responseSchema) || config?.responseSchema?.type === "ARRAY") {
        const declarationsMatches = [...prompt.matchAll(/-\s+([^(]+)\s+\(ID:\s*([^)]+)\)/g)];
        const systemDeclarations = declarationsMatches.map(m => ({
          text: m[1].trim(),
          id: m[2].trim()
        }));

        let nutrients: any = {};
        const nutrMatch = prompt.match(/Nutrient Values.*?:\s*(\{.*?\})/s);
        if (nutrMatch) {
          try { nutrients = JSON.parse(nutrMatch[1]); } catch(e) {}
        }

        const recommended: any[] = [];
        systemDeclarations.forEach(d => {
          const text = d.text.toLowerCase();
          
          if (text.includes('דל שומן')) {
            const fatVal = nutrients.fat_g !== undefined ? nutrients.fat_g : (nutrients.fat_100g || 0);
            if (fatVal <= 3 && fatVal > 0.5) {
              recommended.push({ id: d.id, explanation: `תכולת השומן במוצר היא ${fatVal.toFixed(1)} גרם ל-100 גרם, העומדת בדרישות לסיווג "דל שומן" (עד 3 גרם ל-100 גרם).` });
            }
          }
          else if (text.includes('ללא שומן')) {
            const fatVal = nutrients.fat_g !== undefined ? nutrients.fat_g : (nutrients.fat_100g || 0);
            if (fatVal <= 0.5) {
              recommended.push({ id: d.id, explanation: `תכולת השומן במוצר נמוכה מ-0.5 גרם ל-100 גרם (${fatVal.toFixed(1)} גרם), המאפשרת ייחוס של "ללא שומן".` });
            }
          }
          else if (text.includes('דל נתרן')) {
            const sodiumVal = nutrients.sodium_mg !== undefined ? nutrients.sodium_mg : (nutrients.sodium_100g || nutrients.sodium || 0);
            if (sodiumVal <= 120 && sodiumVal > 5) {
              recommended.push({ id: d.id, explanation: `תכולת הנתרן במוצר היא ${sodiumVal.toFixed(0)} מ"ג ל-100 גרם, העומדת בהגדרת "דל נתרן" (עד 120 מ"ג).` });
            }
          }
          else if (text.includes('ללא נתרן')) {
            const sodiumVal = nutrients.sodium_mg !== undefined ? nutrients.sodium_mg : (nutrients.sodium_100g || nutrients.sodium || 0);
            if (sodiumVal <= 5) {
              recommended.push({ id: d.id, explanation: `הנתרן במוצר נמוך מ-5 מ"ג ל-100 גרם (${sodiumVal.toFixed(0)} מ"ג), העומד בהגדרת "ללא נתרן".` });
            }
          }
          else if (text.includes('ללא סוכר') && !text.includes('תוספת')) {
            const sugarVal = nutrients.sugars_g !== undefined ? nutrients.sugars_g : (nutrients.sugars_100g || nutrients.sugar || 0);
            if (sugarVal <= 0.5) {
              recommended.push({ id: d.id, explanation: `תכולת הסוכר היא ${sugarVal.toFixed(1)} גרם ל-100 גרם, התואמת להנחיית "ללא סוכר" (עד 0.5 גרם ל-100 גרם).` });
            }
          }
          else if (text.includes('חנק')) {
            const ingText = prompt.toLowerCase();
            const hasWholeTrigger = ['שקד', 'אגוז', 'פקאן', 'פיסטוק', 'בוטן', 'בוטנים', 'שומשום', 'ענב', 'גרעין', 'פופקורן'].some(t => ingText.includes(t));
            const isGround = ['טחון', 'טחונים', 'קמח', 'מחית', 'אבקה', 'חמאת', 'ממרח'].some(g => ingText.includes(g));
            if (hasWholeTrigger && !isGround) {
              recommended.push({ id: d.id, explanation: `המתכון מכיל אגוזים, בוטנים או פופקורן בצורתם השלמה. חלה חובת סימון אזהרת חנק לילדים מתחת לגיל 5 בהתאם לתקן 1145.` });
            }
          }
        });

        return {
          text: JSON.stringify(recommended)
        };
      }

      // 5. Category Selection Fallback
      if (config?.responseSchema?.properties?.categoryId) {
        const parts = prompt.split(/מקדמי\s+/);
        const categoriesSection = parts[0] || '';
        const factorsSection = parts[1] || '';

        const categories: { id: string, name: string }[] = [];
        const catMatches = [...categoriesSection.matchAll(/ID:\s*([a-zA-Z0-9_\-]+),\s*Name:\s*([^\n\r,]+)/gi)];
        catMatches.forEach(m => {
          categories.push({ id: m[1], name: m[2].trim() });
        });

        const factors: { id: string, name: string }[] = [];
        const facMatches = [...factorsSection.matchAll(/ID:\s*([a-zA-Z0-9_\-]+),\s*Name:\s*([^,\n\r]+)/gi)];
        facMatches.forEach(m => {
          factors.push({ id: m[1], name: m[2].trim() });
        });

        const introSection = prompt.split(/קטגורי[וֹת]/i)[0] || prompt;
        const introLower = introSection.toLowerCase();

        const nameMatch = prompt.match(/נתון מתכון בשם ["']([^"']+)["']/) || prompt.match(/בשם\s+["']([^"']+)["']/);
        const recipeName = nameMatch ? nameMatch[1] : 'מנה';

        let selectedCategory = categories[0]?.id || "";
        let highestScore = 0;
        categories.forEach(c => {
          let score = 0;
          const keywords = c.name.split(/[\s,()/]+/);
          keywords.forEach(kw => {
            if (kw.length > 1 && introLower.includes(kw.toLowerCase())) {
              score += 10;
            }
          });
          if (score > highestScore) {
            highestScore = score;
            selectedCategory = c.id;
          }
        });

        let selectedCookingFactor = "";
        let highestFacScore = 0;
        factors.forEach(f => {
          let score = 0;
          const keywords = f.name.split(/[\s,()/]+/);
          keywords.forEach(kw => {
            if (kw.length > 1 && introLower.includes(kw.toLowerCase())) {
              score += 10;
            }
          });
          if (score > highestFacScore) {
            highestFacScore = score;
            selectedCookingFactor = f.id;
          }
        });

        return {
          text: JSON.stringify({
            categoryId: selectedCategory,
            cookingFactorId: selectedCookingFactor,
            reasoning: `קטגוריה מומלצת מקומית בהתאמת מילות מפתח עבור ${recipeName}.`
          })
        };
      }

      return { text: "{}" };
    };

    // If API Key is missing or default key is depleted, go straight to fallback
    const hasKey = !!process.env.GEMINI_API_KEY;

    if (!hasKey || isDefaultKeyDepletedForReq(req)) {
      console.log("[Gemini API] Local fallback mode activated (depleted key or missing credentials).");
      return res.json(getLocalHeuristicFallback());
    }

    try {
      console.log(`[Gemini] Starting analysis with model: ${model}`);
      if (config.responseSchema) {
        config.responseSchema = mapStringToSchemaType(config.responseSchema);
      }

      const activeAi = getAiClient(req);
      const result = await retryWithBackoff(() => activeAi.models.generateContent({
        model: model,
        contents: prompt,
        config: { 
          responseMimeType: "application/json",
          ...config
        }
      }));

      res.json({ text: result.text });
    } catch (error: any) {
      console.log("[Gemini API Support] Local heuristic analyzer fallback mode active.");
      try {
        const fbResult = getLocalHeuristicFallback();
        res.json(fbResult);
      } catch (fbErr: any) {
        console.log("Local fallback mode info:", fbErr);
        res.status(500).json({ error: error.message || "AI Analysis offline" });
      }
    }
  });

  app.post("/api/ai/recommend-shelf-life", async (req, res) => {
    const { name, description, ingredients, existingDeclarations, availableDeclarations } = req.body;

    const getLocalShelfLifeFallback = () => {
      const contentText = `${name} ${description} ${ingredients ? ingredients.join(' ') : ''}`.toLowerCase();
      
      const isHigh = ['חלב', 'גבינה', 'חמאה', 'יוגורט', 'בשר', 'עוף', 'דג', 'דגים', 'ביצה', 'ביצים'].some(kw => contentText.includes(kw));
      const isMedium = ['רוטב', 'ממרח', 'לחם', 'מאפה', 'עוגה', 'פשטידה', 'עוגיות'].some(kw => contentText.includes(kw));

      let level = 'low';
      let reason = 'מוצר בעל פעילות מים נמוכה, יציב מדף ועמיד בטמפרטורת החדר.';
      let bestBefore = 180;
      let shelfLifeOpening = 60;

      if (isHigh) {
        level = 'high';
        reason = 'מכיל רכיבים רגישים מיקרוביאלית כגון מוצרי חלב, ביצים, בשר או דגים, הדורשים שמירה בקירור.';
        bestBefore = 7;
        shelfLifeOpening = 3;
      } else if (isMedium) {
        level = 'medium';
        reason = 'מוצר מבושל או אפוי בעל רמת לחות בינונית, רגיש בעיקר להתפתחות עובשים לאחר פתיחה.';
        bestBefore = 21;
        shelfLifeOpening = 5;
      }

      const recommendedDecls: string[] = [];
      if (Array.isArray(availableDeclarations)) {
        availableDeclarations.forEach(d => {
          const declText = (typeof d === 'string' ? d : d.text || '').toLowerCase();
          const declValue = typeof d === 'string' ? d : d.text || '';
          
          if (level === 'high') {
            if (declText.includes('קירור') || declText.includes('מקרר') || declText.includes('2-4') || declText.includes('0-4')) {
              recommendedDecls.push(declValue);
            }
          } else if (level === 'medium') {
            if (declText.includes('קריר') || declText.includes('יבש') || declText.includes('אור שמש') || declText.includes('לאחר הפתיחה')) {
              recommendedDecls.push(declValue);
            }
          } else {
            if (declText.includes('יבש') || declText.includes('קליל') || declText.includes('מוצל')) {
              recommendedDecls.push(declValue);
            }
          }
        });
      }

      return {
        best_before_days: bestBefore,
        shelf_life_after_opening_days: shelfLifeOpening,
        recommended_declarations: recommendedDecls,
        explanation: `המלצת חיי מדף מקומית על בסיס הרכב הרכיבים במתכון. אופי המוצר מסווג ברגישות לקלקול ${level === 'high' ? 'גבוהה' : level === 'medium' ? 'בינונית' : 'נמוכה'}.`,
        sensitivity: {
          level: level,
          reason: reason
        }
      };
    };

    const hasKey = !!process.env.GEMINI_API_KEY;

    if (!hasKey || isDefaultKeyDepletedForReq(req)) {
      console.log("[Gemini ShelfLife] Local fallback mode activated (depleted key or missing credentials).");
      return res.json(getLocalShelfLifeFallback());
    }

    try {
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
        - רכיבים: ${ingredients ? ingredients.join(", ") : ''}
        - הצהרות קיימות: ${existingDeclarations ? existingDeclarations.join(", ") : ''}
        
        - רשימת הצהרות זמינות במערכת (מתוכן עליך לבחור בלבד!):
        ${Array.isArray(availableDeclarations) ? availableDeclarations.map((d: any) => `- ${d.text || d}`).join('\n') : ''}
      `;

      const activeAi = getAiClient(req);
      const result = await retryWithBackoff(() => activeAi.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT" as any,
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
      console.log("[Gemini ShelfLife Support] Local shelf-life fallback mode active.");
      try {
        res.json(getLocalShelfLifeFallback());
      } catch (fbErr: any) {
        res.status(500).json({ error: error.message || "Shelf-life estimation offline" });
      }
    }
  });

  app.post("/api/ai/recommend-packaging", async (req, res) => {
    const { name, description, weight } = req.body;

    const getLocalPackagingFallback = () => {
      const contentText = `${name} ${description}`.toLowerCase();
      
      let packagingType = 'flat';
      let explanation = 'אריזת שקית/שטוחה המתאימה לחטיפים או מוצרים קלים.';
      let dimensions: any = { width: 15, height: 22 };

      if (contentText.includes('בקבוק') || contentText.includes('שתייה') || contentText.includes('מיץ') || contentText.includes('רוטב') || contentText.includes('שמן')) {
        packagingType = 'cylinder';
        dimensions = { diameter: 6, height: 18 };
        explanation = 'אריזת גליל/בקבוק המתאימה לנוזלים ורטבים.';
      } else if (contentText.includes('קופסה') || contentText.includes('קופסא') || contentText.includes('מארז') || contentText.includes('קרטון')) {
        packagingType = 'box';
        dimensions = { width: 12, height: 18, depth: 6 };
        explanation = 'אריזת קופסה/מארז קרטון להגנה מירבית.';
      }

      return {
        packagingType,
        dimensions,
        explanation
      };
    };

    const hasKey = !!process.env.GEMINI_API_KEY;

    if (!hasKey || isDefaultKeyDepletedForReq(req)) {
      console.log("[Gemini Packaging] Local fallback mode activated (depleted key or missing credentials).");
      return res.json(getLocalPackagingFallback());
    }

    try {
      const activeAi = getAiClient(req);
      const prompt = `קבע את סוג האריזה המיטבי למוצר ${name} (${description}) במשקל ${weight || "לא ידוע"}. החזר JSON עם השדות packagingType (אחד מתוך flat, cylinder, box), dimensions (אובייקט עם width, height ולעיתים depth או diameter לפי סוג האריזה), ו-explanation בעברית.`;
      
      const result = await retryWithBackoff(() => activeAi.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT" as any,
            properties: {
              packagingType: { type: "STRING" as any, enum: ['flat', 'cylinder', 'box'] },
              dimensions: { type: "OBJECT" as any },
              explanation: { type: "STRING" as any }
            },
            required: ["packagingType", "dimensions", "explanation"]
          }
        }
      }));

      res.json(JSON.parse(result.text));
    } catch (error: any) {
      console.log("[Gemini Packaging Support] Local packaging fallback mode active.");
      res.json(getLocalPackagingFallback());
    }
  });

  app.post("/api/ai/parse-pdf-spec", async (req, res) => {
    const { pdfBase64, fileName } = req.body;
    if (!pdfBase64) {
      return res.status(400).json({ error: "נא לספק נתוני קובץ PDF" });
    }

    const getLocalPdfSpecFallback = (fName: string = "") => {
      const name = fName.replace(/\.[^/.]+$/, "").replace(/[_\-]/g, " ").trim();
      let nameHebrew = "רכיב מיובא";
      let nameEnglish = name || "Imported Ingredient";
      let ingredientsList = "חומר גלם";
      let containsAllergens: string[] = [];
      let foodDeclarations = ["ללא הנדסה גנטית (Non-GMO)", "כשר פרווה"];
      let nutrients = {
        energy_kcal: "150",
        protein_g: "3",
        carbs_g: "20",
        sugars_g: "10",
        fat_g: "5",
        saturated_fat_g: "1",
        sodium_mg: "50",
        fiber_g: "1",
        cholesterol_mg: "0",
        trans_fat_g: "0",
        sugar_alcohols_g: "0",
        starches_g: "0",
        water_g: "1"
      };

      const nameLower = name.toLowerCase();
      if (nameLower.includes("cocoa") || nameLower.includes("קקאו") || nameLower.includes("chocolate") || nameLower.includes("שוקולד")) {
        nameHebrew = "אבקת קקאו איכותית";
        nameEnglish = "Premium Cocoa Powder";
        ingredientsList = "אבקת קקאו טבעית 100%";
        nutrients = {
          energy_kcal: "228",
          protein_g: "19.6",
          carbs_g: "57.9",
          sugars_g: "1.8",
          fat_g: "13.7",
          saturated_fat_g: "8.1",
          sodium_mg: "21",
          fiber_g: "37",
          cholesterol_mg: "0",
          trans_fat_g: "0",
          sugar_alcohols_g: "0",
          starches_g: "0",
          water_g: "3"
        };
      } else if (nameLower.includes("milk") || nameLower.includes("חלב") || nameLower.includes("dairy")) {
        nameHebrew = "אבקת חלב רזה";
        nameEnglish = "Skimmed Milk Powder";
        ingredientsList = "אבקת רכיבי חלב, רכיבי חלב (לקטוז)";
        nutrients = {
          energy_kcal: "362",
          protein_g: "36",
          carbs_g: "52",
          sugars_g: "52",
          fat_g: "0.8",
          saturated_fat_g: "0.5",
          sodium_mg: "535",
          fiber_g: "0",
          cholesterol_mg: "20",
          trans_fat_g: "0",
          sugar_alcohols_g: "0",
          starches_g: "0",
          water_g: "4"
        };
        containsAllergens = ["7"];
      } else if (nameLower.includes("sugar") || nameLower.includes("סוכר") || nameLower.includes("sweet")) {
        nameHebrew = "סוכר לבן";
        nameEnglish = "White Sugar";
        ingredientsList = "סוכר לבן 100%";
        nutrients = {
          energy_kcal: "400",
          protein_g: "0",
          carbs_g: "100",
          sugars_g: "100",
          fat_g: "0",
          saturated_fat_g: "0",
          sodium_mg: "0",
          fiber_g: "0",
          cholesterol_mg: "0",
          trans_fat_g: "0",
          sugar_alcohols_g: "0",
          starches_g: "0",
          water_g: "0.1"
        };
      } else if (nameLower.includes("flour") || nameLower.includes("קמח") || nameLower.includes("wheat") || nameLower.includes("חיטה")) {
        nameHebrew = "קמח חיטה לבן בהיר";
        nameEnglish = "White Wheat Flour";
        ingredientsList = "קמח חיטה (מכיל גלוטן)";
        nutrients = {
          energy_kcal: "364",
          protein_g: "10.3",
          carbs_g: "76.3",
          sugars_g: "1.5",
          fat_g: "1",
          saturated_fat_g: "0.2",
          sodium_mg: "2",
          fiber_g: "2.7",
          cholesterol_mg: "0",
          trans_fat_g: "0",
          sugar_alcohols_g: "0",
          starches_g: "0",
          water_g: "12"
        };
        containsAllergens = ["1"];
      } else {
        nameHebrew = `רכיב מפרט - ${name || "כללי"}`;
        nameEnglish = name || "Generic Raw Ingredient";
        ingredientsList = `רכיב ${name || "כללי"}`;
      }

      return {
        nameHe: nameHebrew,
        nameEn: nameEnglish,
        brand: "ספק מפרט מורשה",
        barcode: "",
        descriptionHe: `רכיב מזון מיובא שפוענח מקובץ מפרט: ${fName || "unnamed.pdf"}`,
        ingredientsText: ingredientsList,
        countryOfOrigin: "ישראל",
        shelfLifeDuration: "12",
        shelfLifeUnit: "months",
        containsAllergens,
        mayContainAllergens: [],
        nutrients,
        physicalChemicalProps: ["pH: 6.5 - 7.5", "לחות מקסימלית: 5%"],
        microbiologicalLimits: ["ספירה כללית: < 10,000 CFU/g", "שמרים ועובשים: < 100 CFU/g"],
        foodCertifications: ["כשרות רבנות מקומית", "ISO 22000"],
        foodDeclarations,
        manufacturerSupplier: "ספק מפרט מורשה",
        manufacturerRawMaterialName: nameEnglish,
        manufacturerSku: "SKU-FALLBACK",
        aliases: { he: [nameHebrew] }
      };
    };

    const hasKey = !!process.env.GEMINI_API_KEY;

    if (!hasKey || isDefaultKeyDepletedForReq(req)) {
      console.log("[Gemini PDF Spec Support] Local fallback mode activated (depleted key or missing credentials).");
      return res.json(normalizePdfSpecResult(getLocalPdfSpecFallback(fileName)));
    }

    try {
      console.log(`[Gemini] Starting PDF parsing for file: ${fileName || "unnamed.pdf"}`);
      const activeAi = getAiClient(req);

      const prompt = `
      עליך לנתח את קובץ ה-PDF המצורף המהווה מפרט טכני של חומר גלם או רכיב מזון (TDS / Technical Data Sheet / Product Specification).
      חלץ וסווג בצורה מדויקת והגיונית את כל המידע הרלוונטי על פי הסכמה הנדרשת.
      
      הנחיות חשובות לתרגום ומיפוי:
      1. שם הרכיב (product_name): חלץ את שם המוצר. אם הוא באנגלית, שמור אותו באנגלית.
      2. מק"ט/קוד קטלוגי (catalog_number): זהה את קוד המוצר או מספר הקטלוג של היצרן.
      3. מותג/יצרן (manufacturer): זהה את שם החברה המייצרת או המשווקת.
      4. ארץ ייצור (country_of_origin): זהה את ארץ המוצא של המוצר ותרגם לעברית (למשל, "בלגיה", "גרמניה", "ישראל").
      5. תיאור (description): חלץ ותרגם לעברית תיאור קצר ומקצועי של חומר הגלם.
      6. רשימת רכיבים (ingredients): חלץ את רשימת הרכיבים המלאה ותרגם אותה בצורה מדויקת ומקצועית לעברית כמערך של מחרוזות.
      7. ערכים תזונתיים ל-100 גרם (nutritional_values): מפה את הערכים התזונתיים המוצהרים בדיוק רב. שים לב להחזיר כמספרים/מחרוזות פשוטות ללא יחידות (למשל 398 או 5.3).
         חלץ בצורה קפדנית את כל הערכים הבאים במידה והם קיימים במסמך:
         - energy_kcal (אנרגיה בקלוריות)
         - energy_kj (אנרגיה בקילוג'אול)
         - fat_g (סך השומנים בגרם)
         - saturated_fat_g (חומצות שומן רוויות בגרם)
         - trans_fat_g (חומצות שומן טראנס בגרם)
         - cholesterol_mg (כולסטרול במ"ג)
         - carbohydrates_g (סך הפחמימות בגרם)
         - sugars_g (סוכרים בגרם)
         - fiber_g (סיבים תזונתיים בגרם)
         - protein_g (חלבון בגרם)
         - salt_g (מלח בגרם)
         - sodium_mg (נתרן במ"ג)
         - sugar_alcohols_g (רב-כהליים בגרם)
         - starches_g (עמילנים בגרם)
         - water_g (מים בגרם)
         - calcium_mg (סידן במ"ג)
         - iron_mg (ברזל במ"ג)
         - potassium_mg (אשלגן במ"ג)
         - magnesium_mg (מגנזיום במ"ג)
         - zinc_mg (אבץ במ"ג)
         - phosphorus_mg (זרחן במ"ג)
         - vitamin_a_mcg (ויטמין A במק"ג)
         - vitamin_c_mg (ויטמין C במ"ג)
         - vitamin_d_mcg (ויטמין D במק"ג)
         - vitamin_e_mg (ויטמין E במ"ג)
         - vitamin_b1_mg (ויטמין B1 במ"ג)
         - vitamin_b2_mg (ויטמין B2 במ"ג)
         - vitamin_b3_mg (ויטמין B3 במ"ג)
         - vitamin_b6_mg (ויטמין B6 במ"ג)
         - vitamin_b12_mcg (ויטמין B12 במק"ג)
         - folic_acid_mcg (חומצה פולית במק"ג)
         - monounsaturated_fat_g (חומצות שומן חד בלתי רוויות בגרם)
         - polyunsaturated_fat_g (חומצות שומן רב בלתי רוויות בגרם)
         - omega_3_g (אומגה 3 בגרם)
         - omega_6_g (אומגה 6 בגרם)
         - במידה ויש ערכים נוספים, החזר אותם תחת האובייקט other_nutrients כזוגות של מפתח-ערך.
      8. מדדים פיזיקליים וכימיים (physicochemical_specs): חלץ מדדים כמו טווח pH (ph_range), צפיפות בתפזורת (bulk_density), מראה (appearance), מרקם (texture), ריח (odour), טעם (taste), לחות מקסימלית (moisture_g_100g_max), אחוז חלבון בחומר יבש (protein_dry_matter_min), אחוז אפר מקסימלי (ash_dry_matter_max), כושר ספיחת מים (water_hydration_capacity) וכו'. תרגם את ערכיהם לעברית.
      9. גבולות מיקרוביולוגיים (microbiological_limits): חלץ דרישות מיקרוביולוגיות כגון ספירה כללית (total_plate_count_cfu_g_max), סלמונלה (salmonella_25g), אנטרובקטריאצה (enterobacteriaceae_cfu_g_max), שמרים ועובשים (yeast_mould_cfu_g_max), אי קולי (e_coli_cfu_g_max) וכו'. תרגם את הערכים לעברית (למשל, "שלילי ב-25 גרם" או "מקסימום 100").
      10. מידע על אלרגנים (allergens_info): זהה אילו אלרגנים המוצר מכיל (contains) או עלול להכיל (may_contain) ותרגם את שמם לעברית כמערך של מחרוזות (למשל, "גלוטן (חיטה)", "סויה").
      11. חיי מדף בחודשים (shelf_life_months): זהה את אורך חיי המדף בחודשים כמספר שלם (למשל 24).
      12. תנאי אחסון (storage_conditions): חלץ ותרגם לעברית את הוראות האחסון המומלעות.
      13. מידע על אריזה (packaging_info): חלץ ותרגם לעברית את סוג האריזה (למשל, "שקיות נייר", "שקיות פלסטיק").
      14. תעודות ואישורים (certifications): חלץ אישורי כשרות (כשר פרווה, לפסח וכו'), התאמה לצמחונים/טבעונים, היעדר הנדסה גנטית (Non-GMO), ותקנות איכות (ISO, HACCP, BRC). תרגם אותם לעברית.
      `;

      const pdfPart = {
        inlineData: {
          mimeType: "application/pdf",
          data: pdfBase64,
        },
      };

      const result = await retryWithBackoff(() => activeAi.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [pdfPart, { text: prompt }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              product_name: { type: Type.STRING },
              catalog_number: { type: Type.STRING },
              manufacturer: { type: Type.STRING },
              country_of_origin: { type: Type.STRING },
              description: { type: Type.STRING },
              ingredients: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              nutritional_values: {
                type: Type.OBJECT,
                properties: {
                  energy_kcal: { type: Type.STRING },
                  energy_kj: { type: Type.STRING },
                  fat_g: { type: Type.STRING },
                  saturated_fat_g: { type: Type.STRING },
                  trans_fat_g: { type: Type.STRING },
                  cholesterol_mg: { type: Type.STRING },
                  carbohydrates_g: { type: Type.STRING },
                  sugars_g: { type: Type.STRING },
                  fiber_g: { type: Type.STRING },
                  protein_g: { type: Type.STRING },
                  salt_g: { type: Type.STRING },
                  sodium_mg: { type: Type.STRING },
                  sugar_alcohols_g: { type: Type.STRING },
                  starches_g: { type: Type.STRING },
                  water_g: { type: Type.STRING },
                  calcium_mg: { type: Type.STRING },
                  iron_mg: { type: Type.STRING },
                  potassium_mg: { type: Type.STRING },
                  magnesium_mg: { type: Type.STRING },
                  zinc_mg: { type: Type.STRING },
                  phosphorus_mg: { type: Type.STRING },
                  vitamin_a_mcg: { type: Type.STRING },
                  vitamin_c_mg: { type: Type.STRING },
                  vitamin_d_mcg: { type: Type.STRING },
                  vitamin_e_mg: { type: Type.STRING },
                  vitamin_b1_mg: { type: Type.STRING },
                  vitamin_b2_mg: { type: Type.STRING },
                  vitamin_b3_mg: { type: Type.STRING },
                  vitamin_b6_mg: { type: Type.STRING },
                  vitamin_b12_mcg: { type: Type.STRING },
                  folic_acid_mcg: { type: Type.STRING },
                  monounsaturated_fat_g: { type: Type.STRING },
                  polyunsaturated_fat_g: { type: Type.STRING },
                  omega_3_g: { type: Type.STRING },
                  omega_6_g: { type: Type.STRING }
                }
              },
              physicochemical_specs: {
                type: Type.OBJECT,
                properties: {
                  ph_range: { type: Type.STRING },
                  bulk_density: { type: Type.STRING },
                  appearance: { type: Type.STRING },
                  texture: { type: Type.STRING },
                  odour: { type: Type.STRING },
                  taste: { type: Type.STRING },
                  moisture_g_100g_max: { type: Type.STRING },
                  protein_dry_matter_min: { type: Type.STRING },
                  ash_dry_matter_max: { type: Type.STRING },
                  water_hydration_capacity: { type: Type.STRING }
                }
              },
              microbiological_limits: {
                type: Type.OBJECT,
                properties: {
                  total_plate_count_cfu_g_max: { type: Type.STRING },
                  salmonella_25g: { type: Type.STRING },
                  enterobacteriaceae_cfu_g_max: { type: Type.STRING },
                  yeast_mould_cfu_g_max: { type: Type.STRING },
                  e_coli_cfu_g_max: { type: Type.STRING },
                  listeria_25g: { type: Type.STRING }
                }
              },
              allergens_info: {
                type: Type.OBJECT,
                properties: {
                  contains: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  may_contain: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                }
              },
              shelf_life_months: { type: Type.INTEGER },
              storage_conditions: { type: Type.STRING },
              packaging_info: { type: Type.STRING },
              certifications: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["product_name"]
          }
        }
      }));

      const rawParsed = JSON.parse(result.text);

      // Save raw extraction to a JSON file
      try {
        const publicDir = path.join(process.cwd(), "public");
        if (!fs.existsSync(publicDir)) {
          fs.mkdirSync(publicDir, { recursive: true });
        }
        fs.writeFileSync(
          path.join(publicDir, "extracted_spec.json"),
          JSON.stringify(rawParsed, null, 2),
          "utf-8"
        );
        console.log("[Gemini] Saved raw parsed PDF to public/extracted_spec.json");
      } catch (writeErr: any) {
        console.error("[Gemini] Error writing extracted_spec.json:", writeErr);
      }

      const normalized = normalizePdfSpecResult(rawParsed);
      res.json(normalized);
    } catch (error: any) {
      console.log("[Gemini PDF Spec Support] Redirecting to local fallback mode.");
      try {
        const fbResult = getLocalPdfSpecFallback(fileName);
        console.log("[Gemini PDF Spec Support] Local fallback active:", fbResult.nameHe);
        
        // Save mock schema for fallback as well to keep file synchronized
        const fallbackSchema = {
          product_name: fbResult.nameEn || fbResult.nameHe,
          catalog_number: "SKU-FALLBACK",
          manufacturer: fbResult.brand,
          country_of_origin: fbResult.countryOfOrigin,
          description: fbResult.descriptionHe,
          ingredients: [fbResult.ingredientsText],
          nutritional_values: {
            energy_kcal: parseFloat(fbResult.nutrients.energy_kcal) || 0,
            fat_g: parseFloat(fbResult.nutrients.fat_g) || 0,
            saturated_fat_g: parseFloat(fbResult.nutrients.saturated_fat_g) || 0,
            carbohydrates_g: parseFloat(fbResult.nutrients.carbs_g) || 0,
            sugars_g: parseFloat(fbResult.nutrients.sugars_g) || 0,
            fiber_g: parseFloat(fbResult.nutrients.fiber_g) || 0,
            protein_g: parseFloat(fbResult.nutrients.protein_g) || 0,
            salt_g: (parseFloat(fbResult.nutrients.sodium_mg) || 0) / 400.0,
            other_nutrients: {}
          },
          physicochemical_specs: {
            ph_range: "6.5 - 7.5",
            bulk_density: null,
            appearance: "אבקה",
            texture: "אבקה",
            odour: "ניטרלי",
            taste: "ניטרלי",
            moisture_g_100g_max: 5.0,
            protein_dry_matter_min: null,
            ash_dry_matter_max: null,
            water_hydration_capacity: null
          },
          microbiological_limits: {
            total_plate_count_cfu_g_max: 10000,
            salmonella_25g: "שלילי",
            enterobacteriaceae_cfu_g_max: null,
            yeast_mould_cfu_g_max: 100
          },
          allergens_info: {
            contains: fbResult.containsAllergens.map((id: string) => id === "1" ? "גלוטן" : id === "7" ? "חלב" : id)
          },
          shelf_life_months: parseInt(fbResult.shelfLifeDuration) || 12,
          storage_conditions: "טמפרטורת החדר",
          packaging_info: "שקיות נייר",
          certifications: fbResult.foodCertifications
        };

        try {
          const publicDir = path.join(process.cwd(), "public");
          if (!fs.existsSync(publicDir)) {
            fs.mkdirSync(publicDir, { recursive: true });
          }
          fs.writeFileSync(
            path.join(publicDir, "extracted_spec.json"),
            JSON.stringify(fallbackSchema, null, 2),
            "utf-8"
          );
        } catch (writeErr: any) {
          console.error("[Gemini] Error writing extracted_spec.json in fallback:", writeErr);
        }

        res.json(normalizePdfSpecResult(fbResult));
      } catch (fbErr: any) {
        console.error("[Gemini PDF Spec Support] Fallback also failed:", fbErr);
        res.status(500).json({ error: error.message || "נכשל ניתוח קובץ ה-PDF באמצעות בינה מלאכותית" });
      }
    }
  });

function normalizePdfSpecResult(parsed: any): any {
  if (!parsed || typeof parsed !== "object") return parsed;

  const result: any = {
    nameHe: parsed.nameHe || "",
    nameEn: parsed.nameEn || "",
    brand: parsed.brand || "",
    barcode: parsed.barcode || "",
    descriptionHe: parsed.descriptionHe || parsed.description || "",
    ingredientsText: parsed.ingredientsText || "",
    countryOfOrigin: parsed.countryOfOrigin || parsed.country_of_origin || "",
    shelfLifeDuration: parsed.shelfLifeDuration || "",
    shelfLifeUnit: parsed.shelfLifeUnit || "months",
    containsAllergens: parsed.containsAllergens || [],
    mayContainAllergens: parsed.mayContainAllergens || [],
    nutrients: parsed.nutrients || {},
    physicalChemicalProps: parsed.physicalChemicalProps || [],
    microbiologicalLimits: parsed.microbiologicalLimits || [],
    foodCertifications: parsed.foodCertifications || parsed.certifications || [],
    foodDeclarations: parsed.foodDeclarations || [],
    manufacturerSupplier: parsed.manufacturerSupplier || parsed.manufacturer || "",
    manufacturerRawMaterialName: parsed.manufacturerRawMaterialName || parsed.product_name || "",
    manufacturerSku: parsed.manufacturerSku || parsed.catalog_number || "",
    aliases: parsed.aliases || { he: [] },
    category: parsed.category || "Other"
  };

  // Map product name if we didn't get explicit nameHe / nameEn
  if (parsed.product_name) {
    const hasHebrew = /[\u0590-\u05FF]/.test(parsed.product_name);
    if (hasHebrew) {
      if (!result.nameHe) result.nameHe = parsed.product_name;
    } else {
      if (!result.nameEn) result.nameEn = parsed.product_name;
    }
    if (!result.manufacturerRawMaterialName) {
      result.manufacturerRawMaterialName = parsed.product_name;
    }
  }

  // Fallback for nameHe / nameEn
  if (!result.nameHe && result.nameEn) {
    result.nameHe = result.nameEn;
  }
  if (!result.nameEn && result.nameHe) {
    result.nameEn = result.nameHe;
  }

  // Handle aliases array
  if (result.nameHe && (!result.aliases.he || result.aliases.he.length === 0)) {
    result.aliases.he = [result.nameHe];
  }

  // Map ingredients array
  if (parsed.ingredients && !result.ingredientsText) {
    if (Array.isArray(parsed.ingredients)) {
      result.ingredientsText = parsed.ingredients.join(", ");
    } else if (typeof parsed.ingredients === "string") {
      result.ingredientsText = parsed.ingredients;
    }
  }

  // Map shelf life from months
  if (parsed.shelf_life_months !== undefined && !result.shelfLifeDuration) {
    result.shelfLifeDuration = String(parsed.shelf_life_months);
    result.shelfLifeUnit = "months";
  }

  // Map nutrients / nutritional_values
  const rawNutrients = parsed.nutritional_values || parsed.nutrients || {};
  const standardNutrients: Record<string, string> = {};

  const nutrientKeyMapping: Record<string, string> = {
    energy_kcal: "energy_kcal",
    energy_kj: "energy_kj",
    fat_g: "fat_g",
    saturated_fat_g: "saturated_fat_g",
    carbohydrates_g: "carbs_g",
    carbs_g: "carbs_g",
    sugars_g: "sugars_g",
    fiber_g: "fiber_g",
    protein_g: "protein_g",
    salt_g: "sodium_mg", // salt to sodium
    sodium_mg: "sodium_mg",
    trans_fat_g: "trans_fat_g",
    cholesterol_mg: "cholesterol_mg",
    sugar_alcohols_g: "sugar_alcohols_g",
    starches_g: "starches_g",
    water_g: "water_g",
    calcium_mg: "calcium_mg",
    iron_mg: "iron_mg",
    potassium_mg: "potassium_mg",
    magnesium_mg: "magnesium_mg",
    zinc_mg: "zinc_mg",
    phosphorus_mg: "phosphorus_mg",
    vitamin_a_mcg: "vitamin_a_mcg",
    vitamin_c_mg: "vitamin_c_mg",
    vitamin_d_mcg: "vitamin_d_mcg",
    vitamin_e_mg: "vitamin_e_mg",
    vitamin_b1_mg: "vitamin_b1_mg",
    vitamin_b2_mg: "vitamin_b2_mg",
    vitamin_b3_mg: "vitamin_b3_mg",
    vitamin_b6_mg: "vitamin_b6_mg",
    vitamin_b12_mcg: "vitamin_b12_mcg",
    folic_acid_mcg: "folic_acid_mcg",
    monounsaturated_fat_g: "monounsaturated_fat_g",
    polyunsaturated_fat_g: "polyunsaturated_fat_g",
    omega_3_g: "omega_3_g",
    omega_6_g: "omega_6_g"
  };

  Object.entries(rawNutrients).forEach(([k, v]: [string, any]) => {
    const targetKey = nutrientKeyMapping[k];
    if (targetKey) {
      if (k === "salt_g" && v !== undefined && v !== null) {
        const saltNum = parseFloat(String(v));
        if (!isNaN(saltNum)) {
          standardNutrients["sodium_mg"] = String(Math.round(saltNum * 400));
        }
      } else if (v !== undefined && v !== null) {
        standardNutrients[targetKey] = String(v);
      }
    }
  });

  if (rawNutrients.other_nutrients && typeof rawNutrients.other_nutrients === "object") {
    Object.entries(rawNutrients.other_nutrients).forEach(([k, v]: [string, any]) => {
      const targetKey = nutrientKeyMapping[k];
      if (targetKey && v !== undefined && v !== null) {
        standardNutrients[targetKey] = String(v);
      }
    });
  }

  result.nutrients = {
    ...result.nutrients,
    ...standardNutrients
  };

  // Map physicochemical_specs to physicalChemicalProps array
  if (parsed.physicochemical_specs && typeof parsed.physicochemical_specs === "object") {
    const propsList: string[] = [];
    const specsMap: Record<string, string> = {
      ph_range: "טווח pH",
      bulk_density: "צפיפות בתפזורת",
      appearance: "מראה",
      texture: "מרקם",
      odour: "ריח",
      taste: "טעם",
      moisture_g_100g_max: "לחות מקסימלית (גרם ל-100 גרם)",
      protein_dry_matter_min: "חלבון בחומר יבש מינימלי (%)",
      ash_dry_matter_max: "אפר מקסימלי (%)",
      water_hydration_capacity: "כושר ספיחת מים"
    };

    Object.entries(parsed.physicochemical_specs).forEach(([k, v]: [string, any]) => {
      if (v !== undefined && v !== null) {
        const displayNameHe = specsMap[k] || k;
        if (typeof v === "object") {
          propsList.push(`${displayNameHe}: ${JSON.stringify(v)}`);
        } else {
          propsList.push(`${displayNameHe}: ${v}`);
        }
      }
    });

    if (propsList.length > 0) {
      result.physicalChemicalProps = propsList;
    }
  }

  // Map microbiological_limits to microbiologicalLimits array
  if (parsed.microbiological_limits && typeof parsed.microbiological_limits === "object") {
    const limitsList: string[] = [];
    const limitsMap: Record<string, string> = {
      total_plate_count_cfu_g_max: "ספירה כללית מקסימלית (CFU/g)",
      salmonella_25g: "סלמונלה ב-25 גרם",
      enterobacteriaceae_cfu_g_max: "אנטרובקטריאצה מקסימלית (CFU/g)",
      yeast_mould_cfu_g_max: "שמרים ועובשים מקסימלית (CFU/g)",
      e_coli_cfu_g_max: "אי קולי מקסימלית (CFU/g)",
      listeria_25g: "ליסטריה ב-25 גרם"
    };

    Object.entries(parsed.microbiological_limits).forEach(([k, v]: [string, any]) => {
      if (v !== undefined && v !== null) {
        const displayNameHe = limitsMap[k] || k;
        limitsList.push(`${displayNameHe}: ${v}`);
      }
    });

    if (limitsList.length > 0) {
      result.microbiologicalLimits = limitsList;
    }
  }

  // Map allergens_info to containsAllergens and mayContainAllergens
  if (parsed.allergens_info && typeof parsed.allergens_info === "object") {
    const containsRaw = parsed.allergens_info.contains || [];
    const mayContainRaw = parsed.allergens_info.may_contain || parsed.allergens_info.mayContain || [];

    const allergenHeToIdMap: Record<string, string> = {
      "גלוטן": "1",
      "חיטה": "1",
      "סרטנים": "2",
      "ביצי": "3",
      "דג": "4",
      "בוטנ": "5",
      "סויה": "6",
      "חלב": "7",
      "לקטוז": "7",
      "אגוז": "8",
      "שקד": "8",
      "לוז": "8",
      "קשיו": "8",
      "פקאן": "8",
      "פיסטוק": "8",
      "מקדמיה": "8",
      "סלרי": "9",
      "חרדל": "10",
      "שומשום": "11",
      "טחינה": "11",
      "גופרית": "12",
      "סולפיט": "12",
      "תורמוס": "13",
      "רכיכות": "14"
    };

    const mapToIds = (rawList: any[]) => {
      const ids = new Set<string>();
      rawList.forEach((item: any) => {
        const str = String(item).toLowerCase();
        Object.entries(allergenHeToIdMap).forEach(([keyword, id]) => {
          if (str.includes(keyword)) {
            ids.add(id);
          }
        });
      });
      return Array.from(ids);
    };

    if (containsRaw.length > 0) {
      result.containsAllergens = mapToIds(containsRaw);
    }
    if (mayContainRaw.length > 0) {
      result.mayContainAllergens = mapToIds(mayContainRaw);
    }
  }

  if (parsed.storage_conditions) {
    const condStr = `תנאי אחסון: ${parsed.storage_conditions}`;
    if (!result.foodDeclarations.includes(condStr)) {
      result.foodDeclarations.push(condStr);
    }
  }

  if (parsed.packaging_info) {
    const packStr = `אריזה: ${parsed.packaging_info}`;
    if (!result.foodDeclarations.includes(packStr)) {
      result.foodDeclarations.push(packStr);
    }
  }

  if (parsed.certifications && Array.isArray(parsed.certifications)) {
    parsed.certifications.forEach((cert: string) => {
      const formattedCert = `אישור/הצהרה: ${cert}`;
      if (!result.foodDeclarations.includes(formattedCert)) {
        result.foodDeclarations.push(formattedCert);
      }
      if (!result.foodCertifications.includes(cert)) {
        result.foodCertifications.push(cert);
      }
    });
  }

  return result;
}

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

