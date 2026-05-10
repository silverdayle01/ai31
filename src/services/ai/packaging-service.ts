
import { GoogleGenAI, Type } from "@google/genai";

export interface PackagingRecommendation {
  packaging_type: 'box' | 'cylinder' | 'flat';
  dimensions: {
    length?: number;
    height?: number;
    depth?: number;
    diameter?: number;
    width?: number;
  };
  explanation: string;
}

export interface ShelfLifeRecommendation {
  best_before_days: number;
  shelf_life_after_opening_days: number;
  recommended_declarations: string[];
  explanation: string;
  sensitivity: {
    level: 'high' | 'medium' | 'low';
    reason: string;
  };
}

export class PackagingAiService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }

  async recommendPackaging(name: string, description: string, weight: number): Promise<PackagingRecommendation | null> {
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

    try {
      const response = await this.ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              packaging_type: { type: Type.STRING, enum: ['box', 'cylinder', 'flat'] },
              dimensions: {
                type: Type.OBJECT,
                properties: {
                  length: { type: Type.NUMBER },
                  height: { type: Type.NUMBER },
                  depth: { type: Type.NUMBER },
                  diameter: { type: Type.NUMBER },
                  width: { type: Type.NUMBER }
                }
              },
              explanation: { type: Type.STRING }
            },
            required: ["packaging_type", "dimensions", "explanation"]
          }
        }
      });

      return JSON.parse(response.text) as PackagingRecommendation;
    } catch (error) {
      console.error("Failed to generate packaging recommendation:", error);
      return null;
    }
  }

  async recommendShelfLife(name: string, description: string, ingredients: string[], existingDeclarations: string[]): Promise<ShelfLifeRecommendation | null> {
    const prompt = `
      System Role:
      אתה מומחה לבטיחות מזון וטכנולוגיית מזון. עליך להמליץ על חיי מדף (ימים) ועל הצהרות מתאימות למוצר מזון.
      
      Logic:
      1. נתח את שם המוצר, התיאור והרכיבים כדי להבין את רמת הרגישות המיקרוביאלית (חלב, בשר, דגים -> רגישות גבוהה; רטבים, שימורים -> בינונית; יבשים -> נמוכה).
      2. המלץ על מספר ימים ל"מומלץ לשימוש עד" (חיי מדף כלליים).
      3. המלץ על מספר ימים ל"שימוש לאחר פתיחה".
      4. המלץ על הצהרות בטיחותיות או תנאי אחסון שמתאימות למוצר וקשורות ישירות לחיי המדף (למשל: "יש לשמור בקירור", "לשמור במקום מוצל", "יש לצרוך תוך 3 ימים מהפתיחה"). אל תמליץ על הצהרות אלרגנים או הצהרות שיווקיות שאינן קשורות לתנאי שימור וחיי מדף.
      5. הסבר את ההיגיון שלך בעברית, כולל התייחסות לרגישות המוצר.
      
      Input:
      - שם המוצר: ${name}
      - תיאור: ${description}
      - רכיבים: ${ingredients.join(", ")}
      - הצהרות קיימות: ${existingDeclarations.join(", ")}
    `;

    try {
      const response = await this.ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              best_before_days: { type: Type.NUMBER },
              shelf_life_after_opening_days: { type: Type.NUMBER },
              recommended_declarations: { 
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              explanation: { type: Type.STRING },
              sensitivity: {
                type: Type.OBJECT,
                properties: {
                  level: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  reason: { type: Type.STRING }
                },
                required: ["level", "reason"]
              }
            },
            required: ["best_before_days", "shelf_life_after_opening_days", "recommended_declarations", "explanation", "sensitivity"]
          }
        }
      });

      return JSON.parse(response.text) as ShelfLifeRecommendation;
    } catch (error) {
      console.error("Failed to generate shelf life recommendation:", error);
      return null;
    }
  }
}
