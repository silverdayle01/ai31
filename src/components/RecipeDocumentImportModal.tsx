import React, { useState, useRef, useEffect } from 'react';
import { 
  FileUp, 
  FileText, 
  FileSpreadsheet, 
  Image as ImageIcon, 
  FileCode, 
  CheckCircle2, 
  AlertTriangle, 
  X, 
  Loader2, 
  Sparkles, 
  ArrowRight, 
  Info,
  Check,
  Percent,
  Layers,
  ChefHat,
  Tag,
  ShieldCheck,
  RefreshCw,
  Plus,
  Search,
  ClipboardPaste
} from 'lucide-react';
import { Food, AllergenMaster, Declaration, RecipeIngredient } from '../types';
import { smartSearch } from '../utils/food-search';
import { normalizeText, sanitizeFoodAliases, canonicalizeHebrewSpelling } from '../utils/search-engine';
import { getStandardCatalogName, resolveIngredientNameFromFood } from '../utils/recipe-utils';
import { authFetch } from '../utils/authFetch';

interface RecipeDocumentImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  foods: Food[];
  allergens: AllergenMaster[];
  declarations: Declaration[];
  initialMode?: 'file' | 'text';
  onAddNewIngredient?: (name?: string) => void;
  newlyCreatedIngredient?: Food | null;
  onClearNewlyCreatedIngredient?: () => void;
  onApplyRecipe: (importedData: {
    name: string;
    foodName: string;
    sku: string;
    totalWeight: number;
    packageNetWeight?: number;
    packageNetWeightUnit?: 'g' | 'kg' | 'ml' | 'l';
    ingredients: RecipeIngredient[];
    containsAllergens: string[];
    mayContainAllergens: string[];
    allergenExplanations: Record<string, { source: 'manual' | 'ai' | 'keyword' | 'ingredient' | 'environment'; explanation: string }>;
    selectedDeclarations: string[];
    kosherType?: 'parve' | 'dairy' | 'meat' | null;
    kosherCertification?: string;
    status?: 'draft' | 'active' | 'archived';
    autoSave?: boolean;
  }) => Promise<void> | void;
}

function extractRecipeFromPastedText(rawText: string, explicitRecipeName: string): {
  recipeName: string;
  ingredients: Array<{ nameHe: string; weightGrams: number; rawUnit?: string }>;
  totalBatchWeight: number;
} {
  const rawLines = (rawText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  // Expand lines that contain multiple semicolon-separated items or comma-separated ingredient+weight pairs
  const lines: string[] = [];
  rawLines.forEach(line => {
    if (line.includes(';')) {
      line.split(';').map(s => s.trim()).filter(Boolean).forEach(s => lines.push(s));
    } else if (line.includes(',')) {
      const parts = line.split(',').map(s => s.trim()).filter(Boolean);
      // Do NOT split if it's "פראלינה שקדים 50%, 100 גרם" where the second part is just a weight+unit!
      const secondPartIsOnlyWeight =
        parts.length === 2 &&
        /^\(?(\d+(?:[.,]\d+)?)\s*(?:גרם|גר'|גר״|גר|ג'|ג״|ג|ק"ג|ק״ג|קג|מ"ג|מ״ג|מג|מ"ל|מ״ל|מל|ליטר|ל'|ל״|kg|g|gr|mg|ml|l|%)?\)?$/i.test(parts[1]);
      // For comma-separated multiple ingredients on a single line, each part must contain a letter AND a weight number that isn't just an embedded "50%"
      const allPartsLookLikeIngWeight =
        !secondPartIsOnlyWeight &&
        parts.length > 1 &&
        parts.every(p => {
          const withoutPct = p.replace(/\d+(?:[.,]\d+)?\s*%/g, '').trim();
          return /[a-zA-Z\u0590-\u05FF]/.test(withoutPct) && /\d/.test(withoutPct);
        });
      if (allPartsLookLikeIngWeight) {
        parts.forEach(p => lines.push(p));
      } else {
        lines.push(line);
      }
    } else {
      lines.push(line);
    }
  });

  let detectedName = (explicitRecipeName || '').trim();
  const ingredients: Array<{ nameHe: string; weightGrams: number; rawUnit?: string }> = [];

  const normalizeWeightToGrams = (valStr: string, rawUnit?: string): number => {
    const num = parseFloat(valStr.replace(/,/g, '.'));
    if (isNaN(num) || num < 0) return 0;
    const u = (rawUnit || '').trim().toLowerCase().replace(/["״'׳.]/g, '');
    if (u === 'קג' || u === 'kg' || u === 'ליטר' || u === 'ל' || u === 'l') {
      return Number((num * 1000).toFixed(2));
    }
    if (u === 'מג' || u === 'mg') {
      return Number((num / 1000).toFixed(4));
    }
    return Number(num.toFixed(2));
  };

  const unitPattern = `(?:גרם|גר'|גר״|גר|ג'|ג״|ג|ק"ג|ק״ג|קג|מ"ג|מ״ג|מג|מ"ל|מ״ל|מל|ליטר|ל'|ל״|kg|g|gr|mg|ml|l|%)`;
  const explicitWeightUnitPattern = `(?:גרם|גר'|גר״|גר|ג'|ג״|ג|ק"ג|ק״ג|קג|מ"ג|מ״ג|מג|מ"ל|מ״ל|מל|ליטר|ל'|ל״|kg|g|gr|mg|ml|l)`;
  const trailingWeightRegex = new RegExp(
    `^(.*?)(?:[\\s\\t,:|–—\\-]+|\\s+)\\(?(\\d+(?:[.,]\\d+)?)\\s*(${unitPattern})?\\)?\\s*\\.?\\s*$`,
    'i'
  );
  const leadingWeightRegex = new RegExp(
    `^\\(?(\\d+(?:[.,]\\d+)?)\\s*(${unitPattern})?\\)?(?:[\\s\\t,:|–—\\-]+|\\s+)(.+?)\\s*$`,
    'i'
  );
  // Pattern when a table row has: Name (possibly with 50%) + Weight + Recipe Percentage (e.g. "פראלינה שקדים 50%  150  12.5%")
  const tableWeightAndPctRegex = new RegExp(
    `^(.*?)(?:[\\s\\t,:|–—\\-]+)\\(?(\\d+(?:[.,]\\d+)?)\\s*(${explicitWeightUnitPattern})?\\)?(?:[\\s\\t,:|–—\\-]+)\\(?\\d+(?:[.,]\\d+)?\\s*%\\)?\\s*$`,
    'i'
  );

  lines.forEach((rawLine, idx) => {
    // 1. Check explicit recipe name prefix (e.g. "שם מתכון: עוגת שוקולד" or "מתכון: ...")
    const namePrefixMatch = rawLine.match(/^(?:שם\s*ה?מתכון|מתכון|שם\s*ה?מוצר|מוצר)\s*[:\-–—]\s*(.+)$/i);
    if (namePrefixMatch) {
      if (!detectedName) {
        detectedName = namePrefixMatch[1].trim();
      }
      return;
    }

    // 2. Skip header or total lines
    if (/^(?:רכיבים|רשימת\s*ה?רכיבים|חומרי\s*גלם|שם\s*ה?רכיב(?:\s*[\|\t\-:]\s*משקל)?|סה"?כ.*|total.*)$/i.test(rawLine)) {
      return;
    }

    // Strip leading bullets or list indices like "1. קמח", "• קמח", "- קמח" (only when followed by a letter)
    const cleanLine = rawLine.replace(/^\s*(?:[•*▪▸\-–—]+\s*|\d+\s*[.)]\s+)(?=[a-zA-Z\u0590-\u05FF])/, '').trim();
    if (!cleanLine) return;

    // 2b. Check table row with BOTH weight and trailing recipe % (e.g. "פראלינה שקדים 50%  120  15%")
    const tableMatch = cleanLine.match(tableWeightAndPctRegex);
    if (tableMatch) {
      const candidateName = tableMatch[1].replace(/^[\s\t,:|–—\-]+|[\s\t,:|–—\-]+$/g, '').trim();
      const weightVal = normalizeWeightToGrams(tableMatch[2], tableMatch[3]);
      if (candidateName && /[a-zA-Z\u0590-\u05FF]/.test(candidateName) && weightVal > 0) {
        ingredients.push({
          nameHe: candidateName,
          weightGrams: weightVal,
          rawUnit: tableMatch[3] || 'גרם'
        });
        return;
      }
    }

    const startMatch = cleanLine.match(leadingWeightRegex);
    const endMatch = cleanLine.match(trailingWeightRegex);

    // If the line starts with a weight (e.g. "120 גרם פראלינה שקדים 50%" or "120 פראלינה שקדים 50%")
    // and ends with "50%", do NOT let trailingWeightRegex mistake "50%" for the weight!
    if (startMatch && endMatch && (endMatch[3] || '').trim() === '%') {
      const candidateName = startMatch[3].replace(/^[\s\t,:|–—\-]+|[\s\t,:|–—\-]+$/g, '').trim();
      const weightVal = normalizeWeightToGrams(startMatch[1], startMatch[2]);
      if (candidateName && /[a-zA-Z\u0590-\u05FF]/.test(candidateName) && weightVal > 0) {
        ingredients.push({
          nameHe: candidateName,
          weightGrams: weightVal,
          rawUnit: startMatch[2] || 'גרם'
        });
        return;
      }
    }

    // 3. Try matching weight at the END of the line: e.g., "קמח חיטה - 500 גרם" or "פראלינה שקדים 50% 120"
    if (endMatch) {
      const candidateName = endMatch[1].replace(/^[\s\t,:|–—\-]+|[\s\t,:|–—\-]+$/g, '').trim();
      const weightVal = normalizeWeightToGrams(endMatch[2], endMatch[3]);
      if (candidateName && /[a-zA-Z\u0590-\u05FF]/.test(candidateName) && weightVal > 0) {
        ingredients.push({
          nameHe: candidateName,
          weightGrams: weightVal,
          rawUnit: endMatch[3] || 'גרם'
        });
        return;
      }
    }

    // 4. Try matching weight at the START of the line: e.g., "500 גרם קמח חיטה" or "500 קמח חיטה"
    if (startMatch) {
      const candidateName = startMatch[3].replace(/^[\s\t,:|–—\-]+|[\s\t,:|–—\-]+$/g, '').trim();
      const weightVal = normalizeWeightToGrams(startMatch[1], startMatch[2]);
      if (candidateName && /[a-zA-Z\u0590-\u05FF]/.test(candidateName) && weightVal > 0) {
        ingredients.push({
          nameHe: candidateName,
          weightGrams: weightVal,
          rawUnit: startMatch[2] || 'גרם'
        });
        return;
      }
    }

    // 5. If this is the first non-empty line and has no weight number, treat it as the Recipe Name!
    if (idx === 0 && !detectedName && /[a-zA-Z\u0590-\u05FF]/.test(cleanLine)) {
      detectedName = cleanLine.replace(/^[:\-–—\s]+|[:\-–—\s]+$/g, '');
      return;
    }
  });

  const totalBatchWeight = Number(
    ingredients.reduce((sum, item) => sum + (item.weightGrams || 0), 0).toFixed(2)
  );

  return {
    recipeName: detectedName,
    ingredients,
    totalBatchWeight
  };
}

// Strict validation that two ingredient names refer to the exact same base raw material
// Prevents mismatches like "מים" (water) -> "מי קוקוס" (coconut water) or "חלב" -> "חלב סויה"
function isStrictSameRawMaterial(queryRaw: string, food: Food): { match: 'exact' | 'similar' | 'none'; score: number } {
  const qNorm = normalizeText(queryRaw || '');
  const qCanon = canonicalizeHebrewSpelling(qNorm);
  const fHe = normalizeText(food.nameHe || (food as any).name_he || '');
  const fHeCanon = canonicalizeHebrewSpelling(fHe);
  const fEn = normalizeText(food.nameEn || (food as any).name_en || '');
  const fOrig = normalizeText((food as any).originalName || (food as any).original_name || '');
  const fOrigCanon = canonicalizeHebrewSpelling(fOrig);
  const fManuf = normalizeText(food.manufacturerRawMaterialName || (food as any).manufacturer_raw_material_name || '');
  const fManufCanon = canonicalizeHebrewSpelling(fManuf);
  const fLabel = normalizeText(food.labelDisplayDescription || (food as any).label_display_description || '');
  const fLabelCanon = canonicalizeHebrewSpelling(fLabel);

  const aliasesHe = sanitizeFoodAliases(food.nameHe, food.aliases).map(a => normalizeText(a));
  const aliasesHeCanon = aliasesHe.map(a => canonicalizeHebrewSpelling(a));
  const aliasesEn = ((food.aliases as any)?.en || []).map((a: string) => normalizeText(a));

  if (!qNorm || (!fHe && !fEn && !fOrig && !fManuf)) return { match: 'none', score: 0 };

  // 1. Strict rule for pure water ("מים") FIRST — before any alias check!
  // "מים" ONLY matches pure drinking/tap/mineral/filtered water, NEVER "מי קוקוס", "מי ורדים", "מי לימון", "מי מלח", "מים בטעם..."
  if (qNorm === 'מים' || qNorm === 'water' || qNorm === 'מי שתייה' || qNorm === 'מי שתיה' || qNorm === 'מי ברז') {
    const forbiddenWaterTerms = [
      'קוקוס', 'ורדים', 'לימון', 'מלח', 'סוכר', 'טעם', 'בטעם', 'אפרסק', 'תפוח', 'ענבים',
      'פירות', 'ירקות', 'חומוס', 'גבינה', 'שקדים', 'סויה', 'אורז', 'שיבולת', 'שועל',
      'ערמוני', 'אגוז', 'זהר', 'הדרים', 'עגבניות', 'מלפפון', 'תירס', 'טונה', 'שימורים'
    ];
    if (forbiddenWaterTerms.some(term => fHe.includes(term))) {
      return { match: 'none', score: 0 };
    }
    if (fHe === qNorm || fHe === 'מים' || fEn === 'water') {
      return { match: 'exact', score: 100 };
    }
    if (
      fHe.startsWith('מים ') ||
      fHe.startsWith('מי ברז') ||
      fHe.startsWith('מי שתייה') ||
      fHe.startsWith('מי שתיה') ||
      fHe.startsWith('משקאות מים')
    ) {
      return { match: 'similar', score: 95 };
    }
    return { match: 'none', score: 0 };
  }

  // Conversely, if the DB item is pure "מים" and the document asks for "מי קוקוס" or "מי ורדים", do NOT match!
  if (fHe === 'מים' && qNorm !== 'מים' && !['מי שתייה', 'מי שתיה', 'מי ברז', 'מים מסוננים'].includes(qNorm)) {
    return { match: 'none', score: 0 };
  }

  // 2. Exact string match on primary names (including canonicalized Hebrew spelling like פראלינה === פרלינה and normalized 50%)
  if (
    fHe === qNorm ||
    fHeCanon === qCanon ||
    (fEn && fEn === qNorm) ||
    (fOrig && (fOrig === qNorm || fOrigCanon === qCanon)) ||
    (fManuf && (fManuf === qNorm || fManufCanon === qCanon)) ||
    (fLabel && (fLabel === qNorm || fLabelCanon === qCanon))
  ) {
    return { match: 'exact', score: 100 };
  }

  // Incompatible material modifier pairs: if one has a modifier that changes the raw material identity, reject!
  const materialConflictGroups: string[][] = [
    ['קוקוס', 'חיטה', 'תירס', 'תפוחי אדמה', 'תפוא', 'אורז', 'שקדים', 'סויה', 'שיבולת שועל', 'כוסמין', 'שיפון', 'שעורה', 'חומוס', 'עדשים', 'טפיוקה'],
    ['חמאה', 'מרגרינה', 'שמן', 'חמאת בוטנים', 'חמאת קקאו', 'חמאת שקדים', 'חמאת שומשום'],
    ['חלב בקר', 'חלב סויה', 'חלב קוקוס', 'חלב שקדים', 'חלב שיבולת שועל', 'חלב אורז'],
    ['קנולה', 'זית', 'חמניות', 'סויה', 'תירס', 'קוקוס', 'שומשום', 'דקלים', 'בוטנים', 'פשתן'],
    ['מלח שולחן', 'מלח שולחני', 'מלח לימון', 'מי מלח']
  ];

  for (const group of materialConflictGroups) {
    const qMatches = group.filter(term => qCanon.includes(term));
    const fMatches = group.filter(term => fHeCanon.includes(term));
    if (qMatches.length > 0 && fMatches.length > 0) {
      const hasCommon = qMatches.some(t => fMatches.includes(t));
      if (!hasCommon) {
        return { match: 'none', score: 0 };
      }
    }
  }

  // Prevent matching plant substitutes to dairy/animal base or vice versa (e.g., "חלב" vs "חלב סויה" / "קרם קוקוס")
  const plantModifiers = ['סויה', 'קוקוס', 'שקדים', 'שיבולת שועל', 'אורז', 'צמחי', 'טבעוני', 'בוטנים', 'קקאו', 'שומשום', 'לוז', 'קשיו'];
  if (qNorm === 'חלב' || qNorm === 'חמאה' || qNorm === 'שמנת' || qNorm === 'גבינה') {
    if (plantModifiers.some(pm => fHe.includes(pm))) {
      return { match: 'none', score: 0 };
    }
  }
  if (fHe === 'חלב' || fHe === 'חמאה' || fHe === 'שמנת' || fHe === 'גבינה') {
    if (plantModifiers.some(pm => qNorm.includes(pm))) {
      return { match: 'none', score: 0 };
    }
  }

  // Exact match on sanitized alias (after passing water and raw-material conflict checks above)
  if (aliasesHe.includes(qNorm) || aliasesHeCanon.includes(qCanon) || aliasesEn.includes(qNorm)) {
    return { match: 'similar', score: 95 };
  }

  // Check if all tokens match in any order (e.g. "פראלינה 50% שקדים" vs "פראלינה שקדים 50%")
  const qTokens = qCanon.split(' ').filter(t => t.length > 0);
  const candidateTargets = [fHeCanon, fOrigCanon, fManufCanon, ...aliasesHeCanon].filter(Boolean);

  for (const targetCanon of candidateTargets) {
    const fTokens = targetCanon.split(' ').filter(t => t.length > 0);
    if (qTokens.length > 0 && qTokens.length === fTokens.length && qTokens.every(qt => fTokens.includes(qt)) && fTokens.every(ft => qTokens.includes(ft))) {
      return { match: targetCanon === fHeCanon || targetCanon === fOrigCanon ? 'exact' : 'similar', score: 98 };
    }
  }

  // Helper to check if a token is a benign grade/form/concentration descriptor (including any percentage like 50%)
  const benignDescriptors = new Set([
    'לבן', 'לבנה', 'חום', 'כהה', 'בהיר', 'דק', 'גס', 'רגיל', 'מלא', 'טהור', 'מזוכך',
    'טרי', 'טריים', 'יבש', 'יבשים', 'טחון', 'טחונים', 'שלם', 'שלמים', 'קלוי', 'קלויים',
    'מגורר', 'מגוררת', 'פרוס', 'קצוץ', 'מעובד', 'מפוסטר', 'מעוקר', 'אורגני', 'טבעי',
    'שולחן', 'בישול', 'אפייה', 'לאפייה', 'חיטה', 'בקר', 'עוף', 'ביצה', 'ביצים',
    'מחית', 'ממרח', 'קרם'
  ]);
  const isBenignToken = (token: string): boolean => {
    if (benignDescriptors.has(token)) return true;
    // Any percentage descriptor (e.g. 50%, 70%, 38%, 3%, 82%, 100%)
    if (/^\d+(?:\.\d+)?%$/.test(token)) return true;
    return false;
  };

  let bestSimilarScore = 0;

  for (const targetCanon of candidateTargets) {
    const fTokens = targetCanon.split(' ').filter(t => t.length > 1);
    const qWords = qCanon.split(' ').filter(t => t.length > 1);
    if (qWords.length === 0 || fTokens.length === 0) continue;

    // Strip optional form prefix ('מחית', 'ממרח', 'קרם') ONLY when followed by 'פרלינה' or 'נוגט'
    const normalizeLeadTokens = (tokens: string[]): string[] => {
      if (tokens.length >= 2 && ['מחית', 'ממרח', 'קרם'].includes(tokens[0]) && ['פרלינה', 'נוגט'].includes(tokens[1])) {
        return tokens.slice(1);
      }
      return tokens;
    };

    const qEff = normalizeLeadTokens(qWords);
    const fEff = normalizeLeadTokens(fTokens);

    // Construct state prefixes in Hebrew where the SECOND word defines the actual raw material:
    const constructPrefixes = ['מי', 'מיץ', 'שמן', 'קמח', 'אבקת', 'תמצית', 'מחית', 'רסק', 'סירופ', 'חמאת', 'חלב', 'קרם', 'עמילן', 'גרגירי', 'זרעי', 'פתיתי', 'שבבי'];
    if (constructPrefixes.includes(qEff[0]) || constructPrefixes.includes(fEff[0])) {
      if (qEff[0] !== fEff[0]) {
        continue;
      }
      if (qEff.length >= 2 && fEff.length >= 2) {
        const qMat = qEff[1];
        const fMat = fEff[1];
        const isCanolaSynonym = (qMat === 'קנולה' && fMat === 'לפתית') || (qMat === 'לפתית' && fMat === 'קנולה');
        const isAlmondSingularPlural = (qMat === 'שקד' && fMat === 'שקדים') || (qMat === 'שקדים' && fMat === 'שקד');
        if (qMat !== fMat && !isCanolaSynonym && !isAlmondSingularPlural) {
          continue;
        }
      } else if (qEff.length !== fEff.length) {
        const extraTokens = qEff.length > fEff.length ? qEff.slice(1) : fEff.slice(1);
        const allExtraAreDefault = extraTokens.every(t => isBenignToken(t));
        if (!allExtraAreDefault) {
          continue;
        }
      }
    }

    // First effective token (head noun in Hebrew) MUST be identical for any similar match!
    if (qEff[0] !== fEff[0]) {
      continue;
    }

    const areTokensEquivalent = (a: string, b: string) =>
      a === b ||
      (a === 'שקד' && b === 'שקדים') ||
      (a === 'שקדים' && b === 'שקד') ||
      (a === 'אגוז' && b === 'אגוזים') ||
      (a === 'אגוזים' && b === 'אגוז') ||
      (a === 'קנולה' && b === 'לפתית') ||
      (a === 'לפתית' && b === 'קנולה');

    const unsharedInFood = fEff.slice(1).filter(ft => !qEff.some(qt => areTokensEquivalent(ft, qt)));
    const unsharedInQuery = qEff.slice(1).filter(qt => !fEff.some(ft => areTokensEquivalent(qt, ft)));

    const hasForeignFoodToken = unsharedInFood.some(t => !isBenignToken(t));
    const hasForeignQueryToken = unsharedInQuery.some(t => !isBenignToken(t));
    if (hasForeignFoodToken || hasForeignQueryToken) {
      continue;
    }

    const penalty = (unsharedInFood.length + unsharedInQuery.length) * 5;
    const score = Math.max(50, 88 - penalty);
    if (score > bestSimilarScore) {
      bestSimilarScore = score;
    }
  }

  if (bestSimilarScore > 0) {
    return { match: 'similar', score: bestSimilarScore };
  }

  return { match: 'none', score: 0 };
}

export const RecipeDocumentImportModal: React.FC<RecipeDocumentImportModalProps> = ({
  isOpen,
  onClose,
  foods,
  allergens,
  declarations,
  initialMode = 'file',
  onAddNewIngredient,
  newlyCreatedIngredient,
  onClearNewlyCreatedIngredient,
  onApplyRecipe
}) => {
  const [importMode, setImportMode] = useState<'file' | 'text'>(initialMode);
  const [pastedRecipeName, setPastedRecipeName] = useState('');
  const [pastedRecipeText, setPastedRecipeText] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [parsedResult, setParsedResult] = useState<any | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  // Interactive row states for replacing an ingredient from DB or creating a new ingredient
  const [replacingRowIdx, setReplacingRowIdx] = useState<number | null>(null);
  const [replaceSearchQuery, setReplaceSearchQuery] = useState<string>('');
  const [pendingCreateRowIdx, setPendingCreateRowIdx] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setImportMode(initialMode);
      setError(null);
    }
  }, [isOpen, initialMode]);

  const liveParsedTextSummary = React.useMemo(() => {
    return extractRecipeFromPastedText(pastedRecipeText, pastedRecipeName);
  }, [pastedRecipeText, pastedRecipeName]);

  const getSourceHebrew = (source: string | undefined): string => {
    if (!source) return 'אחר';
    const src = source.toLowerCase().trim();
    if (src === 'usda' || src.includes('ארה"ב')) return 'ארה"ב';
    if (src === 'isr' || src === 'il' || src.includes('ישראלי')) return 'ישראלי';
    if (src === 'user') return 'רכיב משתמש';
    return source;
  };

  // Build an enriched ingredient entry from a raw ingredient + chosen matchedFood (or undefined if missing)
  const buildEnrichedIngredient = (
    rawNameHe: string,
    weight: number,
    totalWeight: number,
    idx: number,
    matchedFood: Food | undefined,
    matchType: 'exact' | 'similar' | 'none',
    existingInstanceId?: string
  ) => {
    const pct = totalWeight > 0 ? Number(((weight / totalWeight) * 100).toFixed(1)) : 0;
    let finalNameHe = rawNameHe;
    let finalFoodId = '';

    if (matchType === 'exact' && matchedFood) {
      const { targetName } = resolveIngredientNameFromFood(matchedFood);
      finalNameHe = targetName || matchedFood.nameHe || rawNameHe;
      finalFoodId = matchedFood.id;
    } else if (matchType === 'similar' && matchedFood) {
      finalNameHe = `${rawNameHe} (דומה במאגר [${getSourceHebrew(matchedFood.source)}]: ${matchedFood.nameHe})`;
      finalFoodId = matchedFood.id;
    } else {
      finalNameHe = `${rawNameHe} (לא קיים במאגר)`;
      finalFoodId = `temp_missing_${idx}_${Date.now()}`;
    }

    const waterVal = matchedFood?.nutrients?.find(n => n.code === 'water_g')?.value || 0;

    return {
      instanceId: existingInstanceId || `ing-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
      foodId: finalFoodId,
      nameHe: finalNameHe,
      originalName: matchedFood?.originalName || (matchedFood as any)?.original_name || getStandardCatalogName(matchedFood?.nameHe || rawNameHe) || matchedFood?.nameHe || rawNameHe,
      labelDisplayDescription: matchedFood ? (matchedFood.labelDisplayDescription || matchedFood.originalName || (matchedFood as any)?.original_name || getStandardCatalogName(matchedFood.nameHe) || matchedFood.nameHe || '') : '',
      rawName: rawNameHe,
      weight,
      percentage: pct,
      nutrients: matchedFood?.nutrients || [],
      originalNutrients: matchedFood?.nutrients ? JSON.parse(JSON.stringify(matchedFood.nutrients)) : [],
      water_100g: waterVal,
      solids: weight * (1 - waterVal / 100),
      subIngredients: matchedFood?.subIngredients,
      showOnLabel: true,
      isAdditive: false,
      useConversion: false,
      containsAllergens: matchedFood?.containsAllergens ? [...matchedFood.containsAllergens] : [],
      mayContainAllergens: matchedFood?.mayContainAllergens ? [...matchedFood.mayContainAllergens] : [],
      foodDeclarations: matchedFood?.foodDeclarations ? [...matchedFood.foodDeclarations] : [],
      matchStatus: matchType,
      matchedFoodName: matchedFood?.nameHe,
      matchedFoodSource: matchedFood?.source,
      originalIndex: idx
    };
  };

  // When a user creates a new ingredient via the Food Modal and saves/closes it,
  // automatically link the newly created Food to the row they clicked "צור רכיב חדש" on (or any missing row with the same name)!
  useEffect(() => {
    if (newlyCreatedIngredient && parsedResult) {
      const cleanName = (str: string | undefined) =>
        (str || '').replace(/\s*\(לא קיים במאגר\)\s*/g, '').replace(/["'״׳]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
      const createdCleanName = cleanName(newlyCreatedIngredient.nameHe);

      setParsedResult((prev: any) => {
        if (!prev || !Array.isArray(prev.enrichedIngredients)) return prev;
        const totalW = prev.totalCalculatedWeight || 100;
        const updatedIngs = prev.enrichedIngredients.map((item: any, idx: number) => {
          const isTargetRow = idx === pendingCreateRowIdx;
          const isMissingNameMatch =
            (item.matchStatus === 'none' || String(item.foodId || '').startsWith('temp_missing_')) &&
            createdCleanName &&
            cleanName(item.rawName || item.originalName || item.nameHe) === createdCleanName;

          if (!isTargetRow && !isMissingNameMatch) return item;
          return buildEnrichedIngredient(
            newlyCreatedIngredient.nameHe || item.rawName,
            item.weight,
            totalW,
            idx,
            newlyCreatedIngredient,
            'exact',
            item.instanceId
          );
        });
        return {
          ...prev,
          enrichedIngredients: updatedIngs
        };
      });
      setPendingCreateRowIdx(null);
      onClearNewlyCreatedIngredient?.();
    }
  }, [newlyCreatedIngredient, parsedResult, pendingCreateRowIdx, onClearNewlyCreatedIngredient]);

  // Filtered foods for the inline replacement dropdown using the exact same smartSearch as מאגר רכיבים (מנהל רכיבים)
  const replacementCandidates = React.useMemo(() => {
    if (!isOpen || replacingRowIdx === null) return [];
    const q = replaceSearchQuery.trim();
    if (!q) return foods.slice(0, 40);
    const searchRes = smartSearch(q, foods);
    return searchRes.matches.map(m => m.food).slice(0, 50);
  }, [isOpen, foods, replacingRowIdx, replaceSearchQuery]);

  if (!isOpen) return null;

  const handleReplaceIngredientWithFood = (rowIndex: number, chosenFood: Food) => {
    if (!parsedResult) return;
    const totalW = parsedResult.totalCalculatedWeight || 100;
    const updatedIngs = parsedResult.enrichedIngredients.map((item: any, idx: number) => {
      if (idx !== rowIndex) return item;
      const isExact = (chosenFood.nameHe || '').trim().toLowerCase() === (item.rawName || '').trim().toLowerCase();
      return buildEnrichedIngredient(
        item.rawName,
        item.weight,
        totalW,
        idx,
        chosenFood,
        isExact ? 'exact' : 'similar',
        item.instanceId
      );
    });
    setParsedResult({
      ...parsedResult,
      enrichedIngredients: updatedIngs
    });
    setReplacingRowIdx(null);
    setReplaceSearchQuery('');
  };

  const handleMarkAsMissing = (rowIndex: number) => {
    if (!parsedResult) return;
    const totalW = parsedResult.totalCalculatedWeight || 100;
    const updatedIngs = parsedResult.enrichedIngredients.map((item: any, idx: number) => {
      if (idx !== rowIndex) return item;
      return buildEnrichedIngredient(
        item.rawName,
        item.weight,
        totalW,
        idx,
        undefined,
        'none',
        item.instanceId
      );
    });
    setParsedResult({
      ...parsedResult,
      enrichedIngredients: updatedIngs
    });
    setReplacingRowIdx(null);
    setReplaceSearchQuery('');
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const fileToOptimizedBase64 = (file: File): Promise<{ base64: string; mimeType: string }> => {
    return new Promise((resolve, reject) => {
      const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|bmp)$/i.test(file.name);
      if (!isImage || file.size < 350 * 1024) {
        const reader = new FileReader();
        reader.onload = () => resolve({ base64: reader.result as string, mimeType: file.type });
        reader.onerror = reject;
        reader.readAsDataURL(file);
        return;
      }

      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const maxDim = 1600;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve({ base64: canvas.toDataURL('image/jpeg', 0.85), mimeType: 'image/jpeg' });
        } else {
          const reader = new FileReader();
          reader.onload = () => resolve({ base64: reader.result as string, mimeType: file.type });
          reader.onerror = reject;
          reader.readAsDataURL(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        const reader = new FileReader();
        reader.onload = () => resolve({ base64: reader.result as string, mimeType: file.type });
        reader.onerror = reject;
        reader.readAsDataURL(file);
      };
      img.src = url;
    });
  };

  const processFile = async (file: File) => {
    setError(null);
    setSelectedFile(file);
    setIsLoading(true);
    setLoadingStage('קורא את המסמך וממיר נתונים...');

    try {
      const { base64: fileBase64, mimeType: finalMimeType } = await fileToOptimizedBase64(file);

      setLoadingStage('מחלץ נתוני מתכון, רכיבים וכמויות במהירות...');

      const res = await authFetch('/api/ai/parse-recipe-document', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fileBase64,
          fileName: file.name,
          mimeType: finalMimeType || file.type
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'שגיאה בניתוח מסמך המתכון');
      }

      const data = await res.json();
      if (!data.result) {
        throw new Error('לא התקבלו נתונים מפוענחים מהקובץ');
      }

      setLoadingStage('מבצע התאמות חכמות מול מאגר חומרי הגלם וחישובי אחוזים...');
      
      const enrichedResult = matchAndEnrichRecipeData(data.result, foods, allergens, declarations);
      setParsedResult(enrichedResult);

    } catch (err: any) {
      console.error('Error parsing recipe document:', err);
      setError(err.message || 'שגיאה בעיבוד המסמך. אנא ודא שהקובץ תקין ונסה שוב.');
    } finally {
      setIsLoading(false);
      setLoadingStage('');
    }
  };

  // Strict matching against foods db: only matches identical raw material
  const matchAndEnrichRecipeData = (
    rawResult: any,
    availableFoods: Food[],
    allAllergens: AllergenMaster[],
    allDeclarations: Declaration[]
  ) => {
    const rawIngs = rawResult.ingredients || [];
    let totalWeight = 0;

    rawIngs.forEach((ing: any) => {
      const w = Number(ing.weightGrams) || Number(ing.percentage) || 0;
      totalWeight += w;
    });

    if (totalWeight <= 0) {
      totalWeight = Number(rawResult.totalBatchWeight) || 100;
    }

    const enrichedIngs = rawIngs.map((ing: any, idx: number) => {
      const ingNameHe = (ing.nameHe || ing.name || '').trim();
      const rawDocName = (ing.name || ing.nameHe || '').trim();
      const weight = Number(ing.weightGrams) || Number(ing.percentage) || 1;

      let matchedFood: Food | undefined = undefined;
      let matchType: 'exact' | 'similar' | 'none' = 'none';

      // Build candidate query variants in priority order:
      // 1. Exact full name with percentages intact (e.g. "פראלינה שקדים 50%")
      // 2. Original document name if different from nameHe
      // 3. Name with parenthetical percentage removed
      // 4. Name with standalone percentage removed (in case DB item has no percentage)
      const cleanParenQuery = ingNameHe.replace(/\(\s*\d+(?:\.\d+)?\s*%\s*\)/g, '').trim();
      const noPctQuery = cleanParenQuery.replace(/\b\d+(?:\.\d+)?\s*%/g, '').replace(/\s+/g, ' ').trim();
      const queryVariants = Array.from(
        new Set([ingNameHe, rawDocName, cleanParenQuery, noPctQuery].filter(Boolean))
      );

      // Step 1: Check smartSearch candidates across query variants
      let bestSimilarFood: Food | undefined = undefined;
      let bestSimilarScore = 0;

      for (const qVar of queryVariants) {
        const searchRes = smartSearch(qVar, availableFoods);
        for (const candidate of searchRes.matches) {
          // Always test against the full ingNameHe first, then qVar
          const checkFull = isStrictSameRawMaterial(ingNameHe, candidate.food);
          const checkVar = checkFull.match !== 'none' ? checkFull : isStrictSameRawMaterial(qVar, candidate.food);

          if (checkVar.match === 'exact') {
            matchedFood = candidate.food;
            matchType = 'exact';
            break;
          } else if (checkVar.match === 'similar' && checkVar.score > bestSimilarScore) {
            bestSimilarFood = candidate.food;
            bestSimilarScore = checkVar.score;
          }
        }
        if (matchType === 'exact') break;
      }

      if (!matchedFood && bestSimilarFood) {
        matchedFood = bestSimilarFood;
        matchType = 'similar';
      }

      // Step 2: Direct scan across availableFoods if smartSearch didn't yield an exact match
      if (matchType !== 'exact') {
        for (const f of availableFoods) {
          for (const qVar of queryVariants) {
            const check = isStrictSameRawMaterial(qVar, f);
            if (check.match === 'exact') {
              matchedFood = f;
              matchType = 'exact';
              bestSimilarScore = 100;
              break;
            } else if (check.match === 'similar' && check.score > bestSimilarScore) {
              matchedFood = f;
              matchType = 'similar';
              bestSimilarScore = check.score;
            }
          }
          if (matchType === 'exact') break;
        }
      }

      return buildEnrichedIngredient(ingNameHe, weight, totalWeight, idx, matchedFood, matchType);
    });

    // Allergens enrichment
    const explicitContains: string[] = rawResult.allergens?.contains || [];
    const explicitMayContain: string[] = rawResult.allergens?.mayContain || [];
    const recommendedContains: any[] = rawResult.allergens?.recommendedContains || [];
    const recommendedMayContain: any[] = rawResult.allergens?.recommendedMayContain || [];

    const matchedAllergenIds: string[] = [];
    const matchedMayContainIds: string[] = [];
    const allergenNotesMap: Record<string, { source: any; explanation: string }> = {};

    // Also inherit allergens from matched database ingredients
    enrichedIngs.forEach((ing: any) => {
      if (Array.isArray(ing.containsAllergens)) {
        ing.containsAllergens.forEach((aId: string) => {
          if (aId && !matchedAllergenIds.includes(aId)) {
            matchedAllergenIds.push(aId);
          }
          if (aId && !allergenNotesMap[aId]) {
            allergenNotesMap[aId] = {
              source: 'ingredient',
              explanation: `מקור ברכיב מהמאגר: ${ing.nameHe || ing.rawName}`
            };
          }
        });
      }
      if (Array.isArray(ing.mayContainAllergens)) {
        ing.mayContainAllergens.forEach((aId: string) => {
          if (aId && !matchedMayContainIds.includes(aId) && !matchedAllergenIds.includes(aId)) {
            matchedMayContainIds.push(aId);
          }
        });
      }
    });

    explicitContains.forEach(name => {
      const nameStr = String(name || '').toLowerCase();
      if (!nameStr) return;
      const found = allAllergens.find(a => {
        const aHe = String(a.name_he || '').toLowerCase();
        return aHe && (aHe.includes(nameStr) || nameStr.includes(aHe));
      });
      if (found) {
        if (!matchedAllergenIds.includes(found.id)) matchedAllergenIds.push(found.id);
        allergenNotesMap[found.id] = {
          source: 'manual',
          explanation: `צוין במפורש במסמך המתכון: ${name}`
        };
      }
    });

    recommendedContains.forEach(rec => {
      const recAllergenStr = String(rec?.allergen || '').toLowerCase();
      if (!recAllergenStr) return;
      const found = allAllergens.find(a => {
        const aHe = String(a.name_he || '').toLowerCase();
        return aHe && (aHe.includes(recAllergenStr) || recAllergenStr.includes(aHe));
      });
      if (found) {
        if (!matchedAllergenIds.includes(found.id)) matchedAllergenIds.push(found.id);
        allergenNotesMap[found.id] = {
          source: 'ai',
          explanation: `המלצה בלבד - על בסיס רשימת הרכיבים: ${rec.reason || rec.allergen}`
        };
      }
    });

    const rawDeclarations = rawResult.declarations || [];
    const matchedDeclarationIds: string[] = [];
    rawDeclarations.forEach((d: any) => {
      const dText = String(d?.text || '').toLowerCase();
      if (!dText) return;
      const found = allDeclarations.find(decl => {
        const t = String(decl.text || (decl as any).text_he || '').toLowerCase();
        return t && (t.includes(dText) || dText.includes(t));
      });
      if (found && !matchedDeclarationIds.includes(found.id)) {
        matchedDeclarationIds.push(found.id);
      }
    });

    return {
      ...rawResult,
      enrichedIngredients: enrichedIngs,
      totalCalculatedWeight: totalWeight,
      finalAllergenIds: matchedAllergenIds,
      finalMayContainIds: matchedMayContainIds,
      finalAllergenNotes: allergenNotesMap,
      finalDeclarationIds: matchedDeclarationIds,
      explicitContains,
      explicitMayContain,
      recommendedContains,
      recommendedMayContain
    };
  };

  const handleProcessPastedText = async (directAutoSaveDraft: boolean = false) => {
    setError(null);
    if (!pastedRecipeText.trim() && !pastedRecipeName.trim()) {
      setError('אנא הדבק את שם המתכון, רשימת הרכיבים והמשקלים בחלון הטקסט.');
      return;
    }

    const finalRecipeName = liveParsedTextSummary.recipeName.trim();
    if (!finalRecipeName) {
      setError('לא זוהה שם מתכון. אנא הזן את שם המתכון בשדה שם המתכון או בשורה הראשונה.');
      return;
    }

    if (liveParsedTextSummary.ingredients.length === 0) {
      setError('לא זוהו רכיבים עם משקלים. אנא הדבק רשימת רכיבים ולצידם המשקלים (למשל: קמח חיטה 500 גרם).');
      return;
    }

    const rawResult = {
      recipeName: finalRecipeName,
      foodName: finalRecipeName,
      sku: 'לא קיים',
      isLiquid: false,
      packageNetWeight: liveParsedTextSummary.totalBatchWeight || 100,
      packageNetWeightUnit: 'g' as const,
      totalBatchWeight: liveParsedTextSummary.totalBatchWeight || 100,
      ingredients: liveParsedTextSummary.ingredients,
      allergens: {
        contains: [],
        mayContain: [],
        recommendedContains: [],
        recommendedMayContain: []
      },
      declarations: [],
      kosherType: null,
      kosherCertification: '',
      isFromPastedText: true
    };

    const enrichedResult = matchAndEnrichRecipeData(rawResult, foods, allergens, declarations);

    if (directAutoSaveDraft) {
      setIsApplying(true);
      try {
        await onApplyRecipe({
          name: enrichedResult.recipeName,
          foodName: enrichedResult.foodName || '',
          sku: enrichedResult.sku || 'לא קיים',
          totalWeight: enrichedResult.totalCalculatedWeight || 100,
          packageNetWeight: enrichedResult.packageNetWeight || 100,
          packageNetWeightUnit: enrichedResult.packageNetWeightUnit || 'g',
          ingredients: enrichedResult.enrichedIngredients || [],
          containsAllergens: enrichedResult.finalAllergenIds || [],
          mayContainAllergens: enrichedResult.finalMayContainIds || [],
          allergenExplanations: enrichedResult.finalAllergenNotes || {},
          selectedDeclarations: enrichedResult.finalDeclarationIds || [],
          kosherType: enrichedResult.kosherType || null,
          kosherCertification: enrichedResult.kosherCertification || '',
          status: 'draft',
          autoSave: true
        });
        onClose();
      } catch (err: any) {
        console.error('Error building draft recipe from pasted text:', err);
        setError(err.message || 'שגיאה בבניית המתכון');
      } finally {
        setIsApplying(false);
      }
    } else {
      setParsedResult(enrichedResult);
    }
  };

  const handleApply = async (autoSave: boolean = false) => {
    if (!parsedResult) return;
    setIsApplying(true);
    try {
      await onApplyRecipe({
        name: parsedResult.recipeName,
        foodName: parsedResult.foodName || '',
        sku: parsedResult.sku || 'לא קיים',
        totalWeight: parsedResult.totalCalculatedWeight || 100,
        packageNetWeight: parsedResult.packageNetWeight || 100,
        packageNetWeightUnit: parsedResult.packageNetWeightUnit || (parsedResult.isLiquid ? 'ml' : 'g'),
        ingredients: parsedResult.enrichedIngredients || [],
        containsAllergens: parsedResult.finalAllergenIds || [],
        mayContainAllergens: parsedResult.finalMayContainIds || [],
        allergenExplanations: parsedResult.finalAllergenNotes || {},
        selectedDeclarations: parsedResult.finalDeclarationIds || [],
        kosherType: parsedResult.kosherType || null,
        kosherCertification: parsedResult.kosherCertification || '',
        status: 'draft',
        autoSave
      });
      onClose();
    } catch (err: any) {
      console.error('Error applying imported recipe:', err);
      setError(err.message || 'שגיאה בהחלת המתכון');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120000] flex items-center justify-center p-3 sm:p-5 bg-stone-900/80 backdrop-blur-sm overflow-y-auto" dir="rtl">
      <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-emerald-700 via-emerald-800 to-teal-900 text-white flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shadow-xs">
              {importMode === 'text' ? (
                <ClipboardPaste className="w-5 h-5 text-emerald-200" />
              ) : (
                <FileUp className="w-5 h-5 text-emerald-200" />
              )}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                <span>
                  {importMode === 'text'
                    ? 'הדבקת מתכון (שם מתכון, רכיבים ומשקלים)'
                    : 'העלאת מתכון מתוך מסמך'}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 font-bold">
                  בנייה אוטומטית בטיוטה
                </span>
              </h2>
              <p className="text-xs text-emerald-100/90 font-medium">
                {importMode === 'text'
                  ? 'העתק והדבק את שם המתכון, רשימת הרכיבים והמשקלים לידם — והמערכת תבנה את המתכון במנהל המתכונים בסטטוס טיוטה'
                  : 'חילוץ אוטומטי של שמות, כמויות, אחוזים ל-100 גרם, אלרגנים והצהרות מקבצים שונים או מהדבקת טקסט'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="סגור חלון"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">

          {/* Mode Selector Tabs (File Upload vs Copy-Paste Text Window) */}
          {!parsedResult && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-1.5 bg-stone-100 rounded-2xl border border-stone-200/90">
              <button
                type="button"
                onClick={() => {
                  setImportMode('file');
                  setError(null);
                }}
                className={`py-2.5 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  importMode === 'file'
                    ? 'bg-white text-emerald-800 shadow-sm border border-emerald-200'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-white/50'
                }`}
              >
                <FileUp className="w-4 h-4 text-emerald-600" />
                <span>העלאת קובץ מסמך (PDF, Excel, Word, תמונה)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setImportMode('text');
                  setError(null);
                }}
                className={`py-2.5 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  importMode === 'text'
                    ? 'bg-white text-emerald-800 shadow-sm border border-emerald-200'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-white/50'
                }`}
              >
                <ClipboardPaste className="w-4 h-4 text-emerald-600" />
                <span>העתק והדבק מתכון (שם מתכון, רכיבים ומשקלים)</span>
              </button>
            </div>
          )}

          {/* FILE UPLOAD MODE */}
          {!parsedResult && importMode === 'file' && (
            <>
              {/* Supported Document Types Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-stone-50 rounded-2xl border border-stone-200/80 text-xs">
                <span className="font-bold text-stone-700 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>פורמטים נתמכים לחילוץ:</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-black flex items-center gap-1 text-[11px]">
                    <FileText className="w-3.5 h-3.5" /> PDF
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-black flex items-center gap-1 text-[11px]">
                    <FileSpreadsheet className="w-3.5 h-3.5" /> EXCEL (XLSX, XLS, CSV)
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-black flex items-center gap-1 text-[11px]">
                    <FileCode className="w-3.5 h-3.5" /> WORD (DOCX, DOC)
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 font-black flex items-center gap-1 text-[11px]">
                    <FileText className="w-3.5 h-3.5" /> TXT
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 font-black flex items-center gap-1 text-[11px]">
                    <ImageIcon className="w-3.5 h-3.5" /> תמונה (JPG, PNG, WEBP)
                  </span>
                </div>
              </div>

              {/* Dropzone & File Input */}
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`p-8 sm:p-12 rounded-3xl border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center text-center gap-4 cursor-pointer ${
                  dragActive
                    ? 'border-emerald-500 bg-emerald-50/50 scale-[1.01]'
                    : 'border-stone-300 hover:border-emerald-400 bg-stone-50/40 hover:bg-stone-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.xlsx,.xls,.csv,.docx,.doc,.txt,.png,.jpg,.jpeg,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-md">
                  <FileUp className="w-8 h-8" />
                </div>

                <div className="space-y-1">
                  <h3 className="text-base font-black text-stone-800">
                    גרור לכאן מסמך מתכון או לחץ לבחירת קובץ מהמחשב
                  </h3>
                  <p className="text-xs text-stone-500 max-w-md mx-auto">
                    המערכת תפענח את שם המוצר, מק&quot;ט, רכיבים, משקלים, אחוזים ל-100 גרם, אלרגנים והצהרות, ותנתב אותם לתוך 10 שלבי המתכון.
                  </p>
                </div>

                <div className="px-4 py-2 bg-white rounded-xl border border-stone-200 text-xs font-bold text-stone-700 shadow-2xs hover:bg-stone-50">
                  בחר קובץ מהמחשב
                </div>
              </div>
            </>
          )}

          {/* TEXT COPY-PASTE MODE */}
          {!parsedResult && importMode === 'text' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-xs sm:text-sm font-black text-emerald-950 flex items-center gap-1.5">
                    <ClipboardPaste className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>העתק והדבק שם מתכון, רשימת רכיבים ומשקלים</span>
                  </h4>
                  <p className="text-[11px] text-emerald-800 font-medium leading-relaxed">
                    הדבק את שם המתכון ואת רשימת הרכיבים והמשקלים (מ-Excel, Word, מייל או הודעה). השורה הראשונה ללא משקל תזוהה אוטומטית כשם המתכון, או שניתן להזין את שם המתכון בשדה הייעודי למטה. המתכון ייבנה במנהל המתכונים בסטטוס <span className="font-black underline">טיוטה</span>.
                  </p>
                </div>
                {(pastedRecipeText || pastedRecipeName) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPastedRecipeName('');
                      setPastedRecipeText('');
                      setError(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-600 hover:text-rose-600 hover:border-rose-200 text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    נקה הכל
                  </button>
                )}
              </div>

              {/* Explicit Recipe Name Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-black text-stone-800">
                  שם המתכון (אופציונלי אם השם מופיע בשורה הראשונה של הטקסט המודבק):
                </label>
                <input
                  type="text"
                  value={pastedRecipeName}
                  onChange={(e) => setPastedRecipeName(e.target.value)}
                  placeholder="לדוגמה: עוגיות שוקולד צ'יפס פריכות (או השאר ריק אם השם מופיע בשורה הראשונה למטה)"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-bold text-stone-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 focus:outline-none transition-all"
                />
              </div>

              {/* Textarea for Pasting Recipe Name + Ingredients + Weights */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black text-stone-800">
                    הדבק כאן את שם המתכון, רשימת הרכיבים והמשקלים לידם:
                  </label>
                  <span className="text-[11px] text-stone-500 font-medium">
                    תומך בגרם, ק&quot;ג, מ&quot;ל, ליטר או מספרים בלבד (ברירת מחדל: גרם)
                  </span>
                </div>
                <textarea
                  rows={8}
                  value={pastedRecipeText}
                  onChange={(e) => setPastedRecipeText(e.target.value)}
                  placeholder={`דוגמה להדבקה:\nעוגיות שוקולד צ'יפס\nקמח חיטה - 500 גרם\nסוכר לבן 200 גרם\nחמאה 180\nשוקולד מריר 150 גרם\nביצים 100 גרם\nתמצית וניל 5 גרם`}
                  className="w-full p-4 rounded-2xl border border-stone-300 bg-stone-50/40 focus:bg-white text-xs sm:text-sm font-bold text-stone-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 focus:outline-none transition-all leading-relaxed resize-y"
                />
              </div>

              {/* Live Detection Preview Bar */}
              {(pastedRecipeText.trim() || pastedRecipeName.trim()) && (
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ChefHat className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-stone-600">שם מתכון שזוהה:</span>
                      <span className="text-xs sm:text-sm font-black text-stone-900">
                        {liveParsedTextSummary.recipeName || 'טרם זוהה שם מתכון'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-bold">
                        סטטוס: טיוטה
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black">
                        {liveParsedTextSummary.ingredients.length} רכיבים זוהו
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-stone-200 text-stone-800 font-black">
                        סה&quot;כ משקל: {Math.round(liveParsedTextSummary.totalBatchWeight * 100) / 100} גרם
                      </span>
                    </div>
                  </div>

                  {liveParsedTextSummary.ingredients.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-stone-200/80 max-h-28 overflow-y-auto">
                      {liveParsedTextSummary.ingredients.map((item, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-bold text-stone-800 shadow-2xs"
                        >
                          <span className="text-stone-400">{idx + 1}.</span>
                          <span>{item.nameHe}</span>
                          <span className="text-emerald-700 font-black">({item.weightGrams} גרם)</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons for Pasted Text */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isApplying || liveParsedTextSummary.ingredients.length === 0}
                  onClick={() => handleProcessPastedText(false)}
                  className="px-4 py-2.5 rounded-xl bg-white border border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-black text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Search className="w-4 h-4" />
                  <span>בדוק והתאם רכיבים מול המאגר לפני בנייה</span>
                </button>

                <button
                  type="button"
                  disabled={isApplying || liveParsedTextSummary.ingredients.length === 0}
                  onClick={() => handleProcessPastedText(true)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition-all shadow-md hover:shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
                >
                  {isApplying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>בנה מתכון במנהל המתכונים (בסטטוס טיוטה)</span>
                  <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                </button>
              </div>
            </div>
          )}

          {/* Loading Animation with Progressive Feedback */}
          {isLoading && (
            <div className="p-8 rounded-3xl bg-emerald-50/60 border border-emerald-200 flex flex-col items-center justify-center text-center gap-4 animate-in fade-in">
              <Loader2 className="w-10 h-10 text-emerald-600 animate-spin" />
              <div className="space-y-1.5">
                <h4 className="text-sm font-black text-emerald-900">מעבד את מסמך המתכון...</h4>
                <p className="text-xs font-medium text-emerald-700">{loadingStage}</p>
              </div>
              <div className="w-48 h-1.5 bg-emerald-200 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-600 rounded-full animate-pulse w-3/4" />
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <div className="font-bold">שגיאה בעיבוד המתכון:</div>
                <div>{error}</div>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Parsed Result Preview */}
          {parsedResult && !isLoading && (
            <div className="space-y-6 animate-in fade-in">

              {/* Status Header Banner */}
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <h4 className="text-xs font-black text-emerald-900">
                      {parsedResult.isFromPastedText
                        ? 'המתכון פוענח בהצלחה מהטקסט שהודבק ומוכן לבנייה בסטטוס טיוטה'
                        : `המתכון חולץ בהצלחה מתוך הקובץ: ${selectedFile?.name || 'מסמך'}`}
                    </h4>
                    <p className="text-[11px] text-emerald-700">
                      ניתן להחליף כל רכיב ברכיב אחר מהמאגר או ליצור רכיב חדש עבור רכיבים שאינם קיימים במאגר לפני בניית המתכון בטיוטה
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setParsedResult(null);
                    setSelectedFile(null);
                    setReplacingRowIdx(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                >
                  {parsedResult.isFromPastedText ? 'חזור לעריכת הטקסט' : 'החלף קובץ'}
                </button>
              </div>

              {/* Recipe Meta Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* 1. Recipe Name */}
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-1">
                  <div className="text-[11px] font-bold text-stone-500 flex items-center gap-1">
                    <ChefHat className="w-3.5 h-3.5 text-emerald-600" />
                    <span>שם המתכון</span>
                  </div>
                  <div className="text-sm font-black text-stone-900 flex items-center gap-1.5 flex-wrap">
                    <span>{parsedResult.recipeName}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold border border-amber-200">
                      סטטוס: טיוטה
                    </span>
                  </div>
                </div>

                {/* 2. SKU / מק"ט */}
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-1">
                  <div className="text-[11px] font-bold text-stone-500 flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-blue-600" />
                    <span>מק&quot;ט מוצר (SKU)</span>
                  </div>
                  <div className="text-sm font-black text-stone-900">
                    {parsedResult.sku === 'לא קיים' ? (
                      <span className="text-stone-400 font-bold">לא קיים במסמך</span>
                    ) : (
                      <span className="text-blue-700">{parsedResult.sku}</span>
                    )}
                  </div>
                </div>

                {/* 3. Batch Total & Base 100g */}
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-1">
                  <div className="text-[11px] font-bold text-stone-500 flex items-center gap-1">
                    <Percent className="w-3.5 h-3.5 text-purple-600" />
                    <span>סך אצווה ובסיס 100 גרם</span>
                  </div>
                  <div className="text-sm font-black text-stone-900 flex items-center gap-2">
                    <span>{parsedResult.totalCalculatedWeight} גרם</span>
                    <span className="text-[11px] font-normal text-stone-500">
                      (חישוב מנורמל ל-100 גרם)
                    </span>
                  </div>
                </div>

              </div>

              {/* Ingredients Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-sm font-black text-stone-800 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-emerald-600" />
                    <span>רכיבי המתכון שחולצו והתאמתם למאגר ({parsedResult.enrichedIngredients?.length || 0})</span>
                  </h4>
                  <span className="text-[11px] text-stone-500 font-medium">
                    התאמה קפדנית לפי חומר גלם זהה בלבד • אפשרות להחלפת רכיב או יצירת רכיב חדש
                  </span>
                </div>

                <div className="border border-stone-200 rounded-2xl overflow-visible shadow-2xs">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-stone-100/80 text-stone-700 font-bold border-b border-stone-200">
                      <tr>
                        <th className="py-2.5 px-3 w-10">#</th>
                        <th className="py-2.5 px-3">שם רכיב במסמך</th>
                        <th className="py-2.5 px-3 text-center w-28">משקל (גרם)</th>
                        <th className="py-2.5 px-3 text-center w-24">אחוז (%)</th>
                        <th className="py-2.5 px-3">סטטוס במאגר חומרי הגלם</th>
                        <th className="py-2.5 px-3 text-left">פעולות (החלפה / יצירת רכיב חדש)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {parsedResult.enrichedIngredients?.map((ing: any, i: number) => (
                        <React.Fragment key={ing.instanceId || i}>
                          <tr className="hover:bg-stone-50/80 transition-colors">
                            <td className="py-2.5 px-3 font-bold text-stone-400">{i + 1}</td>
                            <td className="py-2.5 px-3 font-bold text-stone-900">
                              {ing.rawName || ing.nameHe}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-stone-800">
                              {ing.weight} גרם
                            </td>
                            <td className="py-2.5 px-3 text-center font-black text-emerald-700">
                              {ing.percentage}%
                            </td>
                            <td className="py-2.5 px-3">
                              {ing.matchStatus === 'exact' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                                  <Check className="w-3 h-3" />
                                  <span>קיים במאגר ({getSourceHebrew(ing.matchedFoodSource)}): {ing.matchedFoodName}</span>
                                </span>
                              ) : ing.matchStatus === 'similar' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[11px]">
                                  <Info className="w-3 h-3" />
                                  <span>דומה במאגר ({getSourceHebrew(ing.matchedFoodSource)}): {ing.matchedFoodName}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px] border border-amber-200">
                                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                                  <span>רכיב לא קיים במאגר</span>
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-left">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                {/* Replace from DB button (available for all rows) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (replacingRowIdx === i) {
                                      setReplacingRowIdx(null);
                                      setReplaceSearchQuery('');
                                    } else {
                                      setReplacingRowIdx(i);
                                      setReplaceSearchQuery(ing.rawName || '');
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1 cursor-pointer ${
                                    replacingRowIdx === i
                                      ? 'bg-stone-800 text-white border-stone-800'
                                      : 'bg-white hover:bg-stone-100 text-stone-700 border-stone-300'
                                  }`}
                                  title="בחר או החלף לרכיב אחר מתוך המאגר"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>{replacingRowIdx === i ? 'סגור בחירה' : 'החלף מרכיבי המאגר'}</span>
                                </button>

                                {/* Create New Ingredient button (highlighted for missing ingredients, available when onAddNewIngredient is provided) */}
                                {onAddNewIngredient && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPendingCreateRowIdx(i);
                                      onAddNewIngredient(ing.rawName || ing.nameHe);
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all flex items-center gap-1 cursor-pointer ${
                                      ing.matchStatus === 'none'
                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                    }`}
                                    title={`צור רכיב חדש במאגר על בסיס השם "${ing.rawName || ing.nameHe}"`}
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>צור רכיב חדש</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>

                          {/* Inline Drawer for Replacing Ingredient from Database */}
                          {replacingRowIdx === i && (
                            <tr className="bg-stone-50/90 border-b border-stone-200">
                              <td colSpan={6} className="p-3">
                                <div className="bg-white rounded-xl border border-stone-300 p-3 shadow-md space-y-2.5">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="text-xs font-black text-stone-800 flex items-center gap-1.5">
                                      <Search className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>בחירת רכיב מהמאגר עבור &quot;{ing.rawName}&quot;:</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {ing.matchStatus !== 'none' && (
                                        <button
                                          type="button"
                                          onClick={() => handleMarkAsMissing(i)}
                                          className="text-[11px] font-bold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-lg cursor-pointer"
                                        >
                                          סמן כ&quot;לא קיים במאגר&quot;
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReplacingRowIdx(null);
                                          setReplaceSearchQuery('');
                                        }}
                                        className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
                                      >
                                        <X className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="relative">
                                    <input
                                      type="text"
                                      value={replaceSearchQuery}
                                      onChange={(e) => setReplaceSearchQuery(e.target.value)}
                                      placeholder="הקלד לחיפוש חומר גלם במאגר..."
                                      className="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs font-bold text-stone-900 focus:border-emerald-600 focus:outline-none"
                                      autoFocus
                                    />
                                  </div>

                                  <div className="max-h-48 overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-lg">
                                    {replacementCandidates.length > 0 ? (
                                      replacementCandidates.map((cand) => (
                                        <button
                                          key={cand.id}
                                          type="button"
                                          onClick={() => handleReplaceIngredientWithFood(i, cand)}
                                          className="w-full text-right px-3 py-2 hover:bg-emerald-50 flex items-center justify-between text-xs transition-colors cursor-pointer"
                                        >
                                          <div className="flex items-center gap-2">
                                            <span className="font-bold text-stone-900">{cand.nameHe}</span>
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                                              {getSourceHebrew(cand.source)}
                                            </span>
                                            {cand.brand && (
                                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600">
                                                {cand.brand}
                                              </span>
                                            )}
                                            {cand.category && (
                                              <span className="text-[10px] text-stone-400">
                                                ({cand.category})
                                              </span>
                                            )}
                                          </div>
                                          <span className="text-[11px] font-bold text-emerald-700">
                                            בחר רכיב זה ←
                                          </span>
                                        </button>
                                      ))
                                    ) : (
                                      <div className="p-4 text-center text-stone-500 text-xs flex flex-col items-center gap-2">
                                        <span>לא נמצאו רכיבים תואמים במאגר עבור &quot;{replaceSearchQuery}&quot;</span>
                                        {onAddNewIngredient && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setPendingCreateRowIdx(i);
                                              setReplacingRowIdx(null);
                                              onAddNewIngredient(replaceSearchQuery.trim() || ing.rawName);
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                            <span>צור רכיב חדש בשם &quot;{replaceSearchQuery.trim() || ing.rawName}&quot;</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Allergens & Declarations Recommendation Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Allergens Card */}
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
                  <h4 className="text-xs font-black text-stone-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>אלרגנים שזוהו והמלצות סימון</span>
                  </h4>

                  {/* Explicit in doc */}
                  {parsedResult.explicitContains?.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-stone-500">הופיעו במפורש במסמך:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {parsedResult.explicitContains.map((all: string, idx: number) => (
                          <span key={`explicit-alg-${all}-${idx}`} className="px-2 py-0.5 rounded-md bg-stone-200 text-stone-800 font-bold text-[11px]">
                            {all}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recommendations */}
                  {parsedResult.recommendedContains?.length > 0 ? (
                    <div className="space-y-1 pt-1 border-t border-stone-200">
                      <span className="text-[10px] font-black text-amber-700">המלצות סימון על בסיס הרכיבים (המלצה בלבד):</span>
                      <div className="flex flex-wrap gap-1.5">
                        {parsedResult.recommendedContains.map((rec: any, idx: number) => (
                          <span 
                            key={`rec-alg-${rec.allergen || idx}-${idx}`} 
                            className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold text-[11px] border border-amber-200 flex items-center gap-1"
                            title={rec.reason}
                          >
                            <span>{rec.allergen}</span>
                            <span className="text-[9px] text-amber-700 font-normal">(המלצה בלבד)</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-stone-500">
                      {parsedResult.finalAllergenIds?.length > 0
                        ? `זוהו ${parsedResult.finalAllergenIds.length} אלרגנים מתוך רכיבי המאגר שהותאמו`
                        : 'לא זוהו אלרגנים מומלצים נוספים'}
                    </div>
                  )}
                </div>

                {/* Declarations Card */}
                <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
                  <h4 className="text-xs font-black text-stone-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>הצהרות רגולטוריות וכשרות</span>
                  </h4>

                  <div className="space-y-1.5">
                    {parsedResult.declarations?.length > 0 ? (
                      parsedResult.declarations.map((decl: any, idx: number) => (
                        <div key={`decl-${decl.text || idx}-${idx}`} className="flex items-center gap-2 text-xs">
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="font-bold text-stone-800">{decl.text}</span>
                          {decl.isRecommendation && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                              המלצה בלבד
                            </span>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="text-[11px] text-stone-500">
                        לא צוינו הצהרות ספציפיות במסמך
                      </div>
                    )}

                    {parsedResult.kosherType && (
                      <div className="pt-2 border-t border-stone-200 text-xs flex items-center gap-2">
                        <span className="font-bold text-stone-600">סוג כשרות:</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                          {parsedResult.kosherType === 'parve' ? 'פרווה' : parsedResult.kosherType === 'dairy' ? 'חלבי' : 'בשרי'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

              </div>

            </div>
          )}

        </div>

        {/* Modal Footer with Actions */}
        <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-stone-600 hover:text-stone-900 font-bold text-xs hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            ביטול
          </button>

          {parsedResult && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isApplying}
                onClick={() => handleApply(false)}
                className="px-4 py-2.5 rounded-xl bg-white border border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-black text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isApplying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                <span>טען למנהל המתכונים (בסטטוס טיוטה)</span>
              </button>

              <button
                type="button"
                disabled={isApplying}
                onClick={() => handleApply(true)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition-all shadow-md hover:shadow-lg flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
              >
                {isApplying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>בנה ושמור מתכון בסטטוס טיוטה</span>
                <ArrowRight className="w-3.5 h-3.5 rotate-180" />
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
