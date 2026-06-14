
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
  async recommendPackaging(name: string, description: string, weight: number): Promise<PackagingRecommendation | null> {
    try {
      const customKey = localStorage.getItem('custom_gemini_api_key') || '';
      const response = await fetch('/api/ai/recommend-packaging', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(customKey ? { 'x-gemini-api-key': customKey } : {})
        },
        body: JSON.stringify({ name, description, weight })
      });
      
      if (!response.ok) {
        let errorMessage = 'Failed to get packaging recommendation';
        const responseText = await response.text();
        try {
          const error = JSON.parse(responseText);
          errorMessage = error.error || errorMessage;
        } catch (e) {
          if (responseText.includes('<!DOCTYPE html>')) {
            errorMessage = 'שרת ה-AI אינו זמין כרגע (שגיאת שרת).';
          } else {
            errorMessage = responseText || errorMessage;
          }
        }
        throw new Error(errorMessage);
      }
      
      return await response.json();
    } catch (error: any) {
      console.error("Failed to generate packaging recommendation:", error);
      throw error;
    }
  }

  async recommendShelfLife(name: string, description: string, ingredients: string[], existingDeclarations: string[], availableDeclarations?: any[]): Promise<ShelfLifeRecommendation | null> {
    try {
      const customKey = localStorage.getItem('custom_gemini_api_key') || '';
      const response = await fetch('/api/ai/recommend-shelf-life', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(customKey ? { 'x-gemini-api-key': customKey } : {})
        },
        body: JSON.stringify({ name, description, ingredients, existingDeclarations, availableDeclarations })
      });
      
      if (!response.ok) {
        let errorMessage = 'Failed to get shelf life recommendation';
        const responseText = await response.text();
        try {
          const error = JSON.parse(responseText);
          errorMessage = error.error || errorMessage;
        } catch (e) {
          if (responseText.includes('<!DOCTYPE html>')) {
            errorMessage = 'שרת ה-AI אינו זמין כרגע (שגיאת שרת).';
          } else {
            errorMessage = responseText || errorMessage;
          }
        }
        throw new Error(errorMessage);
      }
      
      return await response.json();
    } catch (error: any) {
      console.error("Failed to generate shelf life recommendation:", error);
      throw error;
    }
  }
}
