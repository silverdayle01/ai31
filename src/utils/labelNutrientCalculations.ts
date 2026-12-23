import { format1169Nutrient } from './nutritionStandardUtils';

export interface CalculationStep {
  stepNumber: number;
  title: string;
  formula?: string;
  numericApplication?: string;
  explanation: string;
  badge?: string;
}

export interface NutrientCalculationDetails {
  nutrientKey: string;
  nameHe: string;
  nameEn: string;
  unit: string;
  
  // Source info extracted from label
  sourceLabelData: {
    sourceStandard: string;
    rawSourceValue: string;
    isServingBased: boolean;
    servingSizeAmount?: number;
    servingSizeUnit?: string;
    notes?: string;
  };

  // Step-by-step conversion & transformation
  steps: CalculationStep[];

  // 1169 Rounding rule applied
  roundingRule: {
    ruleTitle: string;
    officialTier: string;
    rawCalculatedValue: number;
    finalFormattedValue: string;
    explanation: string;
  };

  // Red warning label check (Israeli MoH)
  redLabelAnalysis?: {
    applies: boolean;
    thresholdText: string;
    actualText: string;
    status: 'exceeded' | 'safe' | 'not_applicable';
    message: string;
    badgeName?: string;
  };

  // Standards comparison (1145 vs 1169)
  standardsComparison: {
    differenceSummary: string;
    standard1145Rule: string;
    standard1169Rule: string;
  };
}

/**
 * Builds rich, step-by-step calculation breakdown for any nutrient in the inspected label,
 * explaining how the displayed value was computed from the source image data,
 * normalized to 100g, converted, and rounded according to Standard 1169 / 1145.
 */
export function getNutrientCalculationDetails(
  nutrientKey: string,
  inspectionResult: any,
  sourceLabelTitle?: string,
  importerMode?: boolean
): NutrientCalculationDetails {
  const isUsSource =
    Boolean(importerMode && inspectionResult?.servingSize?.amount && (sourceLabelTitle?.includes('ארה"ב') || sourceLabelTitle?.includes('FDA')));
  
  const servingAmount = inspectionResult?.servingSize?.amount || 0;
  const servingUnit = inspectionResult?.servingSize?.unit || 'גרם';
  const nut1169 = inspectionResult?.nutrition1169 || {};

  // Standard label source origin
  const sourceStandard = isUsSource
    ? 'FDA אמריקאי (תווית מקור באנגלית)'
    : 'תווית מקור בעברית (לפני המרה לת"י 1169)';

  switch (nutrientKey) {
    case 'energy_kcal': {
      const kcalVal = Number(nut1169.energy_kcal) || 0;
      const kjVal = Number(nut1169.energy_kj) || Math.round(kcalVal * 4.184);
      const rawServingKcal = isUsSource && servingAmount > 0
        ? Math.round((kcalVal * servingAmount) / 100)
        : kcalVal;

      return {
        nutrientKey,
        nameHe: 'אנרגיה (קלוריות / קק"ל)',
        nameEn: 'Energy (kcal / kJ)',
        unit: 'קק"ל',
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? `${rawServingKcal} קלוריות (Calories) למנת ${servingAmount} ${servingUnit}`
            : `${kcalVal} קלוריות (ב-100 גרם מזון)`,
          isServingBased: isUsSource,
          servingSizeAmount: servingAmount,
          servingSizeUnit: servingUnit,
          notes: isUsSource
            ? 'בתווית האמריקאית (Nutrition Facts) מופיע ערך קלוריות למנת הגשה בלבד.'
            : 'בתווית המקור סומן ערך קלוריות ל-100 גרם.'
        },
        steps: [
          ...(isUsSource && servingAmount > 0
            ? [
                {
                  stepNumber: 1,
                  title: 'נרמול מנת הגשה לבסיס חובה של 100 גרם',
                  formula: 'אנרגיה ל-100 גרם = (קלוריות למנה ÷ משקל מנה) × 100',
                  numericApplication: `(${rawServingKcal} ÷ ${servingAmount}) × 100 = ${((rawServingKcal / servingAmount) * 100).toFixed(1)} קק"ל`,
                  explanation: 'בישראל ובתקן 1169 חובה להציג את הערך האנרגטי עבור 100 גרם מזון, ולכן חושב יחס המנה ביחס ל-100 גרם.'
                }
              ]
            : [
                {
                  stepNumber: 1,
                  title: 'זיהוי הנתון בתווית המקור ל-100 גרם',
                  numericApplication: `${kcalVal} קלוריות ב-100 גרם מזון`,
                  explanation: 'התווית המקורית כבר כללה סימון תזונתי בבסיס 100 גרם, ולכן לא נדרש נרמול כמותי.'
                }
              ]),
          {
            stepNumber: 2,
            title: 'חישוב אנרגיה בקילוג\'אול (kJ)',
            formula: 'ערך ב-kJ = קק"ל × 4.184',
            numericApplication: `${kcalVal} × 4.184 = ${kjVal} kJ`,
            explanation: 'תקן 1169 דורש רישום הערך האנרגטי הן בקילוג\'אול (kJ) והן בקילו-קלוריות (kcal).'
          },
          {
            stepNumber: 3,
            title: 'יישום כלל העיגול לפי ת"י 1169',
            formula: 'Math.round(ערך)',
            numericApplication: `${kcalVal} קק"ל (ללא ספרות עשרוניות)`,
            explanation: 'לפי ת"י 1169, הערך האנרגטי מעוגל תמיד למספר השלם הקרוב ביותר.'
          }
        ],
        roundingRule: {
          ruleTitle: 'עיגול אנרגיה בתקן 1169',
          officialTier: 'ללא שברים עשרוניים (מעוגל לקק"ל השלם הקרוב ביותר)',
          rawCalculatedValue: kcalVal,
          finalFormattedValue: `${format1169Nutrient('energy_kcal', kcalVal)} קק"ל`,
          explanation: 'ערכי אנרגיה בקק"ל וב-kJ מעוגלים תמיד למספר שלם ללא נקודה עשרונית.'
        },
        standardsComparison: {
          differenceSummary: 'בתווית המקור היה נהוג לציין רק "אנרגיה (קלוריות)". בת"י 1169 חובה לציין kJ ו-kcal.',
          standard1145Rule: 'אנרגיה (קלוריות) - ציון קלוריות בלבד ל-100 גרם.',
          standard1169Rule: 'אנרגיה (קילוג\'אול / קילו-קלוריות) - ציון שניהם, כאשר קק"ל מוצג למשתמש בעברית.'
        }
      };
    }

    case 'fat_g': {
      const fatVal = Number(nut1169.fat_g) || 0;
      const rawServingFat = isUsSource && servingAmount > 0
        ? Number(((fatVal * servingAmount) / 100).toFixed(1))
        : fatVal;

      return {
        nutrientKey,
        nameHe: 'סך השומנים (גרם)',
        nameEn: 'Total Fat (g)',
        unit: "גר'",
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? `${rawServingFat} גרם שומן למנת ${servingAmount} ${servingUnit}`
            : `${fatVal} גרם שומן (ב-100 גרם מזון)`,
          isServingBased: isUsSource,
          servingSizeAmount: servingAmount,
          servingSizeUnit: servingUnit,
          notes: 'שומן כללי המופיע בראש מקבץ השומנים בתווית.'
        },
        steps: [
          ...(isUsSource && servingAmount > 0
            ? [
                {
                  stepNumber: 1,
                  title: 'נרמול מנת הגשה ל-100 גרם',
                  formula: 'שומן ל-100 גרם = (שומן למנה ÷ משקל מנה) × 100',
                  numericApplication: `(${rawServingFat} ÷ ${servingAmount}) × 100 = ${fatVal.toFixed(1)} גרם`,
                  explanation: 'חישוב כמות השומן היחסית ל-100 גרם מתוך מנת ההגשה.'
                }
              ]
            : [
                {
                  stepNumber: 1,
                  title: 'זיהוי ערך מקורי ל-100 גרם',
                  numericApplication: `${fatVal} גרם שומן ב-100 גרם`,
                  explanation: 'הנתון נלקח ישירות משורת "סך השומנים" בתווית המקור.'
                }
              ]),
          {
            stepNumber: 2,
            title: 'בדיקת מדרגת עיגול לפי תקן 1169',
            numericApplication: fatVal >= 10
              ? `הערך (${fatVal}ג) הוא מעל 10 גרם -> מעוגל למספר שלם (${Math.round(fatVal)} גרם)`
              : fatVal >= 0.5
              ? `הערך (${fatVal}ג) בין 0.5 ל-10 גרם -> מנוקד בדיוק של 0.1 גרם (${fatVal.toFixed(1)} גרם)`
              : `הערך פחות מ-0.5 גרם -> מסומן כ-0 גרם`,
            explanation: 'הנחיות ת"י 1169 קובעות כי ערכי שומן מעל 10 גרם מעוגלים למספר שלם ללא שבר.'
          }
        ],
        roundingRule: {
          ruleTitle: 'כלל עיגול שומנים בתקן 1169',
          officialTier: fatVal >= 10 ? 'מעל 10 גרם: מעוגל למספר שלם' : 'בין 0.5 ל-10 גרם: ספרה עשרונית אחת',
          rawCalculatedValue: fatVal,
          finalFormattedValue: `${format1169Nutrient('fat_g', fatVal)} גר'`,
          explanation: fatVal >= 10
            ? 'שומנים בכמות של 10 גרם ומעלה מוצגים ללא נקודה עשרונית.'
            : 'שומנים מתחת ל-10 גרם מוצגים עם ספרה אחת אחרי הנקודה.'
        },
        standardsComparison: {
          differenceSummary: 'בתווית המקור היה מקובל לרשום "23.0" או "50.0" עם אפס עשרוני. בת"י 1169 מעגלים למספר שלם מעל 10ג.',
          standard1145Rule: 'סך השומנים (גרם) - רישום עם ספרה עשרונית גם במספרים גדולים.',
          standard1169Rule: 'שומנים - מעל 10 גרם מוצג מספר שלם בלבד.'
        }
      };
    }

    case 'saturated_fat_g': {
      const satVal = Number(nut1169.saturated_fat_g) || 0;
      const rawServingSat = isUsSource && servingAmount > 0
        ? Number(((satVal * servingAmount) / 100).toFixed(1))
        : satVal;
      const isRed = satVal > 4.0;

      return {
        nutrientKey,
        nameHe: 'רווים (גרם)',
        nameEn: 'Saturated Fat (g)',
        unit: "גר'",
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? `${rawServingSat} גרם שומן רווי למנת ${servingAmount} ${servingUnit}`
            : `${satVal} גרם רווים (ב-100 גרם מזון)`,
          isServingBased: isUsSource,
          servingSizeAmount: servingAmount,
          servingSizeUnit: servingUnit,
          notes: 'רווים (חומצות שומן רוויות) מתוך סך השומנים.'
        },
        steps: [
          ...(isUsSource && servingAmount > 0
            ? [
                {
                  stepNumber: 1,
                  title: 'נרמול מנת הגשה ל-100 גרם',
                  formula: 'שומן רווי ל-100 גרם = (שומן רווי למנה ÷ משקל מנה) × 100',
                  numericApplication: `(${rawServingSat} ÷ ${servingAmount}) × 100 = ${satVal.toFixed(1)} גרם`,
                  explanation: 'חישוב כמות השומן הרווי ל-100 גרם.'
                }
              ]
            : [
                {
                  stepNumber: 1,
                  title: 'זיהוי ערך מקורי ל-100 גרם',
                  numericApplication: `${satVal} גרם שומן רווי ב-100 גרם`,
                  explanation: 'חולץ משורת חומצות שומן רוויות בתווית המקור.'
                }
              ]),
          {
            stepNumber: 2,
            title: 'בדיקת סף סמל אזהרה אדום (משרד הבריאות)',
            formula: 'האם ערך ל-100 גרם מוצק > 4.0 גרם?',
            numericApplication: `${satVal} גרם ${isRed ? '> 4.0 גרם (חריגה!)' : '<= 4.0 גרם (תקין)'}`,
            explanation: isRed
              ? 'המוצר חורג מסף משרד הבריאות לשומן רווי (4.0 גרם ל-100 גרם מזון מוצק), וחובה לסמן סמל אזהרה אדום בחזית!'
              : 'המוצר אינו חורג מסף משרד הבריאות לשומן רווי (4.0 גרם ל-100 גרם), ופטור מסמל אדום.'
          },
          {
            stepNumber: 3,
            title: 'כלל העיגול לפי ת"י 1169',
            numericApplication: satVal <= 0.1
              ? 'ערך קטן מ-0.1 גרם -> מוצג כ"פחות מ-0.1 גרם"'
              : satVal > 10
              ? `ערך מעל 10 גרם -> מעוגל למספר שלם (${Math.round(satVal)} גרם)`
              : `ערך בין 0.1 ל-10 גרם -> מנוקד בדיוק של 0.1 גרם (${satVal.toFixed(1)} גרם)`,
            explanation: 'עיגול שומן רווי מתבצע בדיוק של 0.1 גרם עד 10 גרם, ומעל 10 גרם מעוגל למספר שלם.'
          }
        ],
        roundingRule: {
          ruleTitle: 'עיגול שומן רווי בתקן 1169',
          officialTier: satVal <= 0.1 ? 'מתחת ל-0.1 גרם: "פחות מ-0.1"' : satVal > 10 ? 'מעל 10 גרם: מספר שלם' : '0.1 עד 10 גרם: ספרה אחת',
          rawCalculatedValue: satVal,
          finalFormattedValue: `${format1169Nutrient('saturated_fat_g', satVal)} גר'`,
          explanation: 'שומן רווי מופיע כשורה מוזחת תחת "מתוכם:".'
        },
        redLabelAnalysis: {
          applies: isRed,
          thresholdText: '4.0 גרם ל-100 גרם מזון מוצק',
          actualText: `${satVal} גרם ל-100 גרם`,
          status: isRed ? 'exceeded' : 'safe',
          message: isRed
            ? 'חובה לסמן סמל אזהרה אדום בחזית האריזה: "שומן רווי בכמות גבוהה"'
            : 'פטור מסמל אזהרה אדום לשומן רווי (ערך נמוך מהסף הרגולטורי).',
          badgeName: 'שומן רווי בכמות גבוהה'
        },
        standardsComparison: {
          differenceSummary: 'שומן רווי הינו רכיב חובה מתוך השומנים בת"י 1169.',
          standard1145Rule: 'חומצות שומן רוויות (גרם) - סומן תחת סך השומנים לצד שומן טראנס וכולסטרול.',
          standard1169Rule: 'שומנים / מתוכם: רוויים - סומן מוזח. שומן טראנס וכולסטרול אינם מופיעים בטבלה.'
        }
      };
    }

    case 'carbs_g': {
      const carbsVal = Number(nut1169.carbs_g) || 0;
      const rawServingCarbs = isUsSource && servingAmount > 0
        ? Number(((carbsVal * servingAmount) / 100).toFixed(1))
        : carbsVal;

      return {
        nutrientKey,
        nameHe: 'סך הפחמימות (גרם)',
        nameEn: 'Carbohydrates (g)',
        unit: "גר'",
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? `${rawServingCarbs} גרם פחמימות למנת ${servingAmount} ${servingUnit}`
            : `${carbsVal} גרם פחמימות (ב-100 גרם מזון)`,
          isServingBased: isUsSource,
          servingSizeAmount: servingAmount,
          servingSizeUnit: servingUnit,
          notes: 'סך הפחמימות הכולל במוצר.'
        },
        steps: [
          ...(isUsSource && servingAmount > 0
            ? [
                {
                  stepNumber: 1,
                  title: 'נרמול מנת הגשה ל-100 גרם',
                  formula: 'פחמימות ל-100 גרם = (פחמימות למנה ÷ משקל מנה) × 100',
                  numericApplication: `(${rawServingCarbs} ÷ ${servingAmount}) × 100 = ${carbsVal.toFixed(1)} גרם`,
                  explanation: 'נרמול כמות הפחמימות מתוך מנת ההגשה האמריקאית לבסיס 100 גרם.'
                }
              ]
            : [
                {
                  stepNumber: 1,
                  title: 'זיהוי ערך מקורי ל-100 גרם',
                  numericApplication: `${carbsVal} גרם פחמימות ב-100 גרם`,
                  explanation: 'חולץ משורת הפחמימות בתווית המקור.'
                }
              ]),
          {
            stepNumber: 2,
            title: 'בדיקת מדרגת עיגול לפי תקן 1169',
            numericApplication: carbsVal >= 10
              ? `הערך (${carbsVal}ג) מעל 10 גרם -> מעוגל למספר שלם (${Math.round(carbsVal)} גרם)`
              : `הערך מנוקד בדיוק של 0.1 גרם (${carbsVal.toFixed(1)} גרם)`,
            explanation: 'פחמימות בכמות העולה על 10 גרם מעוגלות למספר שלם ללא שבר.'
          }
        ],
        roundingRule: {
          ruleTitle: 'עיגול פחמימות בתקן 1169',
          officialTier: carbsVal >= 10 ? 'מעל 10 גרם: מעוגל למספר שלם' : 'ספרה עשרונית אחת',
          rawCalculatedValue: carbsVal,
          finalFormattedValue: `${format1169Nutrient('carbs_g', carbsVal)} גר'`,
          explanation: 'פחמימות מוצגות כמספר שלם כאשר הכמות היא 10 גרם ומעלה.'
        },
        standardsComparison: {
          differenceSummary: 'סך הפחמימות מהווה את השורה הראשית ממנה נגזרים הסוכרים, כפיות הסוכר והרב-כוהליים.',
          standard1145Rule: 'סך הפחמימות (גרם) - רכיב חובה מרכזי.',
          standard1169Rule: 'פחמימות (גרם) - מתוכן סוכרים וכפיות סוכר.'
        }
      };
    }

    case 'sugars_g': {
      const sugarsVal = Number(nut1169.sugars_g) || 0;
      const rawServingSugars = isUsSource && servingAmount > 0
        ? Number(((sugarsVal * servingAmount) / 100).toFixed(1))
        : sugarsVal;
      const isRed = sugarsVal > 10.0;
      const isZero = sugarsVal < 0.5;

      return {
        nutrientKey,
        nameHe: 'סוכרים (גרם)',
        nameEn: 'Sugars (g)',
        unit: "גר'",
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? `${rawServingSugars} גרם סוכרים למנת ${servingAmount} ${servingUnit}`
            : `${sugarsVal} גרם סוכרים (ב-100 גרם מזון)`,
          isServingBased: isUsSource,
          servingSizeAmount: servingAmount,
          servingSizeUnit: servingUnit,
          notes: 'סך כל הסוכרים (טבעיים ומוספים).'
        },
        steps: [
          ...(isUsSource && servingAmount > 0
            ? [
                {
                  stepNumber: 1,
                  title: 'נרמול מנת הגשה ל-100 גרם',
                  formula: 'סוכרים ל-100 גרם = (סוכרים למנה ÷ משקל מנה) × 100',
                  numericApplication: `(${rawServingSugars} ÷ ${servingAmount}) × 100 = ${sugarsVal.toFixed(1)} גרם`,
                  explanation: 'נרמול כמות הסוכר מתוך מנת ההגשה.'
                }
              ]
            : [
                {
                  stepNumber: 1,
                  title: 'זיהוי ערך מקורי ל-100 גרם',
                  numericApplication: `${sugarsVal} גרם סוכרים ב-100 גרם`,
                  explanation: 'חולץ משורת הסוכרים בתווית המקור.'
                }
              ]),
          {
            stepNumber: 2,
            title: 'בדיקת סף סמל אזהרה אדום לסוכר (משרד הבריאות)',
            formula: 'האם ערך ל-100 גרם מוצק > 10.0 גרם?',
            numericApplication: `${sugarsVal} גרם ${isRed ? '> 10.0 גרם (חריגה מהסף!)' : '<= 10.0 גרם (תקין)'}`,
            explanation: isRed
              ? 'המוצר מכיל סוכר מעל סף משרד הבריאות (10 גרם ל-100 גרם מוצק), ולכן חובה לסמן סמל אדום "סוכר בכמות גבוהה" בחזית!'
              : 'המוצר אינו חורג מסף הסוכר (10 גרם ל-100 גרם), ופטור מסימון סמל אדום לסוכר.'
          },
          {
            stepNumber: 3,
            title: 'חוקי עיגול סוכרים לפי ת"י 1169 והצגת כפיות סוכר',
            numericApplication: isZero
              ? `הערך (${sugarsVal}ג) נמוך מ-0.5 גרם -> מעוגל ל-0 גרם. על פי התקן, כאשר סוכרים אפס אין צורך להציג כפיות סוכר!`
              : sugarsVal >= 10
              ? `הערך (${sugarsVal}ג) מעל 10 גרם -> מעוגל למספר שלם (${Math.round(sugarsVal)} גרם). כפיות: ${(sugarsVal/4).toFixed(2)}`
              : `הערך בין 0.5 ל-10 גרם -> מנוקד בדיוק של 0.1 גרם (${sugarsVal.toFixed(1)} גרם). כפיות: ${(sugarsVal/4).toFixed(2)}`,
            explanation: isZero
              ? 'לפי הנחיות ת"י 1169, כמות סוכרים הפחותה מ-0.5 גרם ל-100 גרם מעוגלת ל-0 גרם. במקרה שסוכרים אפס, תקנות משרד הבריאות קובעות כי אין צורך להציג שורת כפיות סוכר.'
              : 'סוכר בכמות של 10 גרם ומעלה מעוגל למספר שלם, בין 0.5 ל-10 מעוגל לספרה אחת, ומחושב סימון כפיות סוכר (חלוקה ב-4).'
          }
        ],
        roundingRule: {
          ruleTitle: 'עיגול סוכרים בתקן 1169',
          officialTier: isZero ? 'קטן מ-0.5 גרם: מעוגל ל-0 גרם (ללא כפיות סוכר)' : sugarsVal >= 10 ? 'מעל 10 גרם: מעוגל למספר שלם' : '0.5 עד 10 גרם: ספרה אחת',
          rawCalculatedValue: sugarsVal,
          finalFormattedValue: `${format1169Nutrient('sugars_g', sugarsVal)} גר'`,
          explanation: isZero
            ? 'סוכרים מופיעים כ-0 גרם. היות והסוכרים אפס, אין צורך להציג כפיות סוכר כלל.'
            : 'סוכרים מופיעים תחת כותרת המשנה "מתוכם: / מתוכן:".'
        },
        redLabelAnalysis: {
          applies: isRed,
          thresholdText: '10.0 גרם ל-100 גרם מזון מוצק',
          actualText: `${sugarsVal} גרם ל-100 גרם`,
          status: isRed ? 'exceeded' : 'safe',
          message: isRed
            ? 'חובה לסמן סמל אזהרה אדום בחזית האריזה: "סוכר בכמות גבוהה"'
            : 'פטור מסמל אזהרה אדום לסוכר (ערך נמוך מסף החובה).',
          badgeName: 'סוכר בכמות גבוהה'
        },
        standardsComparison: {
          differenceSummary: 'בת"י 1169 סוכרים מופיעים מוזחים תחת פחמימות. במקרה שסוכרים 0 - פטור מהצגת כפיות סוכר.',
          standard1145Rule: 'סוכרים (גרם) - חובה לציין כפיות סוכר מתחתיהן (פרט למקרה שאין סוכר).',
          standard1169Rule: 'פחמימות / מתוכם סוכרים: לפי חוקי העיגול <0.5ג מעוגל ל-0ג. בסוכרים אפס אין צורך להציג מספר כפיות סוכר.'
        }
      };
    }

    case 'sugar_teaspoons': {
      const sugarsVal = Number(nut1169.sugars_g) || 0;
      const isZero = sugarsVal < 0.5;
      const rawTeaspoons = isZero ? 0 : sugarsVal / 4;
      const formattedTeaspoons = isZero ? '0' : format1169Nutrient('sugar_teaspoons', rawTeaspoons);

      return {
        nutrientKey,
        nameHe: 'כפיות סוכר',
        nameEn: 'Sugar Teaspoons',
        unit: 'כפיות',
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? 'לא קיים בתווית FDA בארה"ב (דרישה ייחודית לתקנות משרד הבריאות בישראל)'
            : `${formattedTeaspoons} כפיות סוכר (נגזר מ- ${sugarsVal} גרם סוכר)`,
          isServingBased: false,
          notes: isZero
            ? 'סוכרים הם אפס גרם - על פי התקן ותקנות משרד הבריאות אין צורך להציג שורת כפיות סוכר!'
            : 'בישראל חובה לציין כפיות סוכר מתחת לשורת הסוכרים עבור כל מוצר המכיל סוכר מעל 2 גרם ל-100 גרם.'
        },
        steps: [
          ...(isZero
            ? [
                {
                  stepNumber: 1,
                  title: 'פטור מהצגת כפיות סוכר כאשר סוכרים שווים לאפס',
                  formula: 'סוכרים = 0 גרם (או < 0.5 גרם לפי חוקי עיגול ת"י 1169)',
                  numericApplication: 'סוכרים = 0 גרם -> פטור מלא מהצגת שורת כפיות סוכר בטבלה',
                  explanation: 'על פי הנחיות משרד הבריאות ות"י 1169, במקרה שסוכרים אפס אין צורך להציג מספר כפיות סוכר כלל בתווית המזון.'
                }
              ]
            : [
                {
                  stepNumber: 1,
                  title: 'נוסחת משרד הבריאות לחישוב כפיות סוכר',
                  formula: 'מספר כפיות סוכר = כמות סוכרים (גרם) ÷ 4.0',
                  numericApplication: `${sugarsVal} גרם סוכר ÷ 4 = ${rawTeaspoons.toFixed(2)} כפיות סוכר`,
                  explanation: 'תקנות בריאות הציבור בישראל מגדירות כפית סוכר תקנית אחת כ-4 גרם סוכר בדיוק.'
                },
                {
                  stepNumber: 2,
                  title: 'עיגול לרבע כפית הקרוב (0.25 / 0.5 / 0.75 / 1.0)',
                  formula: 'עיגול לפי מדרגות רבע כפית',
                  numericApplication: `${rawTeaspoons.toFixed(2)} -> מעוגל ל-${formattedTeaspoons} כפיות סוכר`,
                  explanation: 'כפיות סוכר מעוגלות תמיד לרבע הכפית הקרוב ביותר (למשל: 7.75, 2.25, 0.75 או שלם).'
                }
              ])
        ],
        roundingRule: {
          ruleTitle: 'עיגול כפיות סוכר (תקנות משרד הבריאות)',
          officialTier: isZero ? 'סוכרים 0: פטור מהצגת כפיות סוכר' : 'עיגול לרבע הכפית הקרוב ביותר (0.25)',
          rawCalculatedValue: rawTeaspoons,
          finalFormattedValue: isZero ? 'לא מוצג (סוכרים 0)' : `${formattedTeaspoons} כפיות`,
          explanation: isZero
            ? 'במקרה שסוכרים אפס, התקן קובע כי אין צורך להציג שורת כפיות סוכר בטבלה.'
            : 'אם הערך קטן מחצי כפית (פחות מ-2 גרם סוכר), ניתן לציין 0 או "פחות מחצי כפית".'
        },
        standardsComparison: {
          differenceSummary: 'סימון כפיות סוכר הוא דרישה ישראלית. כאשר סוכרים אפס - אין צורך להציג כפיות סוכר.',
          standard1145Rule: 'חובה לסמן כפיות סוכר לצד גרם סוכרים.',
          standard1169Rule: 'בסוכרים אפס (0 גרם) - אין צורך להציג מספר כפיות סוכר כלל בטבלה.'
        }
      };
    }

    case 'cholesterol_mg':
    case 'cholesterol': {
      const cholVal = Number(nut1169.cholesterol_mg) || 0;
      return {
        nutrientKey,
        nameHe: 'כולסטרול (הוסר מהתווית על פי ת"י 1169)',
        nameEn: 'Cholesterol (mg)',
        unit: 'מ"ג',
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? `Cholesterol ${cholVal}mg (הופיע בלוח ה-FDA המקורי)`
            : `${cholVal} מ"ג כולסטרול (הופיע בתווית המקור)`,
          isServingBased: isUsSource,
          servingSizeAmount: servingAmount,
          servingSizeUnit: servingUnit,
          notes: 'כולסטרול הוסר מטבלת הסימון התזונתי משום שאינו מותר להצגה על פי ת"י 1169.'
        },
        steps: [
          {
            stepNumber: 1,
            title: 'זיהוי כולסטרול בתווית המקורית',
            numericApplication: `${cholVal} מ"ג כולסטרול בתווית המקור`,
            explanation: 'בתווית המקורית כולסטרול הופיע כרכיב בטבלה.'
          },
          {
            stepNumber: 2,
            title: 'החלת תקן ת"י 1169 / סעיף 30 (EU 1169/2011)',
            numericApplication: 'אינו מופיע ברשימת רכיבי החובה או רכיבי הרשות המותרים',
            explanation: 'תקן ת"י 1169 (המאמץ את הרגולציה האירופית) הגדיר רשימה סגורה ומחייבת של רכיבים תזונתיים. כולסטרול אינו נכלל ברשימת החובה ואינו רכיב רשות מורשה בטבלה, ולכן על פי התקן אין צורך להציג אותו והוא הוסר לחלוטין מטבלת הסימון התזונתי.'
          }
        ],
        roundingRule: {
          ruleTitle: 'הסרת כולסטרול לפי ת"י 1169',
          officialTier: 'הוסר מהטבלה (אינו מורשה לסימון)',
          rawCalculatedValue: cholVal,
          finalFormattedValue: 'הוסר מהתווית',
          explanation: 'על פי תקן ת"י 1169 סעיף 30, אין לכלול כולסטרול בטבלת הסימון התזונתי.'
        },
        standardsComparison: {
          differenceSummary: 'כולסטרול הוסר מהתווית: היה קיים בתווית המקורית אך לפי ת"י 1169 אין צורך ואין היתר להציגו בטבלה.',
          standard1145Rule: 'כולסטרול (מ"ג) - הופיע בתווית המקור.',
          standard1169Rule: 'ת"י 1169 סעיף 30 - כולסטרול אינו קיים בטבלה והוסר לחלוטין מסימון המזון התקני.'
        }
      };
    }

    case 'salt_g':
    case 'sodium_mg': {
      const sodiumVal = Number(nut1169.sodium_mg) || 0;
      const saltVal = Number(nut1169.salt_g) || Number(((sodiumVal * 2.5) / 1000).toFixed(2));
      const rawServingSodium = isUsSource && servingAmount > 0
        ? Math.round((sodiumVal * servingAmount) / 100)
        : sodiumVal;
      const isRed = sodiumVal > 400; // 400 mg sodium is 1.0g salt

      return {
        nutrientKey,
        nameHe: 'נתרן (מ"ג)',
        nameEn: 'Sodium (mg)',
        unit: 'מ"ג',
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? `${rawServingSodium} מ"ג נתרן למנת ${servingAmount} ${servingUnit} (FDA)`
            : `${sodiumVal} מ"ג נתרן (בתווית המקור)`,
          isServingBased: isUsSource,
          servingSizeAmount: servingAmount,
          servingSizeUnit: servingUnit,
          notes: isUsSource
            ? 'תווית FDA בארה"ב מסמנת Sodium (נתרן) במ"ג למנה.'
            : 'בתווית מקור בעברית סומן נתרן במ"ג ל-100 גרם.'
        },
        steps: [
          ...(isUsSource && servingAmount > 0
            ? [
                {
                  stepNumber: 1,
                  title: 'נרמול נתרן ממנת הגשה ל-100 גרם',
                  formula: 'נתרן ל-100 גרם = (נתרן למנה ÷ משקל מנה) × 100',
                  numericApplication: `(${rawServingSodium} ÷ ${servingAmount}) × 100 = ${sodiumVal} מ"ג נתרן`,
                  explanation: 'חישוב כמות הנתרן במ"ג עבור 100 גרם מזון.'
                }
              ]
            : [
                {
                  stepNumber: 1,
                  title: 'זיהוי נתרן מתווית המקור',
                  numericApplication: `${sodiumVal} מ"ג נתרן ל-100 גרם`,
                  explanation: 'הנתון חולץ ישירות משורת נתרן (מ"ג) בתווית המקור.'
                }
              ]),
          {
            stepNumber: 2,
            title: 'בדיקת סף סמל אזהרה אדום לנתרן (משרד הבריאות)',
            formula: 'האם נתרן ל-100 גרם מוצק > 400 מ"ג?',
            numericApplication: `${sodiumVal} מ"ג נתרן ${isRed ? '> 400 מ"ג (חריגה מהסף!)' : '<= 400 מ"ג (תקין)'}`,
            explanation: isRed
              ? 'המוצר חורג מסף משרד הבריאות לנתרן (400 מ"ג ל-100 גרם מוצק), וחובה לסמן סמל אזהרה אדום בחזית: "נתרן בכמות גבוהה"!'
              : 'המוצר מתחת לסף משרד הבריאות לנתרן (400 מ"ג ל-100 גרם), ופטור מסמל אדום לנתרן.'
          },
          {
            stepNumber: 3,
            title: 'עיגול ערך הנתרן',
            numericApplication: `${sodiumVal} מ"ג נתרן`,
            explanation: 'ערך הנתרן מוצג במספר שלם במ"ג.'
          }
        ],
        roundingRule: {
          ruleTitle: 'עיגול נתרן',
          officialTier: 'מספר שלם במ"ג',
          rawCalculatedValue: sodiumVal,
          finalFormattedValue: `${format1169Nutrient('sodium_mg', sodiumVal)} מ"ג`,
          explanation: 'נתרן מוצג במ"ג כמספר שלם.'
        },
        redLabelAnalysis: {
          applies: isRed,
          thresholdText: '400 מ"ג נתרן ל-100 גרם מוצק',
          actualText: `${sodiumVal} מ"ג נתרן`,
          status: isRed ? 'exceeded' : 'safe',
          message: isRed
            ? 'חובה לסמן סמל אזהרה אדום בחזית האריזה: "נתרן בכמות גבוהה"'
            : 'פטור מסמל אזהרה אדום לנתרן (ערך נמוך מהסף).',
          badgeName: 'נתרן בכמות גבוהה'
        },
        standardsComparison: {
          differenceSummary: 'בבדיקת התווית מוצג רכיב הנתרן (מ"ג) ללא הצגת מלח.',
          standard1145Rule: 'נתרן (מ"ג) - ציון נתרן במ"ג ל-100 גרם מזון.',
          standard1169Rule: 'נתרן (מ"ג) - מוצג בנפרד כרכיב ישראלי תקני ללא מלח.'
        }
      };
    }

    case 'protein_g': {
      const proteinVal = Number(nut1169.protein_g) || 0;
      const rawServingProtein = isUsSource && servingAmount > 0
        ? Number(((proteinVal * servingAmount) / 100).toFixed(1))
        : proteinVal;

      return {
        nutrientKey,
        nameHe: 'חלבונים (גרם)',
        nameEn: 'Protein (g)',
        unit: "גר'",
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: isUsSource
            ? `${rawServingProtein} גרם חלבון למנת ${servingAmount} ${servingUnit}`
            : `${proteinVal} גרם חלבונים (ב-100 גרם מזון)`,
          isServingBased: isUsSource,
          servingSizeAmount: servingAmount,
          servingSizeUnit: servingUnit,
          notes: 'חלבון כללי מתוך רכיבי המזון.'
        },
        steps: [
          ...(isUsSource && servingAmount > 0
            ? [
                {
                  stepNumber: 1,
                  title: 'נרמול מנת הגשה ל-100 גרם',
                  formula: 'חלבון ל-100 גרם = (חלבון למנה ÷ משקל מנה) × 100',
                  numericApplication: `(${rawServingProtein} ÷ ${servingAmount}) × 100 = ${proteinVal.toFixed(1)} גרם`,
                  explanation: 'נרמול כמות החלבון לבסיס חובה של 100 גרם.'
                }
              ]
            : [
                {
                  stepNumber: 1,
                  title: 'זיהוי ערך מקורי ל-100 גרם',
                  numericApplication: `${proteinVal} גרם חלבון ב-100 גרם`,
                  explanation: 'חולץ משורת החלבונים בתווית המקור.'
                }
              ]),
          {
            stepNumber: 2,
            title: 'עיגול חלבון לפי ת"י 1169',
            numericApplication: proteinVal >= 10
              ? `הערך (${proteinVal}ג) מעל 10 גרם -> מעוגל למספר שלם (${Math.round(proteinVal)} גרם)`
              : `הערך מנוקד בדיוק של 0.1 גרם (${proteinVal.toFixed(1)} גרם)`,
            explanation: 'חלבונים בכמות של 10 גרם ומעלה מעוגלים למספר שלם ללא שבר.'
          }
        ],
        roundingRule: {
          ruleTitle: 'עיגול חלבונים בתקן 1169',
          officialTier: proteinVal >= 10 ? 'מעל 10 גרם: מעוגל למספר שלם' : '0.5 עד 10 גרם: ספרה אחת',
          rawCalculatedValue: proteinVal,
          finalFormattedValue: `${format1169Nutrient('protein_g', proteinVal)} גר'`,
          explanation: 'חלבונים מהווים רכיב חובה מרכזי בטבלת 1169.'
        },
        standardsComparison: {
          differenceSummary: 'חלבון הוא רכיב חובה הן בת"י 1145 והן בת"י 1169.',
          standard1145Rule: 'חלבונים (גרם) - חובה לסמן ל-100 גרם.',
          standard1169Rule: 'חלבונים (גרם) - ממוקם מיד לפני המלח/נתרן כחלק משבעת רכיבי החובה (Big 7).'
        }
      };
    }

    case 'fiber_g': {
      const fiberVal = Number(nut1169.fiber_g) || 0;
      return {
        nutrientKey,
        nameHe: 'סיבים תזונתיים (גרם)',
        nameEn: 'Dietary Fiber (g)',
        unit: "גר'",
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: `${fiberVal} גרם סיבים תזונתיים ל-100 גרם`,
          isServingBased: false,
          notes: 'סיבים תזונתיים הינם רכיב רשות (אופציונלי) בתקן 1169.'
        },
        steps: [
          {
            stepNumber: 1,
            title: 'זיהוי סיבים תזונתיים בתווית המקור',
            numericApplication: `${fiberVal} גרם סיבים תזונתיים ל-100 גרם מזון`,
            explanation: 'סיבים תזונתיים חולצו מתווית המקור.'
          },
          {
            stepNumber: 2,
            title: 'סיווג רגולטורי בתקן 1169',
            numericApplication: 'סעיף 30(2) לתקנה האירופית ות"י 1169',
            explanation: 'בתקן 1169 סיבים תזונתיים אינם רכיב חובה, אך מותר לכלול אותם בטבלה בין הפחמימות לחלבונים.'
          }
        ],
        roundingRule: {
          ruleTitle: 'עיגול סיבים תזונתיים',
          officialTier: fiberVal >= 10 ? 'מעל 10 גרם: מספר שלם' : '0.1 גרם',
          rawCalculatedValue: fiberVal,
          finalFormattedValue: `${format1169Nutrient('fiber_g', fiberVal)} גר'`,
          explanation: 'מעוגל בדיוק של ספרה אחת אחרי הנקודה.'
        },
        standardsComparison: {
          differenceSummary: 'בת"י 1145 סיבים הופיעו לעיתים קרובות. בת"י 1169 הם רכיב רשות מותר.',
          standard1145Rule: 'סיבים תזונתיים (גרם) - רכיב נפוץ לצד הפחמימות.',
          standard1169Rule: 'סיבים תזונתיים - רכיב רשות (מותר לסימון אם קיים).'
        }
      };
    }

    default: {
      const val = Number(nut1169[nutrientKey]) || 0;
      return {
        nutrientKey,
        nameHe: nutrientKey,
        nameEn: nutrientKey,
        unit: "גר'",
        sourceLabelData: {
          sourceStandard,
          rawSourceValue: `${val} ל-100 גרם`,
          isServingBased: false,
          notes: 'נתון שחולץ מתווית המקור.'
        },
        steps: [
          {
            stepNumber: 1,
            title: 'זיהוי נתון בתווית',
            numericApplication: `${val}`,
            explanation: 'חולץ מתווית המקור.'
          }
        ],
        roundingRule: {
          ruleTitle: 'עיגול תואם תקן',
          officialTier: 'לפי תקנות הסימון',
          rawCalculatedValue: val,
          finalFormattedValue: `${val}`,
          explanation: 'ערך מחושב ומעוגל.'
        },
        standardsComparison: {
          differenceSummary: 'סימון רכיבים לפי ת"י 1169 ות"י 1145.',
          standard1145Rule: 'כללי סימון ת"י 1145.',
          standard1169Rule: 'כללי סימון ת"י 1169.'
        }
      };
    }
  }
}
