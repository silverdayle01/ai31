
export const getUnitHebrew = (unit: string | undefined): string => {
  if (!unit) return "";
  const u = unit.toLowerCase();
  if (u === 'kg' || u === 'ק"ג' || u === 'kilogram') return 'ק"ג';
  if (u === 'mg' || u === 'מ"ג' || u === 'milligram') return 'מ"ג';
  if (u === 'g' || u === 'גרם' || u === 'gram') return 'גרם';
  if (u === 'kcal' || u === 'קלוריות' || u === 'calorie') return 'קלוריות';
  return unit;
};

export const getIngredientNameHebrew = (nameHe: string | undefined, nameEn: string | undefined): string => {
    return nameHe || nameEn || "רכיב ללא שם";
};
