export const CATEGORIES = [
  { id: 'Vegetables', he: 'ירקות', en: 'Vegetables' },
  { id: 'Fruits', he: 'פירות', en: 'Fruits' },
  { id: 'Meat', he: 'בשר', en: 'Meat' },
  { id: 'Fish', he: 'דגים', en: 'Fish' },
  { id: 'Dairy', he: 'מוצרי חלב', en: 'Dairy' },
  { id: 'Grains', he: 'דגנים', en: 'Grains' },
  { id: 'Spices', he: 'תבלינים', en: 'Spices' },
  { id: 'Oils', he: 'שמנים', en: 'Oils' },
  { id: 'Legumes', he: 'קטניות', en: 'Legumes' },
  { id: 'Nuts', he: 'אגוזים וזרעים', en: 'Nuts' },
  { id: 'Sweets', he: 'ממתקים', en: 'Sweets' },
  { id: 'Beverages', he: 'משקאות', en: 'Beverages' },
  { id: 'Snacks', he: 'חטיפים', en: 'Snacks' },
  { id: 'Composite', he: 'רכיבים מורכבים', en: 'Composite Ingredients' },
  { id: 'Other', he: 'אחר', en: 'Other' }
];

export const USDA_CATEGORY_MAP: Record<string, string> = {
  'Vegetables and Vegetable Products': 'Vegetables',
  'Fruits and Fruit Juices': 'Fruits',
  'Beef Products': 'Meat',
  'Pork Products': 'Meat',
  'Lamb, Veal, and Game Products': 'Meat',
  'Poultry Products': 'Meat',
  'Sausages and Deli Meats': 'Meat',
  'Sausages and deli meats': 'Meat',
  'Sausages and Deli Meat': 'Meat',
  'Cold Cuts': 'Meat',
  'Processed Meat': 'Meat',
  'Dairy and Egg Products': 'Dairy',
  'Cereal Grains and Pasta': 'Grains',
  'Breakfast Cereals': 'Grains',
  'Baked Products': 'Grains',
  'Spices and Herbs': 'Spices',
  'Fats and Oils': 'Oils',
  'Legumes and Legume Products': 'Legumes',
  'Nut and Seed Products': 'Nuts',
  'Sweets': 'Sweets',
  'Beverages': 'Beverages',
  'Snacks': 'Snacks',
  'Soups, Sauces, and Gravies': 'Other',
  'Finfish and Shellfish Products': 'Fish',
  'Meals, Entrees, and Side Dishes': 'Other',
  'Fast Foods': 'Other',
  'Baby Foods': 'Other',
  'Restaurant Foods': 'Other',
};

export const getCategoryHebrew = (enCategory: string | null | undefined): string => {
  if (!enCategory) return 'אחר';
  
  if (enCategory.includes(',')) {
    return enCategory
      .split(',')
      .map(part => {
        const trimmed = part.trim();
        const normalizedId = normalizeCategory(trimmed);
        const standard = CATEGORIES.find(c => c.id === normalizedId);
        return standard ? standard.he : trimmed;
      })
      .join(', ');
  }
  
  const normalizedId = normalizeCategory(enCategory);
  const standard = CATEGORIES.find(c => c.id === normalizedId);
  
  if (standard) return standard.he;
  
  return enCategory; // Fallback to original if no mapping found
};

export const normalizeCategory = (enCategory: string | null | undefined): string => {
  if (!enCategory) return 'Other';
  
  const normalizedInput = enCategory.trim();
  
  // Check if it's already a standard ID
  const standard = CATEGORIES.find(c => 
    c.id.toLowerCase() === normalizedInput.toLowerCase() || 
    c.en.toLowerCase() === normalizedInput.toLowerCase() || 
    c.he === normalizedInput
  );
  if (standard) return standard.id;

  // Check USDA map
  const mappedKey = Object.keys(USDA_CATEGORY_MAP).find(
    key => key.toLowerCase() === normalizedInput.toLowerCase()
  );
  
  if (mappedKey) return USDA_CATEGORY_MAP[mappedKey];

  // Keyword-based fallbacks
  const lowerInput = normalizedInput.toLowerCase();
  if (lowerInput.includes('sausage') || lowerInput.includes('meat') || lowerInput.includes('beef') || lowerInput.includes('pork') || lowerInput.includes('poultry')) {
    return 'Meat';
  }
  if (lowerInput.includes('fish') || lowerInput.includes('seafood')) {
    return 'Fish';
  }
  if (lowerInput.includes('vegetable')) {
    return 'Vegetables';
  }
  if (lowerInput.includes('fruit')) {
    return 'Fruits';
  }
  if (lowerInput.includes('dairy') || lowerInput.includes('cheese') || lowerInput.includes('milk')) {
    return 'Dairy';
  }

  return enCategory; // Keep original if no mapping found
};
