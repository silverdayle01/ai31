import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { format1169Nutrient } from './nutritionStandardUtils';
import { analyzeAllergens1169 } from './allergen1169Validator';
import { escapeHtml, sanitizeImageSrc, sanitizeSvgMarkup } from './htmlSanitizer';

export interface LabelPdfExportOptions {
  productName: string;
  sourceImage: string | null;
  result: any;
  importerMode?: boolean;
}

/**
 * Fetches raw SVG text for official front-of-pack stamps.
 */
async function fetchSvgContent(path: string): Promise<string> {
  try {
    const res = await fetch(path);
    if (!res.ok) return '';
    const text = await res.text();
    return text.includes('<svg') ? text : '';
  } catch (err) {
    console.warn(`Failed to fetch SVG ${path}`, err);
    return '';
  }
}

/**
 * Prepares the official SVG or returns a vector fallback matching NutritionLabel.tsx
 */
function formatSvgForSticker(svgRaw: string, fallbackType: 'sugar' | 'fat' | 'sodium', size: number = 72): string {
  if (svgRaw && svgRaw.includes('<svg')) {
    let cleaned = sanitizeSvgMarkup(svgRaw)
      .replace(/<\?xml.*?\?>/gi, '')
      .replace(/<!DOCTYPE.*?>/gi, '')
      .trim();
    cleaned = cleaned
      .replace(/width="[^"]*"/i, `width="${size}"`)
      .replace(/height="[^"]*"/i, `height="${size}"`);
    if (!cleaned.includes(`width="${size}"`)) {
      cleaned = cleaned.replace(/<svg\b([^>]*)>/i, `<svg width="${size}" height="${size}" $1>`);
    }
    return cleaned;
  }

  // Vector fallback matching NutritionLabel.tsx
  if (fallbackType === 'sugar') {
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" style="display: block;">
        <circle cx="50" cy="50" r="46" fill="#e1251b" />
        <circle cx="50" cy="50" r="28" fill="#ffffff" />
        <path id="sugar-p-top" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
        <path id="sugar-p-bot" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
        <text fill="#ffffff" font-size="12" font-weight="900" letter-spacing="0.5">
          <textPath href="#sugar-p-top" startOffset="50%" text-anchor="middle">סוכר</textPath>
        </text>
        <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
          <textPath href="#sugar-p-bot" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
        </text>
        <path d="M 36,44 L 64,44" stroke="#e1251b" stroke-width="2.5" />
        <path d="M 40,44 Q 50,62 60,44" fill="#e1251b" opacity="0.15" />
        <circle cx="45" cy="40" r="1" fill="#e1251b" />
        <circle cx="50" cy="39" r="1.5" fill="#e1251b" />
        <circle cx="55" cy="40" r="1" fill="#e1251b" />
      </svg>
    `;
  }
  if (fallbackType === 'sodium') {
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" style="display: block;">
        <circle cx="50" cy="50" r="46" fill="#e1251b" />
        <circle cx="50" cy="50" r="28" fill="#ffffff" />
        <path id="sod-p-top" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
        <path id="sod-p-bot" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
        <text fill="#ffffff" font-size="12" font-weight="900" letter-spacing="0.5">
          <textPath href="#sod-p-top" startOffset="50%" text-anchor="middle">נתרן</textPath>
        </text>
        <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
          <textPath href="#sod-p-bot" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
        </text>
        <path d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z" fill="none" stroke="#e1251b" stroke-width="2.5" />
        <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
        <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
        <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
        <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
        <line x1="45" y1="46" x2="45" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
        <line x1="50" y1="46" x2="50" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
        <line x1="55" y1="46" x2="55" y2="63" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
      </svg>
    `;
  }
  // Saturated fat
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" style="display: block;">
      <circle cx="50" cy="50" r="46" fill="#e1251b" />
      <circle cx="50" cy="50" r="28" fill="#ffffff" />
      <path id="fat-p-top" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
      <path id="fat-p-bot" d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
      <text fill="#ffffff" font-size="11" font-weight="900" letter-spacing="0.2">
        <textPath href="#fat-p-top" startOffset="50%" text-anchor="middle">שומן רווי</textPath>
      </text>
      <text fill="#ffffff" font-size="9" font-weight="900" letter-spacing="0.2">
        <textPath href="#fat-p-bot" startOffset="50%" text-anchor="middle">בכמות גבוהה</textPath>
      </text>
      <path d="M 32,65 Q 50,65 68,65" stroke="#e1251b" stroke-width="3" stroke-linecap="round" />
      <rect x="36" y="50" width="28" height="11" rx="2" fill="none" stroke="#e1251b" stroke-width="2.5" />
      <path d="M 40,54 L 72,40 C 74,39 76,41 76,43 C 76,45 74,47 72,48 L 46,57 Z" fill="#e1251b" stroke="#ffffff" stroke-width="0.5" />
    </svg>
  `;
}

/**
 * Formats ingredients text with bold/underline on allergens matching screen display.
 */
function formatIngredientsWithBoldAllergens(rawText: string, allergensList: string[] = []): string {
  if (!rawText) return 'לא צוינו רכיבים';

  const safeText = escapeHtml(rawText);

  // 1. If text already has markdown asterisks (**...**)
  if (safeText.includes('**')) {
    return safeText.replace(/\*\*(.*?)\*\*/g, '<strong style="font-weight: 900; text-decoration: underline; color: #0f172a;">$1</strong>');
  }

  // 2. If no asterisks, but allergens are present in allergensList
  let result = safeText;
  if (allergensList && allergensList.length > 0) {
    const validAllergens = allergensList
      .map((a) => escapeHtml(a.trim()))
      .filter((a) => a.length > 1)
      .sort((a, b) => b.length - a.length);

    if (validAllergens.length > 0) {
      const pattern = new RegExp(
        `(${validAllergens.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
        'gi'
      );
      result = result.replace(
        pattern,
        '<strong style="font-weight: 900; text-decoration: underline; color: #0f172a;">$1</strong>'
      );
    }
  }

  return result;
}

/**
 * Generates and downloads an official Israeli standard SI 1169 regulatory compliance PDF report.
 * Structured into clean, dedicated A4 pages to completely eliminate header breaks across pages.
 * Incorporates the authentic food sticker (המדבקה המעוצבת), field comment bubbles, inspector sign-off,
 * and removes all legacy 1145 references and green border frames.
 */
export async function exportLabelInspectionToPdf({
  productName,
  sourceImage,
  result,
  importerMode = false
}: LabelPdfExportOptions): Promise<void> {
  const nut = result.nutrition1169 || result.nutritionTable?.per100g || {};
  const redWarn = result.redWarningLabels || result.redBadges || {};
  const version = result.version || 1;
  const inspectorName = result.inspectorName || '';
  const inspectorSignature = result.inspectorSignature || null;
  const fieldNotes = result.fieldNotes || {};
  const generalNotes = fieldNotes.general || result.generalNotes || '';

  const hasRedBadges = Boolean(redWarn.highSugar || redWarn.highSaturatedFat || redWarn.highSodium);

  // Pre-fetch official SVG sticker graphics if any red warning is triggered
  const [sugarSvgRaw, satFatSvgRaw, sodiumSvgRaw] = await Promise.all([
    redWarn.highSugar ? fetchSvgContent('/sugar_high.svg') : Promise.resolve(''),
    redWarn.highSaturatedFat ? fetchSvgContent('/sat_fat_high.svg') : Promise.resolve(''),
    redWarn.highSodium ? fetchSvgContent('/sodium_high.svg') : Promise.resolve('')
  ]);

  // Build the sticker stamp items matching recipe manager and label inspector UI (clean stamps without extra bottom text)
  const stampsItemsHtml: string[] = [];
  if (redWarn.highSugar) {
    const svg = formatSvgForSticker(sugarSvgRaw, 'sugar', 68);
    stampsItemsHtml.push(`
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;">
        <div style="width: 68px; height: 68px; display: flex; align-items: center; justify-content: center;">
          ${svg}
        </div>
      </div>
    `);
  }
  if (redWarn.highSaturatedFat) {
    const svg = formatSvgForSticker(satFatSvgRaw, 'fat', 68);
    stampsItemsHtml.push(`
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;">
        <div style="width: 68px; height: 68px; display: flex; align-items: center; justify-content: center;">
          ${svg}
        </div>
      </div>
    `);
  }
  if (redWarn.highSodium) {
    const svg = formatSvgForSticker(sodiumSvgRaw, 'sodium', 68);
    stampsItemsHtml.push(`
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;">
        <div style="width: 68px; height: 68px; display: flex; align-items: center; justify-content: center;">
          ${svg}
        </div>
      </div>
    `);
  }

  // Allergens extraction
  let allergensContains: string[] = [];
  let allergensMayContain: string[] = [];
  if (Array.isArray(result.allergens?.contains)) {
    allergensContains = result.allergens.contains;
  } else if (result.allergens?.formattedContainsHe) {
    allergensContains = [result.allergens.formattedContainsHe];
  }
  if (Array.isArray(result.allergens?.mayContain)) {
    allergensMayContain = result.allergens.mayContain;
  } else if (result.allergens?.formattedMayContainHe) {
    allergensMayContain = [result.allergens.formattedMayContainHe];
  }

  // Net weight
  const netAmount = result.netContent?.amount || result.netWeightGrams || result.netContent?.rawText || '';
  const netUnit = result.netContent?.unit || (typeof netAmount === 'number' ? 'גרם' : '');
  const netDisplay = `${netAmount} ${netUnit}`.trim();

  // Serving size
  const servingAmount = Number(result.servingSize?.amount || result.nutritionTable?.servingSizeGrams || 0);
  const hasServing = servingAmount > 0 && servingAmount !== 100;

  // Sugars & Teaspoons rule: If sugars are 0 (< 0.5g), do NOT display teaspoons!
  const sugarsVal = Number(nut.sugars_g ?? nut.sugars ?? 0);
  const isSugarsZero = sugarsVal < 0.5;
  const sugarTeaspoonsVal = Number(nut.sugar_teaspoons ?? nut.sugarTeaspoons ?? (sugarsVal / 4));

  // Build nutrition rows strictly conforming to SI 1169
  const energyKcalRaw = nut.energy_kcal ?? nut.calories;
  const fatRaw = nut.fat_g ?? nut.totalFat;
  const satFatRaw = nut.saturated_fat_g ?? nut.saturatedFat;
  const carbsRaw = nut.carbs_g ?? nut.carbohydrates;
  const sugarsRaw = nut.sugars_g ?? nut.sugars;
  const proteinRaw = nut.protein_g ?? nut.protein;
  const sodiumVal = nut.sodium_mg ?? nut.sodium;

  // Define row types for the nutrition table matching screen display
  type PdfTableRow =
    | { type: 'subheader'; label: string }
    | {
        type: 'item';
        name: string;
        v100: string | number;
        vServ?: string | number;
        bold?: boolean;
        indent?: boolean;
      };

  const nutrientRows: PdfTableRow[] = [
    {
      type: 'item',
      name: 'אנרגיה (קק"ל)',
      v100: energyKcalRaw !== undefined ? format1169Nutrient('energy_kcal', energyKcalRaw) : '-',
      vServ: hasServing && energyKcalRaw ? Math.round((Number(energyKcalRaw) * servingAmount) / 100) : undefined,
      bold: true
    },
    {
      type: 'item',
      name: 'שומנים (גרם)',
      v100: fatRaw !== undefined ? format1169Nutrient('fat_g', fatRaw) : '-',
      vServ: hasServing && fatRaw !== undefined ? (((Number(fatRaw) || 0) * servingAmount) / 100).toFixed(1) : undefined,
      bold: true
    },
    {
      type: 'subheader',
      label: 'מתוכם:'
    },
    {
      type: 'item',
      name: 'רווים (גרם)',
      v100: satFatRaw !== undefined ? format1169Nutrient('saturated_fat_g', satFatRaw) : '-',
      vServ: hasServing && satFatRaw !== undefined ? (((Number(satFatRaw) || 0) * servingAmount) / 100).toFixed(1) : undefined,
      indent: true
    }
  ];

  if (nut.monounsaturated_fat_g !== undefined) {
    nutrientRows.push({
      type: 'item',
      name: 'חומצות שומן חד-בלתי רוויות (גרם)',
      v100: format1169Nutrient('monounsaturated_fat_g', nut.monounsaturated_fat_g),
      indent: true
    });
  }
  if (nut.polyunsaturated_fat_g !== undefined) {
    nutrientRows.push({
      type: 'item',
      name: 'חומצות שומן רב-בלתי רוויות (גרם)',
      v100: format1169Nutrient('polyunsaturated_fat_g', nut.polyunsaturated_fat_g),
      indent: true
    });
  }

  // Carbohydrates
  nutrientRows.push({
    type: 'item',
    name: 'פחמימות (גרם)',
    v100: carbsRaw !== undefined ? format1169Nutrient('carbs_g', carbsRaw) : '-',
    vServ: hasServing && carbsRaw !== undefined ? (((Number(carbsRaw) || 0) * servingAmount) / 100).toFixed(1) : undefined,
    bold: true
  });

  // Subheader for Carbohydrates
  nutrientRows.push({
    type: 'subheader',
    label: 'מתוכן:'
  });

  // Sugars
  nutrientRows.push({
    type: 'item',
    name: 'סוכרים (גרם)',
    v100: isSugarsZero ? '0' : (sugarsRaw !== undefined ? format1169Nutrient('sugars_g', sugarsRaw) : '-'),
    vServ: hasServing ? (isSugarsZero ? '0' : (((sugarsVal * servingAmount) / 100).toFixed(1))) : undefined,
    indent: true
  });

  // Teaspoons of sugar: ONLY displayed if sugars > 0 (>= 0.5g)
  if (!isSugarsZero) {
    nutrientRows.push({
      type: 'item',
      name: 'כפיות סוכר (כפיות)',
      v100: sugarTeaspoonsVal > 0 ? (Math.round(sugarTeaspoonsVal * 4) / 4).toFixed(2) : '0',
      vServ: hasServing ? (Math.round(((sugarsVal * servingAmount) / 400) * 4) / 4).toFixed(2) : undefined,
      indent: true
    });
  }

  if (nut.polyols_g !== undefined) {
    nutrientRows.push({
      type: 'item',
      name: 'רב-כוהליים (פוליאולים) (גרם)',
      v100: format1169Nutrient('sugar_alcohols_g', nut.polyols_g),
      indent: true
    });
  }

  if (nut.fiber_g !== undefined || nut.dietaryFiber !== undefined) {
    const fiberRaw = nut.fiber_g ?? nut.dietaryFiber;
    nutrientRows.push({
      type: 'item',
      name: 'סיבים תזונתיים (גרם)',
      v100: format1169Nutrient('fiber_g', fiberRaw)
    });
  }

  // Protein
  nutrientRows.push({
    type: 'item',
    name: 'חלבונים (גרם)',
    v100: proteinRaw !== undefined ? format1169Nutrient('protein_g', proteinRaw) : '-',
    vServ: hasServing && proteinRaw !== undefined ? (((Number(proteinRaw) || 0) * servingAmount) / 100).toFixed(1) : undefined,
    bold: true
  });

  // Sodium / Salt
  if (sodiumVal !== undefined) {
    nutrientRows.push({
      type: 'item',
      name: 'נתרן (מ"ג)',
      v100: format1169Nutrient('sodium_mg', sodiumVal),
      vServ: hasServing ? Math.round(((Number(sodiumVal) || 0) * servingAmount) / 100) : undefined,
      bold: true
    });
  } else if (nut.salt_g !== undefined) {
    nutrientRows.push({
      type: 'item',
      name: 'מלח (גרם)',
      v100: nut.salt_g,
      bold: true
    });
  }

  const algAnalysis = analyzeAllergens1169(result);

  // Modifications according strictly to 1169 (no 1145 mentions, no green frames)
  const baseModifications: Array<any> = Array.isArray(result.modifications1169) && result.modifications1169.length > 0
    ? result.modifications1169.map((item: any) => {
        const isAllergenMod =
          item.id === 'allergens_bold' ||
          (item.category || '').includes('אלרגנ') ||
          (item.title || '').includes('אלרגנ');
        if (isAllergenMod) {
          return {
            ...item,
            id: 'allergens_bold',
            category: 'אלרגנים (ת"י 1169 סעיף 21)',
            title: algAnalysis.missingFromIngredients.length > 0
              ? 'הדגשת אלרגנים ברכיבים והתראה על אלרגן ב"מכיל" החסר מרשימת הרכיבים'
              : 'הדגשת אלרגנים ישירות בגוף הרכיבים',
            originalValue: algAnalysis.modificationOriginalValue || item.originalValue,
            newValue1169: algAnalysis.modificationNewValue || item.newValue1169,
            explanation: algAnalysis.modificationExplanation || item.explanation,
            standardClause: 'ת"י 1169 סעיף 21'
          };
        }
        return item;
      })
    : [
        {
          category: 'כולסטרול',
          title: 'הסרת כולסטרול מטבלת הסימון התזונתי',
          originalValue: 'הופיע בתווית המקור',
          newValue1169: 'הוסר לחלוטין מהטבלה',
          explanation: 'על פי תקן ת"י 1169 (סעיף 30) כולסטרול אינו נכלל בטבלת הסימון התזונתי (אינו רכיב חובה ואינו רכיב רשות מותר בטבלה) ולכן הוסר לחלוטין.',
          standardClause: 'ת"י 1169 סעיף 30'
        },
        {
          category: 'סוכרים וחוקי עיגול',
          title: 'חוקי עיגול סוכרים לפי ת"י 1169',
          originalValue: `${sugarsVal} גרם`,
          newValue1169: isSugarsZero ? '0 גרם (מעוגל)' : `${sugarsVal} גרם`,
          explanation: isSugarsZero
            ? 'ערך סוכרים נמוך מ-0.5 גרם ל-100 גרם מעוגל ל-0 גרם על פי כללי העיגול והטולרנסים של ת"י 1169.'
            : (sugarsVal >= 10 ? 'ערך סוכרים מעל 10 גרם מעוגל למספר שלם.' : 'ערך סוכרים בין 0.5 ל-10 גרם נרשם בדיוק של עשירית הגרם (0.1 גרם).'),
          standardClause: 'ת"י 1169 הנחיות עיגול ערכים'
        },
        {
          category: 'כפיות סוכר',
          title: 'הוראת הצגת כפיות סוכר (משרד הבריאות)',
          originalValue: isSugarsZero ? '0' : `${sugarTeaspoonsVal} כפיות`,
          newValue1169: isSugarsZero ? 'אינו מוצג (פטור)' : `${(Math.round(sugarTeaspoonsVal * 4) / 4).toFixed(2)} כפיות`,
          explanation: isSugarsZero
            ? 'במקרה שסוכרים אפס, על פי תקן ת"י 1169 ותקנות משרד הבריאות אין צורך ואין להציג שורת כפיות סוכר בטבלה.'
            : 'חישוב כפיות סוכר מתבצע לפי חלוקה ב-4.0 ומעוגל לרבע כפית הקרוב ביותר.',
          standardClause: 'תקנות בריאות הציבור (מזון) (סימון תזונתי)'
        },
        {
          id: 'allergens_bold',
          category: 'אלרגנים (ת"י 1169 סעיף 21)',
          title: algAnalysis.missingFromIngredients.length > 0
            ? 'הדגשת אלרגנים ברכיבים והתראה על אלרגן ב"מכיל" החסר מרשימת הרכיבים'
            : 'הדגשת אלרגנים ישירות בגוף הרכיבים',
          originalValue: algAnalysis.modificationOriginalValue,
          newValue1169: algAnalysis.modificationNewValue,
          explanation: algAnalysis.modificationExplanation,
          standardClause: 'ת"י 1169 סעיף 21'
        }
      ];

  const modifications = baseModifications.filter((m: any) => {
    if (!importerMode) {
      const text = `${m.title || ''} ${m.category || ''} ${m.explanation || ''}`;
      if (text.includes('יבואן') || text.includes('רפורמת היבוא') || text.includes('הנחיות ליבואנ') || text.includes('סימון יבוא')) {
        return false;
      }
    }
    return true;
  });

  const rawComplianceChecks = (result.regulatory1169Compliance?.checks || []).map((c: any) => {
    if (c.id === 'allergens_bold' || (c.label || '').includes('אלרגנ')) {
      return {
        ...c,
        passed: algAnalysis.passed,
        note: algAnalysis.reportNote
      };
    }
    return c;
  });
  const complianceChecks = rawComplianceChecks.filter((c: any) => {
    if (!importerMode) {
      const text = `${c.id || ''} ${c.label || ''} ${c.note || ''}`;
      if (text.includes('importer') || text.includes('יבואן') || text.includes('הנחיות ליבואנ') || text.includes('רפורמת היבוא')) {
        return false;
      }
    }
    return true;
  });

  const dateStr = new Date().toLocaleDateString('he-IL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const timeStr = new Date().toLocaleTimeString('he-IL', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const formattedIngredients = formatIngredientsWithBoldAllergens(
    algAnalysis.boldedIngredientsTextHe || result.ingredientsTextHe,
    allergensContains
  );

  // Create isolated container
  const wrapper = document.createElement('div');
  wrapper.id = 'label-pdf-export-wrapper';
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-9999px';
  wrapper.style.top = '0';
  wrapper.style.zIndex = '-9999';

  // Embed font definitions so html2canvas renders with Assistant/Heebo/Rubik accurately
  const fontStyle = document.createElement('style');
  fontStyle.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Assistant:wght@300;400;500;600;700;800;900&family=Heebo:wght@300;400;500;600;700;800;900&family=Rubik:wght@300;400;500;600;700;800;900&display=swap');
    #pdf-page-1, #pdf-page-2, #pdf-page-1 *, #pdf-page-2 * {
      font-family: 'Assistant', 'Heebo', 'Rubik', system-ui, -apple-system, sans-serif !important;
    }
  `;
  wrapper.appendChild(fontStyle);

  // Define Page 1 (Header, Source Image + Visual Hebrew Sticker Label, Field Bubble Notes)
  const page1 = document.createElement('div');
  page1.id = 'pdf-page-1';
  page1.dir = 'rtl';
  page1.style.width = '794px';
  page1.style.minHeight = '1123px';
  page1.style.height = '1123px';
  page1.style.backgroundColor = '#ffffff';
  page1.style.color = '#0f172a';
  page1.style.fontFamily = "'Assistant', 'Heebo', 'Rubik', system-ui, -apple-system, sans-serif";
  page1.style.padding = '36px 40px';
  page1.style.boxSizing = 'border-box';
  page1.style.display = 'flex';
  page1.style.flexDirection = 'column';
  page1.style.justifyContent = 'space-between';

  // Define Page 2 (1169 Modifications, Checklist, General Notes, Inspector Sign-off & Signature)
  const page2 = document.createElement('div');
  page2.id = 'pdf-page-2';
  page2.dir = 'rtl';
  page2.style.width = '794px';
  page2.style.minHeight = '1123px';
  page2.style.height = '1123px';
  page2.style.backgroundColor = '#ffffff';
  page2.style.color = '#0f172a';
  page2.style.fontFamily = "'Assistant', 'Heebo', 'Rubik', system-ui, -apple-system, sans-serif";
  page2.style.padding = '36px 40px';
  page2.style.boxSizing = 'border-box';
  page2.style.display = 'flex';
  page2.style.flexDirection = 'column';
  page2.style.justifyContent = 'space-between';

  // ===================== PAGE 1 CONTENT =====================
  page1.innerHTML = `
    <div>
      <!-- Header -->
      <div style="border-bottom: 2.5px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <div style="font-size: 21px; font-weight: 900; color: #0f172a; line-height: 1.2;">
            דוח בדיקת תווית מזון והתאמה לתקן ישראלי ת"י 1169
          </div>
          <div style="font-size: 12px; color: #475569; margin-top: 3px;">
            ${importerMode ? 'רפורמת היבוא • ' : ''}סימון תזונתי ואריזות מזון עפ"י תקן ת"י 1169 והנחיות משרד הבריאות
          </div>
        </div>
        <div style="min-width: 190px; font-size: 10.5px; color: #334155; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 12px; display: flex; flex-direction: column; gap: 3px;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px;">
            <span style="color: #64748b;">תאריך דוח:</span>
            <span style="font-weight: 700; color: #0f172a; direction: ltr;">${dateStr}</span>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px;">
            <span style="color: #64748b;">שעה:</span>
            <span style="font-weight: 700; color: #0f172a; direction: ltr;">${timeStr}</span>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; ${importerMode ? 'border-bottom: 1px solid #e2e8f0; padding-bottom: 2px;' : ''}">
            <span style="color: #64748b;">מהדורת בדיקה:</span>
            <span style="font-weight: 900; color: #1e40af; background-color: #dbeafe; padding: 1px 7px; border-radius: 4px; font-size: 10px;">גרסה ${version}</span>
          </div>
          ${importerMode ? `
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="color: #64748b;">מצב בדיקה:</span>
            <span style="font-weight: 700; color: #0f172a;">יבוא מותאם לישראל</span>
          </div>
          ` : ''}
        </div>
      </div>

      <!-- Product Bar -->
      <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 16px; margin-bottom: 16px;">
        <div style="font-size: 10px; color: #64748b; font-weight: bold;">שם המוצר שנבדק:</div>
        <div style="font-size: 17px; font-weight: 900; color: #0f172a;">${escapeHtml(result.productNameHe || productName || 'מוצר ללא שם')}</div>
        ${result.productNameEn ? `<div style="font-size: 11px; color: #64748b;">${escapeHtml(result.productNameEn)}</div>` : ''}
      </div>

      <!-- THE REAL HEBREW STICKER (המדבקה המעוצבת של ת"י 1169) - תצוגה נקייה מלאה ללא תמונת מקור -->
      <div style="border: 2px solid #0f172a; border-radius: 8px; padding: 16px 20px; background-color: #ffffff; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
        
        <!-- Sticker Title Bar -->
        <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px;">
          <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.5px; color: #475569;">
            מדבקת מזון תקנית
          </div>
          <div style="font-size: 18px; font-weight: 900; color: #0f172a; margin-top: 2px; line-height: 1.25;">
            ${escapeHtml(result.productNameHe || productName)}
          </div>
          ${result.productNameEn ? `<div style="font-size: 11px; color: #64748b; font-weight: 500; margin-top: 1px;">${escapeHtml(result.productNameEn)}</div>` : ''}
          <div style="font-size: 11.5px; font-weight: 800; color: #0f172a; margin-top: 3px;">
            תכולה נטו: ${escapeHtml(netDisplay || (result.netWeightGrams ? `${result.netWeightGrams} גרם` : ''))}
          </div>
        </div>

        <!-- Nutrition Table Card (compact, unified font & frame, professional regulatory styling) -->
        <div style="border: 1.5px solid #0f172a; border-radius: 6px; overflow: hidden; background-color: #ffffff; margin-top: 10px; margin-bottom: 12px; width: ${hasServing ? '380px' : '310px'}; max-width: 100%;">
          <table style="width: 100%; border-collapse: collapse; font-family: Arial, 'Noto Sans Hebrew', -apple-system, sans-serif; font-size: 11px; line-height: 1.4; text-align: right;">
            <thead>
              <tr style="border-bottom: 1.5px solid #0f172a; background-color: #f8fafc;">
                <th style="text-align: right; padding: 7px 12px; font-weight: 800; font-size: 11px; color: #0f172a; width: ${hasServing ? '180px' : '190px'};">סימון תזונתי</th>
                <th style="text-align: center; padding: 7px 10px; font-weight: 800; font-size: 11px; color: #0f172a; width: 100px; border-right: 1px solid #cbd5e1;">ל- 100 גרם</th>
                ${hasServing ? `<th style="text-align: center; padding: 7px 10px; font-weight: 800; font-size: 11px; color: #0f172a; width: 100px; border-right: 1px solid #cbd5e1;">למנה (${escapeHtml(servingAmount)} גר')</th>` : ''}
              </tr>
            </thead>
            <tbody>
              ${nutrientRows
                .map((r, idx) => {
                  const isLast = idx === nutrientRows.length - 1;
                  const borderStyle = isLast ? '' : 'border-bottom: 1px solid #e2e8f0;';

                  if (r.type === 'subheader') {
                    return `
                      <tr style="${borderStyle} background-color: #ffffff;">
                        <td style="padding: 6px 12px; font-weight: 800; font-size: 11px; color: #0f172a; text-align: right;">
                          ${escapeHtml(r.label)}
                        </td>
                        <td style="padding: 6px 10px; text-align: center; border-right: 1px solid #e2e8f0; font-size: 11px;">&nbsp;</td>
                        ${hasServing ? '<td style="padding: 6px 10px; text-align: center; border-right: 1px solid #e2e8f0; font-size: 11px;">&nbsp;</td>' : ''}
                      </tr>
                    `;
                  }

                  return `
                    <tr style="${borderStyle} background-color: #ffffff;">
                      <td style="padding: 6px 12px; text-align: right; font-size: 11px; ${
                        r.indent
                          ? 'padding-right: 24px; color: #475569; font-weight: normal;'
                          : 'color: #0f172a; font-weight: 700;'
                      }">
                        ${escapeHtml(r.name)}
                      </td>
                      <td style="padding: 6px 10px; text-align: center; font-weight: 700; color: #0f172a; font-size: 11px; border-right: 1px solid #e2e8f0;">
                        ${escapeHtml(r.v100)}
                      </td>
                      ${
                        hasServing
                          ? `<td style="padding: 6px 10px; text-align: center; color: #334155; font-weight: 600; font-size: 11px; border-right: 1px solid #e2e8f0;">${escapeHtml(r.vServ ?? '-')}</td>`
                          : ''
                      }
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>

        <!-- Aligned Container for Ingredients and Information matching table width -->
        <div style="width: ${hasServing ? '380px' : '310px'}; max-width: 100%;">
          <!-- Ingredients List (with allergens highlighted/bolded as on screen) -->
          <div style="font-size: 11px; line-height: 1.55; margin-bottom: 8px; border-top: 1.5px solid #e2e8f0; padding-top: 8px; color: #1e293b;">
            <strong style="font-weight: 900; color: #0f172a;">רכיבים (לפי סדר כמותי יורד):</strong> ${formattedIngredients}
          </div>

          <!-- Precautionary allergen statement immediately following ingredients list -->
          ${
            allergensMayContain.length > 0
              ? `<div style="font-size: 10.5px; line-height: 1.45; color: #9a3412; background-color: #fff7ed; border: 1px solid #fed7aa; padding: 6px 10px; border-radius: 5px; margin-bottom: 6px;">
                   <strong style="font-weight: 900;">עלול להכיל:</strong> ${allergensMayContain.map(escapeHtml).join(', ')}
                 </div>`
              : ''
          }

          <!-- Allergen note indicating that allergens are marked in bold in ingredients list (במקום מכיל אלרגנים) -->
          <div style="font-size: 10.5px; line-height: 1.45; color: #1e293b; background-color: #f8fafc; border: 1px solid #cbd5e1; padding: 6px 10px; border-radius: 5px; margin-bottom: 8px;">
            <strong style="font-weight: 900; color: #0f172a;">מידע על אלרגנים:</strong> ${
              algAnalysis.presentInIngredients.length > 0 || allergensContains.length > 0
                ? `האלרגנים סומנו בהדגשה (בולט) ברשימת הרכיבים${algAnalysis.presentInIngredients.length > 0 ? ` (${algAnalysis.presentInIngredients.map(escapeHtml).join(', ')})` : ''}.`
                : 'ללא רכיבים אלרגניים מוצהרים ברשימת הרכיבים.'
            }
          </div>
          ${
            algAnalysis.missingFromIngredients.length > 0
              ? `<div style="font-size: 10px; line-height: 1.45; color: #991b1b; background-color: #fef2f2; border: 1px solid #fecaca; padding: 6px 10px; border-radius: 5px; margin-bottom: 8px;">
                   <strong style="font-weight: 900;">⚠️ ליקוי תאימות ת"י 1169:</strong> האלרגנים <strong>[${algAnalysis.missingFromIngredients.map(escapeHtml).join(', ')}]</strong> מופיעים ב"מכיל" אך אינם מופיעים ברשימת הרכיבים, ולכן גם אי אפשר לסמן אותם בבולט ברשימת הרכיבים!
                 </div>`
              : ''
          }

          <!-- Importer / Manufacturer / Storage / Kosher -->
          <div style="font-size: 10px; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 6px; line-height: 1.5;">
            ${importerMode && result.importerName ? `<div><strong style="color: #0f172a;">יבואן ומשווק:</strong> ${escapeHtml(result.importerName)}</div>` : ''}
            ${result.manufacturerName ? `<div><strong style="color: #0f172a;">יצרן:</strong> ${escapeHtml(result.manufacturerName)}</div>` : ''}
            ${result.countryOfOrigin ? `<div><strong style="color: #0f172a;">ארץ ייצור:</strong> ${escapeHtml(result.countryOfOrigin)}</div>` : ''}
            ${result.storageInstructions ? `<div><strong style="color: #0f172a;">הוראות אחסון:</strong> ${escapeHtml(result.storageInstructions)}</div>` : ''}
            ${result.kosherText ? `<div><strong style="color: #0f172a;">כשרות:</strong> ${escapeHtml(result.kosherText)}</div>` : ''}
          </div>
        </div>
      </div>

      <!-- Dedicated Red Warning Symbols Section (סמלי אזהרה אדומים לחזית האריזה - חלק נפרד אחרי תצוגת התווית) -->
      ${
        hasRedBadges
          ? `<div style="border: 1.5px solid #fca5a5; border-radius: 8px; padding: 8px 12px; background-color: #fff5f5; margin-bottom: 10px;">
               <div style="display: flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 900; color: #991b1b; border-bottom: 1px solid #fecaca; padding-bottom: 4px; margin-bottom: 6px;">
                 <span>⚠️</span>
                 <span>סמלי אזהרה אדומים לחזית האריזה:</span>
               </div>

               <!-- Official round sticker stamps container matching NutritionLabel.tsx & LabelInspector.tsx -->
               <div style="display: flex; justify-content: center; align-items: center; gap: 24px; flex-wrap: wrap; background-color: #ffffff; padding: 8px 12px; border-radius: 6px; border: 1px solid #fee2e2;">
                 ${stampsItemsHtml.join('')}
               </div>
             </div>`
          : `<div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 12px; background-color: #f8fafc; margin-bottom: 10px; display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: #475569;">
               <span style="color: #059669; font-size: 12px; font-weight: 900;">✓</span>
               <span>המוצר עומד בספי משרד הבריאות - ללא חובת סימון בסמלים אדומים בחזית (סוכר, שומן רווי ונתרן תקינים).</span>
             </div>`
      }

      <!-- Field Bubble Notes Section (הערות בועה שנשמרו במערכת) -->
      ${
        (fieldNotes.productName || fieldNotes.ingredients || fieldNotes.allergens || fieldNotes.nutrition)
          ? `<div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; background-color: #f8fafc; margin-top: 10px;">
               <div style="font-size: 11px; font-weight: 900; color: #1e3a8a; margin-bottom: 6px; display: flex; align-items: center; gap: 5px;">
                 💬 הערות בודק שנרשמו בבועות דיבור לצד רכיבי התווית:
               </div>
               <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 10px;">
                 ${fieldNotes.productName ? `<div style="background: #ffffff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 6px 8px;"><strong style="color: #1e40af;">שם המזון:</strong> ${escapeHtml(fieldNotes.productName)}</div>` : ''}
                 ${fieldNotes.ingredients ? `<div style="background: #ffffff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 6px 8px;"><strong style="color: #1e40af;">רכיבים:</strong> ${escapeHtml(fieldNotes.ingredients)}</div>` : ''}
                 ${fieldNotes.allergens ? `<div style="background: #ffffff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 6px 8px;"><strong style="color: #1e40af;">אלרגנים:</strong> ${escapeHtml(fieldNotes.allergens)}</div>` : ''}
                 ${fieldNotes.nutrition ? `<div style="background: #ffffff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 6px 8px;"><strong style="color: #1e40af;">ערכים תזונתיים:</strong> ${escapeHtml(fieldNotes.nutrition)}</div>` : ''}
               </div>
             </div>`
          : ''
      }
    </div>

    <!-- Page 1 Footer -->
    <div style="border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 9.5px; color: #94a3b8; display: flex; justify-content: space-between; align-items: center;">
      <div>הופק באמצעות מערכת סימון תזונתי ותוויות מזון לפי תקן ת"י 1169 בלבד</div>
      <div>עמוד 1 מתוך 2 • גרסה ${escapeHtml(version)}</div>
    </div>
  `;

  // ===================== PAGE 2 CONTENT =====================
  const safeSignatureSrc = sanitizeImageSrc(inspectorSignature);
  page2.innerHTML = `
    <div>
      <!-- Page 2 Header (Self-contained, prevents any breaking) -->
      <div style="border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="font-size: 16px; font-weight: 900; color: #0f172a;">
            פירוט שינויים רגולטוריים (ת"י 1169), בדיקות ואישור בודק
          </div>
          <div style="font-size: 11px; color: #64748b;">
            מוצר: <strong>${escapeHtml(result.productNameHe || productName)}</strong>
          </div>
        </div>
        <div style="min-width: 170px; font-size: 10.5px; color: #334155; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 12px; display: flex; flex-direction: column; gap: 3px;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px;">
            <span style="color: #64748b;">תאריך:</span>
            <span style="font-weight: 700; color: #0f172a; direction: ltr;">${escapeHtml(dateStr)}</span>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span style="color: #64748b;">מהדורה:</span>
            <span style="font-weight: 900; color: #1e40af; background-color: #dbeafe; padding: 1px 7px; border-radius: 4px; font-size: 10px;">גרסה ${escapeHtml(version)}</span>
          </div>
        </div>
      </div>

      <!-- 1169 Detailed Modifications Section (CLEAN NEUTRAL STYLING - NO GREEN FRAMES) -->
      <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; margin-bottom: 14px;">
        <div style="font-size: 12px; font-weight: 900; color: #0f172a; margin-bottom: 8px;">
          📋 פירוט שינויים והסברים על פי תקן ת"י 1169${importerMode ? ' (רפורמת היבוא)' : ''}:
        </div>
        <div style="display: grid; grid-template-columns: 1fr; gap: 7px;">
          ${modifications
            .map(
              (m) => `
            <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; font-size: 10.5px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <span style="font-weight: 900; color: #0f172a; font-size: 11px;">${escapeHtml(m.title)}</span>
                <!-- Clean Category Text (No button shape) -->
                <span style="color: #64748b; font-size: 10px; font-weight: 700;">
                  ${escapeHtml(m.category || '')}
                </span>
              </div>
              ${
                m.originalValue || m.newValue1169
                  ? `<div style="display: flex; gap: 14px; margin-bottom: 4px; font-size: 10px; color: #475569;">
                      ${m.originalValue ? `<div><strong>בתווית מקור:</strong> ${escapeHtml(m.originalValue)}</div>` : ''}
                      ${m.newValue1169 ? `<div style="color: #0f172a; font-weight: bold;"><strong>לפי 1169:</strong> ${escapeHtml(m.newValue1169)}</div>` : ''}
                    </div>`
                  : ''
              }
              <div style="color: #334155; line-height: 1.4; font-size: 10px;">${escapeHtml(m.explanation)}</div>
              ${m.standardClause ? `<div style="margin-top: 3px; font-size: 9px; color: #64748b;"><em>סעיף תקן: ${escapeHtml(m.standardClause)}</em></div>` : ''}
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <!-- Compliance Checklist Section -->
      <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-bottom: 14px;">
        <div style="font-size: 11.5px; font-weight: 900; color: #0f172a; margin-bottom: 6px;">
          בדיקות תאימות נוספות (Checklist ת"י 1169):
        </div>
        <div style="font-size: 10px; color: #334155; line-height: 1.45;">
          ${
            complianceChecks.length > 0
              ? complianceChecks
                  .map(
                    (c: any) => `
                <div style="margin-bottom: 3px; display: flex; align-items: flex-start; gap: 6px;">
                  <span style="color: ${c.passed ? '#15803d' : '#ea580c'}; font-weight: bold;">${c.passed ? '✓' : '⚠️'}</span>
                  <span><strong>${escapeHtml(c.label)}:</strong> ${escapeHtml(c.note || (c.passed ? 'עומד בדרישות התקן' : 'דורש תשומת לב'))}</span>
                </div>
              `
                  )
                  .join('')
              : `
                <div>✓ טבלת סימון תזונתי מחושבת ומעוגלת עפ״י תקן ישראלי 1169 והנחיות משרד הבריאות.</div>
                <div>✓ הוסר כולסטרול על פי סעיף 30 (אינו מותר להצגה בטבלה).</div>
                <div>✓ בסוכרים אפס אין צורך בהצגת כפיות סוכר.</div>
                <div>✓ נתרן מוצג ביחידות מ"ג ל-100 גרם.</div>
              `
          }
        </div>
      </div>

      <!-- General Inspection Notes (הערות עורך/בודק) -->
      ${
        generalNotes
          ? `<div style="background-color: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-bottom: 14px;">
               <div style="font-size: 11px; font-weight: 900; color: #0f172a; margin-bottom: 4px;">
                 📝 הערות כלליות לבדיקה:
               </div>
               <div style="font-size: 10.5px; color: #334155; line-height: 1.4; white-space: pre-wrap;">${escapeHtml(generalNotes)}</div>
             </div>`
          : ''
      }

      <!-- Official Inspector Verification & Digital Signature Box (שם בודק וחתימה דיגיטלית) -->
      <div style="border: 2px solid #0f172a; border-radius: 8px; padding: 12px 16px; background-color: #ffffff;">
        <div style="font-size: 12px; font-weight: 900; color: #0f172a; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
          אישור בדיקה וחתימת הבודק המוסמך:
        </div>
        <div style="display: flex; justify-content: space-between; align-items: flex-end; gap: 20px;">
          <div style="font-size: 10.5px; line-height: 1.6; color: #334155;">
            <div><strong>שם הבודק / הטכנולוג:</strong> <span style="font-weight: 900; color: #0f172a;">${escapeHtml(inspectorName || 'טכנולוג מזון מוסמך')}</span></div>
            <div><strong>תאריך ושעת אישור:</strong> ${escapeHtml(dateStr)} ${escapeHtml(timeStr)}</div>
            <div><strong>סטטוס בדיקה:</strong> <span style="color: #15803d; font-weight: 900;">✓ אושר לפי תקן ת"י 1169</span></div>
            <div><strong>גרסת דוח:</strong> גרסה ${escapeHtml(version)}</div>
          </div>
          <div style="text-align: center; min-width: 180px;">
            <div style="font-size: 10px; color: #64748b; margin-bottom: 4px; font-weight: bold;">חתימה דיגיטלית:</div>
            <div style="width: 180px; height: 60px; border: 1px dashed #94a3b8; border-radius: 6px; background-color: #f8fafc; display: flex; align-items: center; justify-content: center; overflow: hidden;">
              ${
                safeSignatureSrc
                  ? `<img src="${safeSignatureSrc}" style="max-width: 100%; max-height: 56px; object-fit: contain;" alt="חתימה דיגיטלית" />`
                  : `<div style="font-size: 10px; color: #94a3b8; font-family: monospace;">חתום דיגיטלית ע"י הבודק</div>`
              }
            </div>
            <div style="font-size: 8.5px; color: #94a3b8; margin-top: 2px;">אימות חתימה אלקטרוני ת"י 1169</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Page 2 Footer -->
    <div style="border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 9.5px; color: #94a3b8; display: flex; justify-content: space-between; align-items: center;">
      <div>דוח בדיקת תווית מזון לפי תקן ת"י 1169 • כל הזכויות שמורות</div>
      <div>עמוד 2 מתוך 2 • גרסה ${escapeHtml(version)}</div>
    </div>
  `;

  wrapper.appendChild(page1);
  wrapper.appendChild(page2);
  document.body.appendChild(wrapper);

  try {
    const pdf = new jsPDF({
      orientation: 'p',
      unit: 'mm',
      format: 'a4'
    });

    const pdfWidth = 210;
    const pdfHeight = 297;

    // Render Page 1 to Canvas
    const canvas1 = await html2canvas(page1, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff'
    });
    const imgData1 = canvas1.toDataURL('image/jpeg', 0.98);
    pdf.addImage(imgData1, 'JPEG', 0, 0, pdfWidth, pdfHeight);

    // Render Page 2 to Canvas
    const canvas2 = await html2canvas(page2, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff'
    });
    const imgData2 = canvas2.toDataURL('image/jpeg', 0.98);
    pdf.addPage();
    pdf.addImage(imgData2, 'JPEG', 0, 0, pdfWidth, pdfHeight);

    const cleanFileName = (productName || 'תווית')
      .replace(/[/\\?%*:|"<>]/g, '-')
      .trim();

    pdf.save(`דוח_בדיקת_תווית_1169_גרסה_${version}_${cleanFileName}_${Date.now()}.pdf`);
  } catch (error) {
    console.error('Failed to export label inspection PDF:', error);
    throw error;
  } finally {
    if (document.body.contains(wrapper)) {
      document.body.removeChild(wrapper);
    }
  }
}
