import React from 'react';
import { Download } from 'lucide-react';
import { RecipeIngredient, SubIngredient, Food } from '../types';
import { LabelRequirement } from '../constants/labelingRequirements';
import { ALL_NUTRIENTS } from '../constants/nutrients';
import { formatAdditiveName, mergeIngredientsByOriginalName, getCleanLabelIngredientName, cleanParentheticalNotes } from './recipe-utils';
import {
  NutritionStandard,
  formatStandardNutrientValue,
  STANDARD_1169_ARABIC_LABELS,
  formatNutrientNameWithUnit,
  formatNutrientArabicUnit
} from './nutritionStandardUtils';
import {
  getAllergenKeywordsForContains,
  highlightAllergensInHtmlString,
} from './allergenUtils';

const formatSubIngredientsPlainSVG = (
  subs: SubIngredient[], 
  allergenUsageLocal?: any, 
  isIngInProdNameLocal?: (name: string) => boolean
): string => {
  if (!subs || subs.length === 0) return '';

  const validSubs = subs.filter(s => s.showOnLabel !== false);
  if (validSubs.length === 0) return '';

  const subAdditiveGroups: Record<string, SubIngredient[]> = {};
  const normalSubItems: { 
    text: string; 
    isAllergen: boolean; 
    weight: number; 
  }[] = [];

  validSubs.forEach(s => {
    const isAdditive = s.isAdditive || !!s.eNumber;
    if (isAdditive) {
      const role = s.technologicalRole || 'תוסף מזון';
      if (!subAdditiveGroups[role]) {
        subAdditiveGroups[role] = [];
      }
      subAdditiveGroups[role].push(s);
    } else {
      const isAllergen = allergenUsageLocal && Object.values(allergenUsageLocal).some((usage: any) => usage.contains?.has(s.nameHe));
      const qidPct = s.percentage !== undefined ? s.percentage : (s.weightPer100g !== undefined ? Math.round(s.weightPer100g) : 0);
      const needsQid = s.showQidOnLabel !== undefined ? s.showQidOnLabel : (isIngInProdNameLocal ? isIngInProdNameLocal(s.nameHe) : false);
      const qidValue = (needsQid && qidPct > 0) ? ` (${qidPct}%)` : '';
      
      let nestedSubText = '';
      if (s.subIngredients && s.subIngredients.length > 0) {
        nestedSubText = ` (${formatSubIngredientsPlainSVG(s.subIngredients, allergenUsageLocal, isIngInProdNameLocal)})`;
      }

      const cleanName = cleanParentheticalNotes(s.nameHe);
      normalSubItems.push({
        text: `${cleanName}${qidValue}${nestedSubText}`,
        isAllergen: !!isAllergen,
        weight: s.weight || s.weightPer100g || 0
      });
    }
  });

  const processedSubGroups: { text: string; weight: number; isAllergen: boolean }[] = [...normalSubItems];

  Object.entries(subAdditiveGroups).forEach(([role, group], idx) => {
    const names = group.map(s => formatAdditiveName(s.nameHe, s.eNumber)).join(', ');
    
    const isAnyAllergen = group.some(s => allergenUsageLocal && Object.values(allergenUsageLocal).some((usage: any) => usage.contains?.has(s.nameHe)));
    const combinedWeight = group.reduce((sum, s) => sum + (s.weight || s.weightPer100g || 0), 0);
    
    processedSubGroups.push({
      text: `${role} (${names})`,
      isAllergen: isAnyAllergen,
      weight: combinedWeight
    });
  });

  const sortedSubItems = processedSubGroups.sort((a, b) => b.weight - a.weight);
  return sortedSubItems.map(item => item.text).join(', ');
};

export interface SvgLabelGeneratorProps {
  standard?: NutritionStandard;
  flatDims: { width: number; height: number };
  recipeName: string;
  foodName?: string;
  showCommercialNameOnLabel?: boolean;
  showFoodNameOnLabel?: boolean;
  arabicName?: string;
  isArabicEnabled: boolean;
  netWeight?: number;
  totalWeight: number;
  isLiquid: boolean;
  packageNetWeightUnit?: 'g' | 'kg' | 'ml' | 'l';
  isPrintIngredientsEnabled: boolean;
  ingredients: RecipeIngredient[];
  foods?: Food[];
  isIngredientInProductName?: (name: string, currentName?: string, standardName?: string) => boolean;
  allergenUsage: any;
  containsAllergens: string[];
  mayContainAllergens: string[];
  allergens: any[];
  isPrintPreparationInstructionsEnabled: boolean;
  recipeDescription?: string;
  isPrintAllergensEnabled: boolean;
  isPrintLabelEnabled: boolean;
  allDisplayItems: any[];
  displayServingSizes: any[];
  getLabelValue: (req: LabelRequirement, weight: number) => string | null;
  fopSugarOverride: boolean | null;
  sysHighSugar: boolean;
  sugarSvgContent: string;
  satFatSvgContent: string;
  fopSodiumOverride: boolean | null;
  sysHighSodium: boolean;
  fopSatFatOverride: boolean | null;
  sysHighSatFat: boolean;
  fopGreenSelected: boolean;
  greenSvgContent: string;
  fopSugarScale?: number;
  fopSodiumScale?: number;
  fopSatFatScale?: number;
  fopGreenScale?: number;
  isPrintKosherEnabled: boolean;
  kosherCertifications?: string[];
  kosherType?: string;
  isPrintEntitiesEnabled: boolean;
  entities: any[];
  isPrintExpirationEnabled: boolean;
  productionDate?: string;
  isDateOmitedWithImprintText: boolean;
  bestBeforeDays?: number;
  useByDays?: number;
  shelfLifeAfterOpeningDays?: number;
  selectedDeclarations: string[];
  declarations: any[];
  shelfLifeAiRecommendation?: any;
  isPrintDeclarationsEnabled: boolean;
  svgRef: React.RefObject<SVGSVGElement | null>;
  handleDownloadSVG: () => void;
  handleDownloadVectorPDF?: () => void;
}

// Local helper definitions to guarantee zero external dependency coupling
const resolveLabelAllergenIds = (ids: string[], _recipeName?: string): string[] => {
  if (!ids) return [];
  const clean = ids.filter(Boolean).map(id => id.trim()).filter(id => id.length > 0);
  return Array.from(new Set(clean));
};

const getAllergenDisplayNameHe = (id: string, allergensList: any[]): string => {
  if (!id) return '';
  const item = allergensList?.find(a => a.id === id);
  return item?.nameHe || id;
};

const translateUnit = (unit: string) => {
  if (!unit) return '';
  const u = unit.toLowerCase();
  if (u === 'g') return "ג'";
  if (u === 'mg') return 'מ"ג';
  if (u === 'mcg' || u === 'ug') return 'מק"ג';
  if (u === 'kcal' || u === 'קק"ל' || u.includes('קילוג\'אול') || u.includes('קלוריות') || u.includes('kj')) return 'קלוריות';
  return unit;
};

export const renderSvgLabelFromProps = (props: SvgLabelGeneratorProps) => {
  const {
    standard = '1145',
    flatDims,
    recipeName,
    foodName,
    showCommercialNameOnLabel = true,
    showFoodNameOnLabel = true,
    arabicName,
    isArabicEnabled,
    netWeight,
    totalWeight,
    isLiquid,
    packageNetWeightUnit,
    isPrintIngredientsEnabled,
    ingredients,
    foods,
    isIngredientInProductName,
    allergenUsage,
    containsAllergens,
    mayContainAllergens,
    allergens,
    isPrintPreparationInstructionsEnabled,
    recipeDescription,
    isPrintAllergensEnabled,
    isPrintLabelEnabled,
    allDisplayItems,
    displayServingSizes,
    getLabelValue,
    fopSugarOverride,
    sysHighSugar,
    sugarSvgContent,
    satFatSvgContent,
    fopSodiumOverride,
    sysHighSodium,
    fopSatFatOverride,
    sysHighSatFat,
    fopGreenSelected,
    greenSvgContent,
    fopSugarScale,
    fopSodiumScale,
    fopSatFatScale,
    fopGreenScale,
    isPrintKosherEnabled,
    kosherCertifications,
    kosherType,
    isPrintEntitiesEnabled,
    entities,
    isPrintExpirationEnabled,
    productionDate,
    isDateOmitedWithImprintText,
    bestBeforeDays,
    useByDays,
    shelfLifeAfterOpeningDays,
    selectedDeclarations,
    declarations,
    shelfLifeAiRecommendation,
    isPrintDeclarationsEnabled,
    svgRef,
    handleDownloadSVG,
    handleDownloadVectorPDF,
  } = props;

  const widthMm = flatDims.width || 80;
  const heightMm = flatDims.height || 60;
  const scaleFactor = 7.5;
  const baseWidth = widthMm * scaleFactor;
  const targetLabelHeight = heightMm * scaleFactor;

  // Helper to render richly formatted SVG <text> elements with <tspan> handling HTML bold tags
  const renderFormattedTextLine = (
    line: string, 
    x: number, 
    y: number, 
    keyPrefix: string, 
    baseFontSize: string = "12.1", 
    alignment: "end" | "middle" | "start" = "end",
    fillColor: string = "#000000"
  ) => {
    const parts = line.split(/(<\/?strong>|<\/?b>)/gi);
    let isBold = false;
    const tspanElements: React.ReactNode[] = [];
    
    parts.forEach((part, index) => {
      if (part.toLowerCase() === '<strong>' || part.toLowerCase() === '<b>' || part.toLowerCase() === 'strong') {
        isBold = true;
      } else if (part.toLowerCase() === '</strong>' || part.toLowerCase() === '</b>') {
        isBold = false;
      } else if (part) {
        tspanElements.push(
          <tspan
            key={`${keyPrefix}-tspan-${index}`}
            fontWeight={isBold ? "700" : "400"}
            fill={fillColor}
          >
            {part}
          </tspan>
        );
      }
    });

    return (
      <text
        key={keyPrefix}
        x={x}
        y={y}
        textAnchor={alignment === "end" ? "end" : alignment === "middle" ? "middle" : "start"}
        fontSize={baseFontSize}
        direction="rtl"
        unicodeBidi="embed"
        style={{ direction: 'rtl' }}
      >
        {tspanElements}
      </text>
    );
  };

  const cleanSvgForEmbedding = (svgStr: string, width: number, height: number) => {
    if (!svgStr) return '';
    let cleaned = svgStr
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '')
      .replace(/width="[0-9%pxtem]+"|width='[0-9%pxtem]+'/g, `width="${width}"`)
      .replace(/height="[0-9%pxtem]+"|height='[0-9%pxtem]+'/g, `height="${height}"`);
    return cleaned;
  };

  // Sequential dynamic layout calculator that moves cursorY downwards without fixed elevations to make overlaps impossible
  const getLabelLayout = (scale: number) => {
    const sections: { id: string; y: number; height: number; element: React.ReactNode }[] = [];
    let cursorY = 25 * scale; // Initial padding margin
    
    const addSection = (id: string, height: number, element: React.ReactNode) => {
      const uniqueId = `section-${sections.length}-${id}`;
      sections.push({ id: uniqueId, y: cursorY, height, element });
      cursorY += height;
    };

    // Perfect wrap character layout estimator matching label boundary
    const localWrapText = (text: string, fontSize: number, paddingX: number = 48) => {
      const charWidth = fontSize * 0.55;
      const printableWidth = baseWidth - (paddingX * scale);
      const maxChars = Math.max(15, Math.floor(printableWidth / charWidth));
      
      const words = text.split(' ');
      const lines: string[] = [];
      let currentLine = '';
      
      for (const word of words) {
        const cleanWord = word.replace(/<\/?strong>|<\/?b>/gi, '');
        const cleanCurrentLine = currentLine.replace(/<\/?strong>|<\/?b>/gi, '');
        if ((cleanCurrentLine + ' ' + cleanWord).trim().length > maxChars) {
          if (currentLine) lines.push(currentLine.trim());
          currentLine = word;
        } else {
          currentLine = (currentLine + ' ' + word).trim();
        }
      }
      if (currentLine) lines.push(currentLine.trim());
      return lines;
    };

    // SECTION 1: Product Title & Net weight Information
    let titleBlockHeight = 0;
    const titleSize = 20 * scale;
    const subtitleSize = 14 * scale;
    let titleY = 0;
    let foodY = 0;

    const showCommercial = showCommercialNameOnLabel && !!recipeName;
    const showFood = showFoodNameOnLabel;

    if (showCommercial) {
      titleY = cursorY + titleBlockHeight + titleSize;
      titleBlockHeight += titleSize + 4 * scale;
    }

    if (showFood) {
      const isSub = showCommercial;
      const fSize = isSub ? subtitleSize : titleSize;
      foodY = cursorY + titleBlockHeight + fSize;
      titleBlockHeight += fSize + 5 * scale;
    }
    
    let arabSize = 13 * scale;
    let arabY = 0;
    if (isArabicEnabled && arabicName) {
      arabY = cursorY + titleBlockHeight + arabSize;
      titleBlockHeight += arabSize + 5 * scale;
    }
    
    const weightSize = 14 * scale;
    const weightY = cursorY + titleBlockHeight + weightSize;
    titleBlockHeight += weightSize + 15 * scale;
    
    const lineY = cursorY + titleBlockHeight;
    titleBlockHeight += 15 * scale;

    addSection('פרטי_מוצר_כותרת', titleBlockHeight, (
      <g key="title-block">
        {showCommercial && (
          <text x={baseWidth / 2} y={titleY} textAnchor="middle" fontSize={titleSize} fontWeight="700" fill="#000000" direction="rtl" style={{ direction: 'rtl' }}>
            {recipeName}
          </text>
        )}
        {showFood && foodName && (
          <text 
            x={baseWidth / 2} 
            y={foodY} 
            textAnchor="middle" 
            fontSize={showCommercial ? subtitleSize : titleSize} 
            fontWeight={showCommercial ? "600" : "700"} 
            fill={showCommercial ? "#292524" : "#000000"} 
            direction="rtl" 
            style={{ direction: 'rtl' }}
          >
            {foodName}
          </text>
        )}
        {isArabicEnabled && arabicName && (
          <text x={baseWidth / 2} y={arabY} textAnchor="middle" fontSize={arabSize} fontWeight="400" fill="#666666" direction="rtl" style={{ direction: 'rtl' }}>
            {arabicName}
          </text>
        )}
        {(() => {
          const activeUnit = isLiquid ? (packageNetWeightUnit === 'l' ? 'l' : 'ml') : (packageNetWeightUnit === 'kg' ? 'kg' : 'g');
          const rawVal = netWeight || totalWeight || 0;
          let formattedVal = '0';
          let unitHe = isLiquid ? 'מ"ל' : 'גרם';
          let unitAr = isLiquid ? 'مل' : 'غرام';

          if (isLiquid) {
            if (activeUnit === 'l') {
              formattedVal = parseFloat((rawVal / 1000).toFixed(3)).toString();
              unitHe = 'ליטר';
              unitAr = 'لتر';
            } else {
              formattedVal = Math.round(rawVal).toString();
              unitHe = 'מ"ל';
              unitAr = 'مل';
            }
          } else {
            if (activeUnit === 'kg') {
              formattedVal = parseFloat((rawVal / 1000).toFixed(3)).toString();
              unitHe = 'ק"ג';
              unitAr = 'كغم';
            } else {
              formattedVal = Math.round(rawVal).toString();
              unitHe = 'גרם';
              unitAr = 'غرام';
            }
          }

          return (
            <text x={baseWidth / 2} y={weightY} textAnchor="middle" fontSize={weightSize} fontWeight="700" fill="#333333" direction="rtl" style={{ direction: 'rtl' }}>
              {isArabicEnabled
                ? `תכולה נטו / الوزن الصافي: ${formattedVal} ${unitHe} / ${unitAr}`
                : `תכולה נטו: ${formattedVal} ${unitHe}`}
            </text>
          );
        })()}
        <line x1="24" y1={lineY} x2={baseWidth - 24} y2={lineY} stroke="#000000" strokeWidth="1.5" />
      </g>
    ));

    // SECTION 2: List of ingredients
    const showIngredients = isPrintIngredientsEnabled && ingredients && ingredients.length > 0;
    if (showIngredients) {
      const rawLabelIngredients = ingredients.filter(ing => ing.showOnLabel !== false);
      const labelIngredients = mergeIngredientsByOriginalName(rawLabelIngredients);
      if (labelIngredients.length > 0) {
        const processedGroups: any[] = [];
        const additiveGroups: Record<string, RecipeIngredient[]> = {};
        
        labelIngredients.forEach(ing => {
          if (ing.isAdditive) {
            const role = ing.technologicalRole || 'תוסף מזון';
            if (!additiveGroups[role]) additiveGroups[role] = [];
            additiveGroups[role].push(ing);
          } else {
            const namesToCheck = ing.originalNamesList && ing.originalNamesList.length > 0
              ? ing.originalNamesList
              : [ing.nameHe];
            const isAllergenCheck = allergenUsage && Object.values(allergenUsage).some((usage: any) => {
              return namesToCheck.some(name => usage.contains?.has(name));
            });
            const needsQid = isIngredientInProductName ? namesToCheck.some(name => isIngredientInProductName(name, undefined, ing.originalName)) : false;
            const qidBase = netWeight && netWeight > 0 ? netWeight : totalWeight;
            const qidPct = Math.round((ing.weight / (qidBase || 1)) * 100);
            const qidValue = needsQid ? ` (${qidPct}%)` : '';
            
            const cleanName = getCleanLabelIngredientName(ing, foods);
            let subText = '';
            if (!ing.labelDisplayDescription && ing.subIngredients && ing.subIngredients.length > 0) {
              subText = ` (${formatSubIngredientsPlainSVG(ing.subIngredients, allergenUsage, isIngredientInProductName)})`;
            }
            
            const displayLabelText = ing.labelDisplayDescription && ing.labelDisplayDescription.trim()
              ? `${cleanName}${ing.showQidOnLabel === true && !cleanName.includes(`${qidPct}%`) ? qidValue : ''}`
              : `${cleanName}${qidValue}${subText}`;

            processedGroups.push({
              text: displayLabelText,
              isAllergen: isAllergenCheck,
              weight: ing.weight,
              isServingScenario: !!ing.isServingScenario
            });
          }
        });
        
        Object.entries(additiveGroups).forEach(([role, group]) => {
          const names = group.map(ing => formatAdditiveName(ing.nameHe, ing.eNumber).trim()).join(', ');
          
          const isAnyAllergen = allergenUsage && group.some(ing => {
            const namesToCheck = ing.originalNamesList && ing.originalNamesList.length > 0
              ? ing.originalNamesList
              : [ing.nameHe];
            return Object.values(allergenUsage).some((usage: any) => {
              return namesToCheck.some(name => usage.contains?.has(name));
            });
          });
          const combinedWeight = group.reduce((sum, ing) => sum + ing.weight, 0);
          
          processedGroups.push({
            text: `${role} (${names})`,
            isAllergen: isAnyAllergen,
            weight: combinedWeight,
            isServingScenario: group.some(ing => ing.isServingScenario)
          });
        });
        
        const standardItems = processedGroups
          .filter(item => !item.isServingScenario)
          .sort((a, b) => b.weight - a.weight);

        const isStandard1169 = standard === '1169';
        const cleanContains = resolveLabelAllergenIds(containsAllergens || [], recipeName);
        const cleanMayContain = resolveLabelAllergenIds(mayContainAllergens || [], recipeName).filter(id => !cleanContains.includes(id));
        const allergenKeywordsForContains = isStandard1169
          ? getAllergenKeywordsForContains(cleanContains, allergens)
          : [];

        const standardSortedText = isStandard1169
          ? standardItems.map(item => highlightAllergensInHtmlString(item.text.trim(), allergenKeywordsForContains)).join(', ') + '.'
          : standardItems.map(item => item.text.trim()).join(', ') + '.';
        const ingredientsTextCombined = 'רכיבים: ' + standardSortedText;
        
        const ingredientsFontSize = 12 * scale;
        const ingredientsSpacing = 16 * scale;
        const ingredientsLines = localWrapText(ingredientsTextCombined, ingredientsFontSize);
        
        let ingHeight = 0;
        const lineElements = ingredientsLines.map((line, idx) => {
          const lY = cursorY + ingHeight + ingredientsFontSize;
          ingHeight += ingredientsSpacing;
          return renderFormattedTextLine(line, baseWidth - 24, lY, `ingredients-l-${idx}`, ingredientsFontSize.toFixed(1), "end");
        });
        ingHeight += 10 * scale; // spacing cushion below
        
        addSection('רכיבים', ingHeight, (
          <g key="ingredients-grid">
            {lineElements}
          </g>
        ));
      }
    }

    // SECTION 3: Preparation Instructions
    const showPrepInstructions = isPrintPreparationInstructionsEnabled && recipeDescription && recipeDescription.trim().length > 0;
    if (showPrepInstructions) {
      const prepInstructionsTextCombined = 'הוראות שימוש: ' + recipeDescription;
      const prepFontSize = 12 * scale;
      const prepSpacing = 16 * scale;
      const prepInstructionsLines = localWrapText(prepInstructionsTextCombined, prepFontSize);
      
      let prepHeight = 0;
      const lineElements = prepInstructionsLines.map((line, idx) => {
        const lY = cursorY + prepHeight + prepFontSize;
        prepHeight += prepSpacing;
        return renderFormattedTextLine(line, baseWidth - 24, lY, `prep-instructions-l-${idx}`, prepFontSize.toFixed(1), "end");
      });
      prepHeight += 10 * scale;
      addSection('הוראות_הכנה', prepHeight, (
        <g key="prep-grid">
          {lineElements}
        </g>
      ));
    }

    // SECTION 4: Allergens (Contains / May Contain)
    const showAllergens = isPrintAllergensEnabled && (containsAllergens || mayContainAllergens);
    if (showAllergens) {
      const cleanContains = resolveLabelAllergenIds(containsAllergens || [], recipeName);
      const cleanMayContain = resolveLabelAllergenIds(mayContainAllergens || [], recipeName).filter(id => !cleanContains.includes(id));
      const isStandard1169 = standard === '1169';

      if (isStandard1169) {
        // Under 1169: Only show allergen header and "עלול להכיל" if there are items in mayContain
        if (cleanMayContain.length > 0) {
          const getNames = (ids: string[]) => ids.map(id => getAllergenDisplayNameHe(id, allergens || [])).join(', ');
          const combinedAllergensText = 'מידע על אלרגנים: <strong>עלול להכיל: ' + getNames(cleanMayContain) + '</strong>';
          const allergenFontSize = 12 * scale;
          const allergenSpacing = 16 * scale;
          const allergenLines = localWrapText(combinedAllergensText, allergenFontSize);
          
          let algHeight = 0;
          const lineElements = allergenLines.map((line, idx) => {
            const lY = cursorY + algHeight + allergenFontSize;
            algHeight += allergenSpacing;
            return renderFormattedTextLine(line, baseWidth - 24, lY, `allergens-l-${idx}`, allergenFontSize.toFixed(1), "end", "#000000");
          });
          algHeight += 10 * scale;
          addSection('אלרגנים', algHeight, (
            <g key="allergens-grid-eu">
              {lineElements}
            </g>
          ));
        }
      } else {
        // Standard 1145
        if (cleanContains.length > 0 || cleanMayContain.length > 0) {
          const getNames = (ids: string[]) => ids.map(id => getAllergenDisplayNameHe(id, allergens || [])).join(', ');
          
          let arrText: string[] = [];
          if (cleanContains.length > 0) {
            arrText.push(`מכיל: ${getNames(cleanContains)}`);
          }
          if (cleanMayContain.length > 0) {
            arrText.push(`עלול להכיל: ${getNames(cleanMayContain)}`);
          }
          const localAllergenTextBody = arrText.join(' | ');
          const combinedAllergensText = 'מידע על אלרגנים: <strong>' + localAllergenTextBody + '</strong>';
          const allergenFontSize = 12 * scale;
          const allergenSpacing = 16 * scale;
          const allergenLines = localWrapText(combinedAllergensText, allergenFontSize);
          
          let algHeight = 0;
          const lineElements = allergenLines.map((line, idx) => {
            const lY = cursorY + algHeight + allergenFontSize;
            algHeight += allergenSpacing;
            return renderFormattedTextLine(line, baseWidth - 24, lY, `allergens-l-${idx}`, allergenFontSize.toFixed(1), "end", "#000000");
          });
          algHeight += 10 * scale;
          addSection('אלרגנים', algHeight, (
            <g key="allergens-grid-std">
              {lineElements}
            </g>
          ));
        }
      }
    }

    // SECTION 5: Thin separator before nutrition facts table
    const hasPreContent = showIngredients || showPrepInstructions || showAllergens;
    if (hasPreContent) {
      addSection('חוצץ_עליון', 15 * scale, (
        <line
          key="sep-pre-table"
          x1="24"
          y1={cursorY}
          x2={baseWidth - 24}
          y2={cursorY}
          stroke="#000000"
          strokeWidth="1.2"
        />
      ));
    }

    // SECTION 6: Nutrition labeling table
    const showTable = isPrintLabelEnabled;
    const activeDisplayRows = allDisplayItems.filter(req => getLabelValue(req as LabelRequirement, 100) !== null);
    if (showTable && activeDisplayRows.length > 0) {
      const tableLeft = 24 * scale;
      const tableRight = baseWidth - (24 * scale);
      const tableWidth = tableRight - tableLeft;
      const tableNutrientWidth = Math.floor(tableWidth * 0.55);
      const tableColsStartX = tableLeft + tableNutrientWidth;
      const tableColsWidth = tableRight - tableColsStartX;
      
      const displayServingSizesCount = displayServingSizes.length;
      const colWidth = tableColsWidth / (displayServingSizesCount || 1);
      
      const getColCenterX = (colIdx: number) => {
        return tableColsStartX + (colIdx * colWidth) + (colWidth / 2);
      };
      const getColEndX = (colIdx: number) => {
        return tableColsStartX + (colIdx * colWidth);
      };
      
      const tHeaderHeight = 35 * scale;
      const rowHeight = (isArabicEnabled ? 32 : 24) * scale;
      const tableTotalHeight = tHeaderHeight + activeDisplayRows.length * rowHeight;
      
      addSection('טבלת_סימון_תזונתי', tableTotalHeight + 20 * scale, (
        <g key="nutrition-facts-table-group">
          {/* Outer rect border */}
          <rect
            x={tableLeft}
            y={cursorY}
            width={tableWidth}
            height={tableTotalHeight}
            fill="#ffffff"
            stroke="#000000"
            strokeWidth="1.2"
            rx="6"
          />
          {/* Horizontal Header divider line */}
          <line
            x1={tableLeft}
            y1={cursorY + tHeaderHeight}
            x2={tableRight}
            y2={cursorY + tHeaderHeight}
            stroke="#000000"
            strokeWidth="1.2"
          />
          {/* Vertical primary separation line */}
          <line
            x1={tableColsStartX}
            y1={cursorY}
            x2={tableColsStartX}
            y2={cursorY + tableTotalHeight}
            stroke="#000000"
            strokeWidth="1.2"
          />
          {/* Vertical column dividers */}
          {displayServingSizes.map((_, idx) => {
            if (idx === 0) return null;
            const colX = getColEndX(idx);
            return (
              <line
                key={`table-col-divider-${idx}`}
                x1={colX}
                y1={cursorY}
                x2={colX}
                y2={cursorY + tableTotalHeight}
                stroke="#000000"
                strokeWidth="1.2"
              />
            );
          })}
          {/* Title column text identifier */}
          <text
            x={tableColsStartX - 12 * scale}
            y={cursorY + (tHeaderHeight / 2) + 4 * scale}
            textAnchor="end"
            fontSize={(13.2 * scale).toFixed(1)}
            fontWeight="700"
            fill="#000000"
            direction="rtl"
            style={{ direction: 'rtl' }}
          >
            {standard === '1169'
              ? (isArabicEnabled ? 'מידע תזונתי / المعلومات الغذائية' : 'מידע תזונתי')
              : (isArabicEnabled ? 'סימון תזונתי / القيمة الغذائية' : 'סימון תזונתי')}
          </text>
          {/* Serving Size titles */}
          {displayServingSizes.map((colItem, idx) => {
            const colX = getColCenterX(idx);
            return (
              <text
                key={`table-col-header-${idx}`}
                x={colX}
                y={cursorY + (tHeaderHeight / 2) + 4 * scale}
                textAnchor="middle"
                fontSize={(11.3 * scale).toFixed(1)}
                fontWeight="700"
                fill="#000000"
                direction="rtl"
                style={{ direction: 'rtl' }}
              >
                {colItem.label}
              </text>
            );
          })}
          {/* Structured Rows loop */}
          {activeDisplayRows.map((req, rIdx) => {
            const rowTopY = cursorY + tHeaderHeight + (rIdx * rowHeight);
            const rowMidY = rowTopY + (rowHeight / 2);
            
            const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
            const labelAr = STANDARD_1169_ARABIC_LABELS[req.item_he] || nutrient?.labelAr;
            const unitHe = translateUnit(req.unit);
            const labelHeStr = formatNutrientNameWithUnit(req.item_he, unitHe);
            const isChild = req.is_child;
            const isZebra = rIdx % 2 === 0;
            
            return (
              <g key={`table-row-${rIdx}`}>
                {isZebra && (
                  <rect
                    x={tableLeft + 0.5}
                    y={rowTopY}
                    width={tableWidth - 1}
                    height={rowHeight}
                    fill="#fafafa"
                  />
                )}
                {rIdx < activeDisplayRows.length - 1 && (
                  <line
                    x1={tableLeft}
                    y1={rowTopY + rowHeight}
                    x2={tableRight}
                    y2={rowTopY + rowHeight}
                    stroke={isChild ? "#e2e8f0" : "#a1a1aa"}
                    strokeWidth={isChild ? "0.5" : "1"}
                  />
                )}
                <text
                  x={tableColsStartX - (isChild ? 24 : 12) * scale}
                  y={rowMidY + (isArabicEnabled && labelAr ? -3 * scale : 4 * scale)}
                  textAnchor="end"
                  fontSize={(11.3 * scale).toFixed(1)}
                  fontWeight="400"
                  fill={isChild ? "#444444" : "#000000"}
                  direction="rtl"
                  style={{ direction: 'rtl' }}
                >
                  {isChild ? ` - ${labelHeStr}` : labelHeStr}
                </text>
                {isArabicEnabled && labelAr && (
                  <text
                    x={tableColsStartX - (isChild ? 24 : 12) * scale}
                    y={rowMidY + 8 * scale}
                    textAnchor="end"
                    fontSize={(8.5 * scale).toFixed(1)}
                    fontWeight="400"
                    fill="#666666"
                    direction="rtl"
                    style={{ direction: 'rtl' }}
                  >
                    {(() => {
                      const arUnit = formatNutrientArabicUnit(req.item_he, nutrient?.unitAr, unitHe);
                      const arUnitStr = arUnit ? ` ${arUnit}` : '';
                      return isChild ? ` - ${labelAr}${arUnitStr}` : `${labelAr}${arUnitStr}`;
                    })()}
                  </text>
                )}
                {displayServingSizes.map((colItem, cIdx) => {
                  let val = getLabelValue(req as LabelRequirement, colItem.size) || '-';
                  if (standard === '1169' && val !== '-') {
                    val = formatStandardNutrientValue('1169', req.item_he, val, isArabicEnabled) || val;
                  }
                  const isHighestWeightCol = colItem.size === 100 && colItem.isAutomatic;
                  const colX = getColCenterX(cIdx);
                  return (
                    <text
                      key={`table-cell-val-${rIdx}-${cIdx}`}
                      x={colX}
                      y={rowMidY + 4 * scale}
                      textAnchor="middle"
                      fontSize={(11.3 * scale).toFixed(1)}
                      fontWeight={isHighestWeightCol ? "700" : "400"}
                      fill="#000000"
                    >
                      {val}
                    </text>
                  );
                })}
              </g>
            );
          })}
        </g>
      ));
    }

    // SECTION 7: Health symbols stamps (Front Of Pack)
    const showSugar = fopSugarOverride !== null ? fopSugarOverride : sysHighSugar;
    const showSodium = fopSodiumOverride !== null ? fopSodiumOverride : sysHighSodium;
    const showSatFat = fopSatFatOverride !== null ? fopSatFatOverride : sysHighSatFat;
    const showGreen = fopGreenSelected;
    const hasStamps = showSugar || showSodium || showSatFat || showGreen;
    if (hasStamps) {
      const stampList: string[] = [];
      if (showSugar) stampList.push('sugar');
      if (showSodium) stampList.push('sodium');
      if (showSatFat) stampList.push('satFat');
      if (showGreen) stampList.push('green');
      
      const numStamps = stampList.length;
      
      // Calculate base size in mm based on Ministry of Health regulation:
      // Area = flat width * flat height / 100 in cm2
      const area = (widthMm * heightMm) / 100;
      let baseMm = 11;
      if (area > 320) baseMm = 25;
      else if (area > 120) baseMm = 20;
      else if (area > 20) baseMm = 15;
      
      const baseStampSize = baseMm * scaleFactor; // base size in SVG coordinates, where 1mm = 7.5 units
      
      // Dynamic scale calculations support displaying symbols by default at 100% size,
      // and obeying custom scales set by user sliders (which initialize to 1.0 = 100%).
      const getStampWidth = (type: string) => {
        let uScale = 1.0;
        if (type === 'sugar') uScale = fopSugarScale ?? 1.0;
        if (type === 'sodium') uScale = fopSodiumScale ?? 1.0;
        if (type === 'satFat') uScale = fopSatFatScale ?? 1.0;
        if (type === 'green') uScale = fopGreenScale ?? 1.0;
        return baseStampSize * scale * uScale;
      };
      
      const getStampHeight = (type: string) => {
        let uScale = 1.0;
        if (type === 'sugar') uScale = fopSugarScale ?? 1.0;
        if (type === 'sodium') uScale = fopSodiumScale ?? 1.0;
        if (type === 'satFat') uScale = fopSatFatScale ?? 1.0;
        if (type === 'green') uScale = fopGreenScale ?? 1.0;
        return baseStampSize * scale * uScale;
      };
      
      const stampGap = 15 * scale;
      
      // Calculate total dynamic-width sum of all stamps
      let totalStampsWidth = 0;
      stampList.forEach((stampType, idx) => {
        totalStampsWidth += getStampWidth(stampType);
        if (idx < numStamps - 1) {
          totalStampsWidth += stampGap;
        }
      });
      
      const startStampsX = (baseWidth - totalStampsWidth) / 2;
      
      // Calculate max height for correct layout flow (prevent overlapping / clipping on overflow)
      let maxStampHeight = baseStampSize * scale;
      stampList.forEach((stampType) => {
        const h = getStampHeight(stampType);
        if (h > maxStampHeight) maxStampHeight = h;
      });
      const sectionHeight = maxStampHeight + 12 * scale;
      
      let runningX = startStampsX;

      addSection('בולים_אדומים_ירוקים', sectionHeight, (
         <g key="fop-stamps-group">
          {stampList.map((stampType, idx) => {
            const currentStampWidth = getStampWidth(stampType);
            const currentStampHeight = getStampHeight(stampType);
            const stampX = runningX;
            runningX += currentStampWidth + stampGap;

            if (stampType === 'sugar') {
              return (
                <g 
                  key="stamp-sugar"
                  transform={`translate(${stampX}, ${cursorY})`}
                  dangerouslySetInnerHTML={{ __html: cleanSvgForEmbedding(sugarSvgContent, currentStampWidth, currentStampHeight) }}
                />
              );
            }
            if (stampType === 'sodium') {
              return (
                <svg key="stamp-sodium" x={stampX} y={cursorY} width={currentStampWidth} height={currentStampHeight} viewBox="0 0 100 100" style={{ direction: 'rtl' }}>
                  <circle cx="50" cy="50" r="46" fill="#e1251b" />
                  <circle cx="50" cy="50" r="28" fill="#ffffff" />
                  <path id={`sodium-path-top-${idx}`} d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
                  <path id={`sodium-path-bottom-${idx}`} d="M 88 50 A 38 38 0 0 1 12 50" fill="none" />
                  <text fill="#ffffff" fontSize="13" fontWeight="900" letterSpacing="0.5">
                    <textPath href={`#sodium-path-top-${idx}`} startOffset="50%" textAnchor="middle">נתרן</textPath>
                  </text>
                  <text fill="#ffffff" fontSize="10.5" fontWeight="900" letterSpacing="0.2">
                    <textPath href={`#sodium-path-bottom-${idx}`} startOffset="50%" textAnchor="middle">בכמות גבוהה</textPath>
                  </text>
                  <path d="M 42,42 L 46,42 Q 50,38 54,42 L 58,42 L 61,64 Q 61,67 58,67 L 42,67 Q 39,67 39,64 Z" fill="none" stroke="#e1251b" strokeWidth="2.5" />
                  <path d="M 44,42 C 44,38 56,38 56,42 Z" fill="#e1251b" />
                  <circle cx="47" cy="40" r="1.2" fill="#ffffff" />
                  <circle cx="50" cy="39" r="1.2" fill="#ffffff" />
                  <circle cx="53" cy="40" r="1.2" fill="#ffffff" />
                  <line x1="45" y1="46" x2="45" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
                  <line x1="50" y1="46" x2="50" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
                  <line x1="55" y1="46" x2="55" y2="63" stroke="#e1251b" strokeWidth="2" strokeLinecap="round" />
                </svg>
              );
            }
            if (stampType === 'satFat') {
              return (
                <g 
                  key="stamp-satfat"
                  transform={`translate(${stampX}, ${cursorY})`}
                  dangerouslySetInnerHTML={{ __html: cleanSvgForEmbedding(satFatSvgContent, currentStampWidth, currentStampHeight) }}
                />
              );
            }
            if (stampType === 'green') {
              if (greenSvgContent) {
                return (
                  <g 
                    key="stamp-green"
                    transform={`translate(${stampX}, ${cursorY})`}
                    dangerouslySetInnerHTML={{ __html: cleanSvgForEmbedding(greenSvgContent, currentStampWidth, currentStampHeight) }}
                  />
                );
              }
              return (
                <image
                  key="stamp-green-img"
                  href="/green_stamp.svg"
                  x={stampX}
                  y={cursorY}
                  width={currentStampWidth}
                  height={currentStampHeight}
                />
              );
            }
            return null;
          })}
        </g>
      ));
    }

    // SECTION 8: Kosher specifications
    const kosherKeywordsDef = ['כשר', 'חלבי', 'פרווה', 'בשרי', 'רבנות', 'בד"צ', 'חוג', 'השגחת', 'מהדרין'];
    const kosherDeclarations = (selectedDeclarations || [])
      .map(id => (declarations || []).find(d => d.id === id)?.text || id)
      .filter(text => kosherKeywordsDef.some(kw => text.includes(kw)));

    const showKosher = isPrintKosherEnabled && (
      (kosherCertifications && kosherCertifications.length > 0) || 
      !!kosherType || 
      kosherDeclarations.length > 0
    );
    if (showKosher) {
      let typeText = '';
      if (kosherType === 'parve') typeText = 'כשר פרווה';
      if (kosherType === 'dairy') typeText = 'כשר חלבי';
      if (kosherType === 'meat') typeText = 'כשר בשרי';
      
      let kosherTextCombined = typeText ? `כשרות: <strong>${typeText}</strong>` : 'כשרות:';
      const allCerts = [...(kosherCertifications || [])];
      kosherDeclarations.forEach(dec => {
        if (!allCerts.includes(dec)) {
          allCerts.push(dec);
        }
      });

      if (allCerts.length > 0) {
        if (typeText) {
          kosherTextCombined += ` (${allCerts.join(', ')})`;
        } else {
          kosherTextCombined += ` ${allCerts.join(', ')}`;
        }
      }
      
      const kosherFontSize = 11.3 * scale;
      const kosherSpacing = 16 * scale;
      const kosherLines = localWrapText(kosherTextCombined, kosherFontSize);
      
      let kshHeight = 0;
      const lineElements = kosherLines.map((line, idx) => {
        const lY = cursorY + kshHeight + kosherFontSize;
        kshHeight += kosherSpacing;
        return renderFormattedTextLine(line, baseWidth - 24, lY + 4 * scale, `kosher-l-${idx}`, kosherFontSize.toFixed(1), "end", "#047857");
      });
      kshHeight += 8 * scale;
      addSection('כשרות', kshHeight, (
        <g key="kosher-grid">
          {lineElements}
        </g>
      ));
    }

    // SECTION 9: Manufacturer and packers address list
    const showEntities = isPrintEntitiesEnabled && entities && entities.length > 0;
    if (showEntities) {
      const entityTexts: string[] = [];
      entities.forEach(e => {
        let typeLabel = '';
        switch (e.type) {
          case 'manufacturer': typeLabel = 'יצרן'; break;
          case 'marketer': typeLabel = 'משווק'; break;
          case 'importer': typeLabel = 'יבואן'; break;
          case 'packer': typeLabel = 'אורז'; break;
          case 'origin': typeLabel = 'ארץ ייצור'; break;
          default: typeLabel = 'מידע נוסף';
        }
        entityTexts.push(`${typeLabel}: ${e.name}${e.address ? `, ${e.address}` : ''}`);
      });
      const combinedEntitiesText = 'פרטי עסק: ' + entityTexts.join(' | ');
      const entityFontSize = 10.5 * scale;
      const entitySpacing = 16 * scale;
      const manufacturerLines = localWrapText(combinedEntitiesText, entityFontSize);
      
      let entityHeight = 0;
      const lineElements = manufacturerLines.map((line, idx) => {
        const lY = cursorY + entityHeight + entityFontSize;
        entityHeight += entitySpacing;
        return renderFormattedTextLine(line, baseWidth - 24, lY + 4 * scale, `entities-l-${idx}`, entityFontSize.toFixed(1), "end", "#475569");
      });
      entityHeight += 8 * scale;
      addSection('פרטי_יצרן_ועסק', entityHeight, (
        <g key="entities-grid">
          {lineElements}
        </g>
      ));
    }

    // SECTION 10: Shelf life storage and Expiration dates details
    const showExpiration = isPrintExpirationEnabled;
    if (showExpiration) {
      const realProdDateStr = (productionDate ? new Date(productionDate).toLocaleDateString('he-IL') : new Date().toLocaleDateString('he-IL'));
      const prodDateStr = isDateOmitedWithImprintText ? `התאריך מוטבע על גבי האריזה (${realProdDateStr})` : realProdDateStr;
      const prodDateObj = productionDate ? new Date(productionDate) : new Date();
      
      const addDays = (date: Date, days: number) => {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result.toLocaleDateString('he-IL');
      };
      
      let expText = '';
      if (isDateOmitedWithImprintText) {
        if (bestBeforeDays && bestBeforeDays > 0) {
          expText = `עדיף להשתמש לפני: <strong>התאריך מוטבע על גבי האריזה (${addDays(prodDateObj, bestBeforeDays)})</strong>`;
        } else {
          const formattedUseBy = (useByDays && useByDays > 0) ? addDays(prodDateObj, useByDays) : '____';
          expText = `לשימוש עד: <strong>התאריך מוטבע על גבי האריזה (${formattedUseBy})</strong>`;
        }
      } else if (useByDays && useByDays > 0) {
        expText = `לשימוש עד: <strong>${addDays(prodDateObj, useByDays)}</strong>`;
      } else if (bestBeforeDays && bestBeforeDays > 0) {
        expText = `עדיף להשתמש לפני: <strong>${addDays(prodDateObj, bestBeforeDays)}</strong>`;
      } else {
        expText = 'לשימוש עד: <strong>____</strong>';
      }
      
      let localExpLinesCombined = `תאריך ייצור: <strong>${prodDateStr}</strong> | ${expText}`;
      const shelfLifeKeywordsDef = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];
      let shelfLifeDeclarations = (selectedDeclarations || [])
        .map(id => (declarations || []).find(d => d.id === id)?.text || id)
        .filter(text => shelfLifeKeywordsDef.some(kw => text.includes(kw)));
        
      if (shelfLifeAfterOpeningDays && shelfLifeAfterOpeningDays > 0) {
        shelfLifeDeclarations.push(`מומלץ לצרוך בתוך ${shelfLifeAfterOpeningDays} ימים מהפתיחה`);
      }
      if (shelfLifeAiRecommendation?.recommended_declarations) {
        shelfLifeAiRecommendation.recommended_declarations.forEach((dec: string) => {
          if (!shelfLifeDeclarations.includes(dec)) shelfLifeDeclarations.push(dec);
        });
      }
      
      const uniqueDecs = Array.from(new Set(shelfLifeDeclarations));
      if (uniqueDecs.length > 0) {
        localExpLinesCombined += ` | תנאי אחסון: ${uniqueDecs.join(', ')}`;
      }
      
      const expFontSize = 11.3 * scale;
      const expSpacing = 16 * scale;
      const expirationLines = localWrapText(localExpLinesCombined, expFontSize);
      
      let expHeight = 0;
      const lineElements = expirationLines.map((line, idx) => {
        const lY = cursorY + expHeight + expFontSize;
        expHeight += expSpacing;
        return renderFormattedTextLine(line, baseWidth - 24, lY + 4 * scale, `expiration-l-${idx}`, expFontSize.toFixed(1), "end", "#222222");
      });
      expHeight += 8 * scale;
      addSection('פרטי_תוקף_ואחסון', expHeight, (
        <g key="expiration-grid">
          {lineElements}
        </g>
      ));
    }

    // SECTION 11: Separator line after businesses details
    const hasPostDetails = showKosher || showEntities || showExpiration;
    if (hasPostDetails) {
      addSection('חוצץ_תחתון', 15 * scale, (
        <line
          key="sep-post-details"
          x1="24"
          y1={cursorY}
          x2={baseWidth - 24}
          y2={cursorY}
          stroke="#000000"
          strokeWidth="1.2"
        />
      ));
    }

    // SECTION 12: Warning message items mapped to warning red box
    const showDeclarations = isPrintDeclarationsEnabled && selectedDeclarations && selectedDeclarations.length > 0;
    let localWarningList: string[] = [];
    let localOthersList: string[] = [];
    if (showDeclarations) {
      const warningKeywords = ['אזהרה', 'חנק', 'סכנה', 'تحذير'];
      const kosherKeywords = ['כשר', 'חלבי', 'פרווה', 'בשרי', 'רבנות', 'בד"צ', 'חוג', 'השגחת', 'מהדרין'];
      const shelfLifeKeywords = ['קירור', 'הקפאה', 'יבש', 'מוצל', 'פתיחה', 'תאריך', 'תוקף', 'אחסון', 'טמפרטורה', 'סגור'];
      
      selectedDeclarations.forEach(id => {
        const decl = declarations?.find(d => d.id === id);
        let text = decl?.text || id;
        if (text === 'אזהרה: סכנת חנק לילדים מתחת לגיל 5' || (text.includes("סכנת חנק") && !text.includes("خطر الاختناق"))) {
          text = `אזהרה: סכנת חנק לילדים מתחת לגיל 5 / تحذير: خطر الاختناق للأطفال دون سن 5 سنوات`;
        }
        
        if (warningKeywords.some(kw => text.includes(kw))) {
          localWarningList.push(text);
        } else if (!kosherKeywords.some(kw => text.includes(kw)) && !shelfLifeKeywords.some(kw => text.includes(kw))) {
          localOthersList.push(text);
        }
      });

      if (localWarningList.length > 0) {
        const padding = 12 * scale;
        const warningLineHeight = 16 * scale;
        const warningBoxHeight = (localWarningList.length * warningLineHeight) + (padding * 2) - 4 * scale;
        
        let wBoxTop = cursorY;
        let elementsList = localWarningList.map((text, idx) => {
          const lineY = wBoxTop + padding + (idx * warningLineHeight) + 10 * scale;
          const warningTextFormatted = `⚠️ אזהרה: ${text.startsWith('אזהרה:') || text.startsWith('אזהרה: ') ? text.replace(/^אזהרה:\s*/, '') : text}`;
          return renderFormattedTextLine(
            warningTextFormatted,
            baseWidth - 40 * scale,
            lineY,
            `warning-l-${idx}`,
            (11.3 * scale).toFixed(1),
            "end",
            "#b91c1c"
          );
        });
        
        addSection('קופסת_אזהרת_חנק_ובריאות', warningBoxHeight + 15 * scale, (
          <g key="warning-box-group">
            <rect
              x="24"
              y={wBoxTop}
              width={baseWidth - 48}
              height={warningBoxHeight}
              fill="#FFF7F7"
              stroke="#ef4444"
              strokeWidth="1.2"
              rx="6"
            />
            {elementsList}
          </g>
        ));
      }
    }

    // SECTION 13: General or non-warning declarations
    if (showDeclarations && localOthersList.length > 0) {
      const othersTextCombined = 'הצהרות נוספות: ' + localOthersList.join(', ');
      const otherFontSize = 11.3 * scale;
      const otherSpacing = 16 * scale;
      const otherLines = localWrapText(othersTextCombined, otherFontSize);
      
      let otherHeight = 0;
      const lineElements = otherLines.map((line, idx) => {
        const lY = cursorY + otherHeight + otherFontSize;
        otherHeight += otherSpacing;
        return renderFormattedTextLine(line, baseWidth - 24, lY, `other-l-${idx}`, otherFontSize.toFixed(1), "end", "#222222");
      });
      otherHeight += 10 * scale;
      addSection('הצהרות_נוספות', otherHeight, (
        <g key="others-grid">
          {lineElements}
        </g>
      ));
    }

    // SECTION 14: Legal statutory disclaimer footer
    const footerFontSize = 9.5 * scale;
    const fY = cursorY + 12 * scale;
    addSection('קרדיט_תחתית', 32 * scale, (
      <text
        key="footer-note"
        x={baseWidth / 2}
        y={fY}
        textAnchor="middle"
        fontSize={footerFontSize.toFixed(1)}
        fontWeight="400"
        fill="#999999"
        direction="rtl"
        style={{ direction: 'rtl' }}
      >
        {`* הערכים התזונתיים המוצהרים מחושבים אוטומטית בהתאמה ל${standard === '1169' ? 'תקן אירופי 1169' : 'ת"י 1145'}.`}
      </text>
    ));

    return {
      totalHeight: cursorY,
      sections
    };
  };

  // TWO-PASS OPTIMAL COMPRESSION FIT ENGINE (No overlaps, No clip-offs)
  const dryRun = getLabelLayout(1.0);
  let optimalScale = 1.0;
  
  // If layout exceeds the designated cardboard/sticker paper height, compute fine compression scaling ratio!
  if (dryRun.totalHeight > targetLabelHeight) {
    optimalScale = targetLabelHeight / dryRun.totalHeight;
    // Guarantee legibility and prevent microscopic text sizes
    if (optimalScale < 0.65) optimalScale = 0.65;
    console.log(`Auto-scale fit applied to prevent text overlaps: x${optimalScale.toFixed(2)}`);
  }

  const finalLayout = getLabelLayout(optimalScale);
  const finalDrawHeight = Math.max(targetLabelHeight, finalLayout.totalHeight);
  const svgHeight = finalDrawHeight;

  // Audit overlaps for checkOverlap compliance!
  const overlapCheckResult = (() => {
    const overlapsList: string[] = [];
    finalLayout.sections.forEach(sec => {
      if (sec.y + sec.height > targetLabelHeight) {
        overlapsList.push(`הקטע "${sec.id}" חורג מגבול המדבקה שהוגדר (${heightMm} מ"מ)`);
      }
    });
    return {
      hasOverlaps: overlapsList.length > 0,
      warnings: overlapsList
    };
  })();

  const rawSvg = (
    <svg
      ref={svgRef}
      width="100%"
      height="100%"
      viewBox={`0 0 ${baseWidth} ${finalDrawHeight}`}
      style={{ direction: 'rtl', overflow: 'visible', boxSizing: 'border-box' }}
    >
      {/* Background rounded border covering exactly the user defined dimension aspect ratio */}
      <rect
        x="2"
        y="2"
        width={baseWidth - 4}
        height={finalDrawHeight - 4}
        rx="12"
        fill="#ffffff"
        stroke="#000000"
        strokeWidth="3.5"
      />

      {/* Sequentially compiled and offset vector layout elements */}
      {finalLayout.sections.map((section, sIdx) => (
        <g key={`layout-sec-${section.id}-${sIdx}`}>
          {section.element}
        </g>
      ))}
    </svg>
  );

  const markup = (
    <div 
      className="relative border border-stone-200 bg-white rounded-3xl p-6 sm:p-8 flex flex-col items-center shadow-lg select-none"
      style={{
        width: `${baseWidth}px`,
        maxWidth: '100%',
        boxSizing: 'border-box'
      }}
    >
      {/* Resizable visual display container with warnings indicator if overlapping is validated */}
      {overlapCheckResult.hasOverlaps && (
        <div className="w-full mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs text-right font-black select-text" dir="rtl">
          ⚠️ אזהרת חריגת מימדים: התוכן שנוצר ארוך יותר מגובה המדבקה שהוגדר ({heightMm} מ"מ). קובץ ה-SVG הותאם באמצעות כיווץ (Auto-scale: {optimalScale.toFixed(2)}), מומלץ להגדיל את גובה האריזה או לצמצם תנאי תצוגה.
        </div>
      )}

      {/* Responsive, draggable/resizable visual display */}
      <div 
        className="w-full flex justify-center"
        style={{
          width: '100%',
          height: 'auto',
        }}
      >
        <div style={{ width: '100%', height: 'auto' }}>
          {rawSvg}
        </div>
      </div>

      {/* Live trigger to download optimized standalone file with millimeter metadata */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
        <button
          onClick={handleDownloadSVG}
          className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black text-xs sm:text-sm shadow-xl transition-all active:scale-95 duration-150 transform hover:-translate-y-0.5"
          title="הורדת קובץ SVG"
        >
          <Download className="w-4 h-4" />
          <span>שמור ושמור קובץ תמונה SVG 💾</span>
        </button>

        {handleDownloadVectorPDF && (
          <button
            onClick={handleDownloadVectorPDF}
            className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black text-xs sm:text-sm shadow-xl transition-all active:scale-95 duration-150 transform hover:-translate-y-0.5"
            title="יצוא PDF וקטורי מקורי בקנה מידה 100%"
          >
            <Download className="w-4 h-4" />
            <span>יצוא PDF וקטורי (100%) 📏</span>
          </button>
        )}
        
        <div className="text-stone-400 text-[10px] font-black uppercase tracking-wider">
          וקטור RTL דינמי ללא חפיפת טקסטים מותאם ל-Inkscape/Illustrator ולדפוס
        </div>
      </div>
    </div>
  );

  return { markup, rawSvg, svgHeight };
};
