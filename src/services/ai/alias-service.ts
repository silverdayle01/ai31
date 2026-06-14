
export class AliasAiService {
  constructor() {}

  async generateHebrewAliases(description: string): Promise<{ professional_name: string, aliases: string[] }> {
    const results = await this.generateHebrewAliasesBatch([description]);
    return results[0] || { professional_name: "", aliases: [] };
  }

  async generateHebrewAliasesBatch(descriptions: string[]): Promise<{ professional_name: string, professional_description: string, aliases: string[] }[]> {
    if (descriptions.length === 0) return [];

    let retryCount = 0;
    const maxRetries = 5;
    const baseDelay = 2000;

    while (retryCount < maxRetries) {
      try {
        const inputList = descriptions.map((d, i) => `${i + 1}. description: "${d}"`).join('\n');
        const prompt = `
System Role:
אתה פועל כטכנולוג מזון בכיר ומומחה רגולציה (Regulatory Specialist) בישראל. עליך לעבד רשימת רכיבים ממאגר USDA Foundation Foods ולהעשיר אותם בשמות ותיאורים מקצועיים בעברית, בהתאם לתקן ישראלי 1145 (סימון מזון ארוז מראש).

The Logic:
לכל description באנגלית, עליך לייצר:
1. שם רכיב מקצועי ראשי (professional_name): השם המדויק והמלא ביותר כפי שחובה לסמנו ברשימת רכיבים בישראל.
   - חובה לכלול את כל המאפיינים: סוג, תהליך (פיסטור, המסה, ייבוש), סגנון (אמריקאי, שוויצרי) ותתוספות (מועשר בוויטמינים).
   - דוגמה: "גבינה מותכת בסגנון אמריקאי מועשרת בוויטמין D" (ולא רק "גבינה").
2. תיאור מקצועי בעברית (professional_description): תיאור מפורט של המוצר, כולל מצב פיזי, שיטת עיבוד ומאפיינים בולטים.
   - דוגמה: "גבינה חצי קשה מותכת, מיוצרת מחלב בקר מפוסטר, בתוספת מלחים מתחלבים וויטמינים."
3. רשימת כינויים (aliases): לפחות 2-5 שמות נרדפים מקצועיים ויומיומיים.
   - דרישה קריטית: כל כינוי חייב "לכסות" את כל התיאור המקורי. כלומר, אם התיאור הוא "Cheese, hard, no salt", הכינוי חייב להיות "גבינה קשה ללא מלח" (ולא רק "גבינה").
   - דיוק פיזיקלי: מצב עיבוד (מיובש, מבושל, נא, קפוא, מותך, מפוסטר).
   - שמות נפוצים: איך הצרכן הישראלי קורא לזה (למשל: "גבינה צהובה מותכת", "פרוסות גבינה אמריקאית").
   - טרמינולוגיה תעשייתית: שמות כפי שיופיעו במפרט טכני (TDS).
   - מניעת שמות כלליים: אסור להחזיר שם כללי כמו "גבינה" או "לחם" אם התיאור ספציפי יותר. כל כינוי חייב לשמר את כל המאפיינים המהותיים מהתיאור המקורי.
   - שילובי תיאור: וודא שהכינויים מכסים את כל הקומבינציות של תיאור הרכיב (למשל: "גבינה מותכת אמריקאית", "גבינה אמריקאית מועשרת").

דגש קריטי: במקרים של "Canned, Drained and Rinsed", השם חייב לכלול "מסונן" או "שטוף".
דוגמה נוספת: אם התיאור הוא "Apples, raw, with skin", הכינוי יהיה "תפוח עץ טרי עם קליפה".

Input Format:
${inputList}

Required Output (JSON format):
החזר אך ורק מערך JSON של אובייקטים בפורמט הבא (באותו סדר של הקלט):
[
  {
    "professional_name": "שם מקצועי מלא ומדויק",
    "professional_description": "תיאור מקצועי מפורט",
    "aliases": ["כינוי ספציפי 1", "כינוי ספציפי 2", "כינוי ספציפי 3", "כינוי ספציפי 4"]
  },
  ...
]
`;

        const customKey = localStorage.getItem('custom_gemini_api_key') || '';
        const response = await fetch('/api/ai/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(customKey ? { 'x-gemini-api-key': customKey } : {})
          },
          body: JSON.stringify({
            prompt: prompt,
            model: "gemini-3.5-flash",
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    professional_name: { type: 'STRING' },
                    professional_description: { type: 'STRING' },
                    aliases: {
                      type: 'ARRAY',
                      items: { type: 'STRING' }
                    }
                  },
                  required: ["professional_name", "professional_description", "aliases"]
                }
              }
            }
          })
        });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        const results = JSON.parse(data.text);
        if (!Array.isArray(results)) {
          throw new Error("AI response is not an array");
        }

        return results.map(result => ({
          professional_name: result.professional_name || "",
          professional_description: result.professional_description || "",
          aliases: result.aliases || []
        }));
      } catch (error: any) {
        const isRateLimit = error?.message?.includes('429') || error?.status === 429 || JSON.stringify(error).includes('429');
        
        if (isRateLimit && retryCount < maxRetries - 1) {
          retryCount++;
          const delay = Math.pow(2, retryCount) * baseDelay + Math.random() * 1000;
          console.warn(`Rate limit hit for AI aliases batch. Retrying in ${Math.round(delay)}ms... (Attempt ${retryCount}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }

        console.error("Failed to generate AI aliases batch:", error);
        // Return empty results for each input to avoid failing the whole batch
        return descriptions.map(() => ({ professional_name: "", professional_description: "", aliases: [] }));
      }
    }
    return descriptions.map(() => ({ professional_name: "", professional_description: "", aliases: [] }));
  }
}
