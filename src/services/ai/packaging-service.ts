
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
      const response = await fetch('/api/ai/recommend-packaging', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, weight })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to get packaging recommendation');
      }
      
      return await response.json();
    } catch (error: any) {
      console.error("Failed to generate packaging recommendation:", error);
      throw error;
    }
  }

  async recommendShelfLife(name: string, description: string, ingredients: string[], existingDeclarations: string[]): Promise<ShelfLifeRecommendation | null> {
    try {
      const response = await fetch('/api/ai/recommend-shelf-life', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, ingredients, existingDeclarations })
      });
      
      if (!response.ok) {
        let errorMessage = 'Failed to get shelf life recommendation';
        try {
          const error = await response.json();
          errorMessage = error.error || errorMessage;
        } catch (e) {
          // If not JSON, get text
          const text = await response.text();
          if (text.includes('<!DOCTYPE html>')) {
            errorMessage = 'שרת ה-AI אינו זמין כרגע (שגיאת שרת).';
          } else {
            errorMessage = text || errorMessage;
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
