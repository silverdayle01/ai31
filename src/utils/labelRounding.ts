import { NUTRITION_LABELING_REQUIREMENTS } from "../constants/labelingRequirements";

export const getLabelValue = (rawVal: number, nutrientId: string) => {
  const req = NUTRITION_LABELING_REQUIREMENTS.find(lr => lr.code === nutrientId);
  if (!req) {
    if (rawVal === 0) return 0;
    if (rawVal > 10) return Math.round(rawVal);
    if (rawVal >= 0.5) return parseFloat(rawVal.toFixed(1));
    return parseFloat(rawVal.toFixed(4));
  }

  const roundingRule = req.rounding_rule;
  const itemHe = req.item_he;

  let roundedVal = rawVal;
  
  if (rawVal === 0) {
    roundedVal = 0;
  } else if (roundingRule === 'lte_0_1g_special_display' && rawVal <= 0.1) {
    roundedVal = 0.1;
  } else if (roundingRule === 'lte_0_5g_special_display' && rawVal <= 0.5) {
    roundedVal = 0.5;
  } else if (roundingRule === 'do_not_display_if_below_0_5g' && rawVal < 0.5) {
    roundedVal = 0;
  } else if (['חלבונים', 'סך הפחמימות', 'סך השומנים', 'סוכרים'].includes(itemHe) && rawVal < 0.5) {
    roundedVal = 0;
  } else if (itemHe === 'נתרן' && rawVal < 5) {
    roundedVal = 0;
  } else if (itemHe === 'כולסטרול' && rawVal <= 2.5) {
    roundedVal = 0;
  } else if (nutrientId === 'energy_kcal') {
    roundedVal = Math.round(rawVal);
  } else if (rawVal > 10) {
    roundedVal = Math.round(rawVal);
  } else if (rawVal >= 0.5) {
    roundedVal = parseFloat(rawVal.toFixed(1));
  } else {
    roundedVal = 0;
  }
  
  return roundedVal;
};
