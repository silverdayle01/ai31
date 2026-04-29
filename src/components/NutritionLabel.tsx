import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, Plus, Info, ChevronDown, ChevronUp, Save, Clock, History, FileText, Maximize2, Minimize2, Printer, Settings2, Palette, Layers, ChevronLeft, LayoutGrid, ShieldAlert, Download, Loader2 } from 'lucide-react';
import { ALL_NUTRIENTS } from '../constants/nutrients';
import { NUTRITION_LABELING_REQUIREMENTS, LabelRequirement } from '../constants/labelingRequirements';
import { RecipeIngredient } from '../types';

interface PrinterPreset {
  id: string;
  name: string;
  width: string;
  height: string;
  dpi: number;
}

const PRINTER_PRESETS: PrinterPreset[] = [
  { id: 'zebra-large', name: 'Zebra / תקני (100x150mm)', width: '100mm', height: '150mm', dpi: 203 },
  { id: 'zebra-medium', name: 'Zebra / בינוני (50x100mm)', width: '50mm', height: '100mm', dpi: 203 },
  { id: 'brother-dk', name: 'Brother DK (29x90mm)', width: '29mm', height: '90mm', dpi: 300 },
  { id: 'dymo-large', name: 'Dymo Large (54x101mm)', width: '54.5mm', height: '101mm', dpi: 300 },
  { id: 'custom', name: 'הגדרה ידנית', width: '100mm', height: '150mm', dpi: 300 },
];

interface NutritionLabelProps {
  servingSizes: number[];
  onRemoveServing: (size: number) => void;
  selectedNutrients: Set<string>;
  getLabelValue: (req: LabelRequirement, weight: number) => string | null;
  onSaveVersion?: (title: string) => Promise<void>;
  labelVersions?: any[];
  onLoadVersion?: (version: any) => void;
  isArabicEnabledProp?: boolean;
  ingredients?: RecipeIngredient[];
  totalWeight?: number;
  isPrintIngredientsEnabled?: boolean;
  setIsPrintIngredientsEnabled?: (enabled: boolean) => void;
  isPrintLabelEnabled?: boolean;
  setIsPrintLabelEnabled?: (enabled: boolean) => void;
  isPrintAllergensEnabled?: boolean;
  setIsPrintAllergensEnabled?: (enabled: boolean) => void;
  isPrintDeclarationsEnabled?: boolean;
  setIsPrintDeclarationsEnabled?: (enabled: boolean) => void;
  allergenUsage?: Record<string, { contains: Set<string>, mayContain: Set<string> }>;
  containsAllergens?: string[];
  mayContainAllergens?: string[];
  allergens?: any[];
  selectedDeclarations?: string[];
  declarations?: any[];
  isIngredientInProductName?: (name: string) => boolean;
}

export const NutritionLabel: React.FC<NutritionLabelProps> = ({ 
  servingSizes, 
  onRemoveServing, 
  selectedNutrients, 
  getLabelValue,
  onSaveVersion,
  labelVersions = [],
  onLoadVersion,
  isArabicEnabledProp = false,
  ingredients = [],
  totalWeight = 0,
  isPrintIngredientsEnabled = true,
  setIsPrintIngredientsEnabled,
  isPrintLabelEnabled = true,
  setIsPrintLabelEnabled,
  isPrintAllergensEnabled = true,
  setIsPrintAllergensEnabled,
  isPrintDeclarationsEnabled = true,
  setIsPrintDeclarationsEnabled,
  allergenUsage = {},
  containsAllergens = [],
  mayContainAllergens = [],
  allergens = [],
  selectedDeclarations = [],
  declarations = [],
  isIngredientInProductName = (_name: string) => false
}) => {
  const [showExplanation, setShowExplanation] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [versionTitle, setVersionTitle] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isGuideZoomed, setIsGuideZoomed] = useState(false);
  const [isArabicEnabled, setIsArabicEnabled] = useState(isArabicEnabledProp);

  // Sync prop with local state if prop changes
  React.useEffect(() => {
    setIsArabicEnabled(isArabicEnabledProp);
  }, [isArabicEnabledProp]);
  
  // Printing States
  const [showPrintOptions, setShowPrintOptions] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<PrinterPreset>(PRINTER_PRESETS[0]);
  const [printQuantity, setPrintQuantity] = useState(1);
  const [printColor, setPrintColor] = useState<'bw' | 'color'>('bw');
  const [showBorder, setShowBorder] = useState(true);
  const printRef = useRef<HTMLDivElement>(null);

  const renderIngredientsList = (isForPrint: boolean = false) => {
    if (!isPrintIngredientsEnabled) return null;
    
    const labelIngredients = ingredients.filter(ing => ing.showOnLabel !== false);
    if (labelIngredients.length === 0) return null;

    // Process ingredients to group additives while preserving order by weight
    const processedGroups: { 
      id: string; 
      text: string; 
      isAllergen: boolean; 
      weight: number; 
      isAdditiveGroup: boolean;
      role?: string;
    }[] = [];

    const additiveGroups: Record<string, RecipeIngredient[]> = {};
    
    labelIngredients.forEach(ing => {
      if (ing.isAdditive) {
        const role = ing.technologicalRole || 'תוסף מזון';
        if (!additiveGroups[role]) {
          additiveGroups[role] = [];
        }
        additiveGroups[role].push(ing);
      } else {
        const isAllergen = Object.values(allergenUsage).some((usage: any) => usage.contains?.has(ing.nameHe));
        const needsQid = isIngredientInProductName(ing.nameHe);
        const qidValue = needsQid ? ` (${((ing.weight / (totalWeight || 1)) * 100).toFixed(1)}%)` : '';
        
        let subText = '';
        if (ing.subIngredients && ing.subIngredients.length > 0) {
          subText = ` (${ing.subIngredients.map(s => s.nameHe).join(', ')})`;
        }
        
        processedGroups.push({
          id: ing.instanceId,
          text: `${ing.nameHe}${qidValue}${subText}`,
          isAllergen,
          weight: ing.weight,
          isAdditiveGroup: false
        });
      }
    });

    // Add grouped additives as single entries
    Object.entries(additiveGroups).forEach(([role, group], idx) => {
      const names = group.map(ing => {
        const cleanName = ing.nameHe.includes(' - ') ? ing.nameHe.split(' - ')[1] : ing.nameHe;
        const eNum = ing.eNumber ? ` ${ing.eNumber}` : '';
        return `${cleanName}${eNum}`;
      }).join(', ');
      
      const isAnyAllergen = group.some(ing => Object.values(allergenUsage).some((usage: any) => usage.contains?.has(ing.nameHe)));
      const combinedWeight = group.reduce((sum, ing) => sum + ing.weight, 0);
      
      processedGroups.push({
        id: `additive-group-${idx}`,
        text: `${role} (${names})`,
        isAllergen: isAnyAllergen,
        weight: combinedWeight,
        isAdditiveGroup: true,
        role
      });
    });

    // Sort everything together by weight (descending)
    const displayItems = processedGroups.sort((a, b) => b.weight - a.weight);

    return (
      <div className={`mt-4 text-right ${isForPrint ? 'text-[8pt] border-t border-black pt-2' : 'text-xs border-t border-stone-200 pt-3'}`} style={{ direction: 'rtl' }}>
        <span className="font-bold">רכיבים: </span>
        {displayItems.map((item, idx) => (
          <React.Fragment key={item.id}>
            <span className={item.isAllergen ? 'font-bold' : ''}>
              {item.text}
            </span>
            {idx < displayItems.length - 1 ? ', ' : ''}
          </React.Fragment>
        ))}
      </div>
    );
  };
  
  const renderAllergensList = (isForPrint: boolean = false) => {
    if (!isPrintAllergensEnabled) return null;
    
    if (containsAllergens.length === 0 && mayContainAllergens.length === 0) return null;

    const getNames = (ids: string[]) => ids.map(id => allergens.find(a => a.id === id)?.name_he || id).join(', ');

    return (
      <div className={`mt-4 text-right space-y-2 ${isForPrint ? 'text-[8pt] border-t border-black pt-2' : 'text-xs border-t border-stone-200 pt-3'}`} style={{ direction: 'rtl' }}>
        <p className="font-bold">מידע על אלרגנים</p>
        <div className="space-y-0.5">
          {containsAllergens.length > 0 && (
            <p><span className="font-bold whitespace-nowrap">מכיל:</span> {getNames(containsAllergens)}</p>
          )}
          {mayContainAllergens.length > 0 && (
            <p><span className="font-bold whitespace-nowrap">עלול להכיל:</span> {getNames(mayContainAllergens)}</p>
          )}
        </div>
      </div>
    );
  };

  const renderDeclarationsList = (isForPrint: boolean = false) => {
    if (!isPrintDeclarationsEnabled || selectedDeclarations.length === 0) return null;

    const CHOKING_HAZARD_HE = 'אזהרה: סכנת חנק לילדים מתחת לגיל 5';
    const CHOKING_HAZARD_AR = 'تحذير: خطر الاختناق للأطفال دون سن 5 سنوات';

    const getDeclarationNames = (ids: string[]) => 
      ids.map(id => {
        const decl = declarations.find(d => d.id === id);
        const text = decl?.text || id;
        if (text === CHOKING_HAZARD_HE) {
          return `${text} / ${CHOKING_HAZARD_AR}`;
        }
        return text;
      }).join(', ');

    return (
      <div className={`mt-2 text-right ${isForPrint ? 'text-[8pt] pt-1' : 'text-xs pt-2'}`} style={{ direction: 'rtl' }}>
        <p className="font-bold">הצהרות:</p>
        <p>{getDeclarationNames(selectedDeclarations)}</p>
      </div>
    );
  };

  const requirements = NUTRITION_LABELING_REQUIREMENTS
    .filter(req => selectedNutrients.has(req.item_he))
    .sort((a, b) => a.priority - b.priority);

  const extraNutrients = Array.from(selectedNutrients)
    .filter(name => !NUTRITION_LABELING_REQUIREMENTS.some(r => r.item_he === name))
    .map(name => {
      const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === name);
      return {
        item_he: name,
        unit: nutrient?.unitHe || '',
        is_child: false,
        priority: 99
      };
    });

  const allDisplayItems = [...requirements, ...extraNutrients];

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;

    // Create a temporary iframe for printing to maintain styles and quantity
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const quantityHTML = Array(printQuantity).fill(0).map(() => `
      <div class="print-page">
        ${printContent.innerHTML}
      </div>
    `).join('');

    doc.open();
    doc.write(`
      <html>
        <head>
          <title>הדפסת מדבקות</title>
          <style>
            @page {
              size: ${selectedPreset.width} ${selectedPreset.height};
              margin: 0;
            }
            body {
              margin: 0;
              padding: 0;
              background: white;
              direction: rtl;
              font-family: Arial, sans-serif;
            }
            .print-page {
              width: ${selectedPreset.width};
              height: ${selectedPreset.height};
              overflow: hidden;
              page-break-after: always;
              display: flex;
              flex-direction: column;
              padding: 5mm;
              box-sizing: border-box;
              ${showBorder ? 'border: 0.5mm solid black;' : ''}
              ${printColor === 'bw' ? 'filter: grayscale(100%) contrast(200%);' : ''}
            }
            table { width: 100%; border-collapse: collapse; }
            th, td { border-bottom: 1px solid black; padding: 4px; text-align: right; font-size: 10pt; }
            .nutrient-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; width: 100%; }
            .label-he { flex: 1; }
            .label-ar { color: #777; font-size: 9pt; }
            .header { text-align: center; margin-bottom: 5mm; }
            .title { font-weight: 900; font-size: 14pt; border-bottom: 2mm solid black; padding-bottom: 2mm; margin-bottom: 2mm; }
            .serving-col { text-align: center; border-left: 1px solid #ddd; }
            .footer { font-size: 7pt; italic; margin-top: auto; padding-top: 2mm; }
          </style>
        </head>
        <body>
          ${quantityHTML}
          <script>
            window.onload = () => {
              window.print();
              setTimeout(() => {
                window.frameElement.remove();
              }, 1000);
            };
          </script>
        </body>
      </html>
    `);
    doc.close();
  };

  const handleDownloadPDF = async () => {
    const printContent = printRef.current;
    if (!printContent) return;

    const wmm = parseFloat(selectedPreset.width);
    const hmm = parseFloat(selectedPreset.height);
    
    // For builder view export, if more than 2 columns, we might need more width if it's not and A4
    const isA4 = selectedPreset.id === 'a4';
    const finalWidth = servingSizes.length > 2 && !isA4 ? (servingSizes.length * 50 + 80) + 'mm' : selectedPreset.width;

    setIsSaving(true);
    try {
      // Dynamic imports to keep initial bundle size smaller
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      // Create a temporary hidden container to render the label exactly as it would be printed
      const container = document.createElement('div');
      container.setAttribute('id', 'pdf-export-container');
      container.style.position = 'absolute';
      container.style.left = '-9999px';
      container.style.top = '0';
      container.style.width = finalWidth;
      container.style.padding = '15mm';
      container.style.background = 'white';
      container.style.fontFamily = 'Arial, sans-serif';
      container.style.boxSizing = 'border-box';
      container.style.direction = 'rtl';
      if (showBorder) container.style.border = '2mm solid black';
      
      // Inject styles manually for html2canvas
      const style = document.createElement('style');
      style.innerHTML = `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
        
        * { 
          box-sizing: border-box !important;
          font-family: 'Arial', sans-serif !important;
        }
        
        .pdf-header { 
          text-align: center !important; 
          margin-bottom: 8mm !important; 
          border-bottom: 5px solid black !important; 
          padding-bottom: 5mm !important; 
        }
        
        .pdf-title { 
          font-weight: 900 !important; 
          font-size: 24pt !important; 
          margin-bottom: 2mm !important;
          color: black !important;
          letter-spacing: -1px !important;
        }
        
        .pdf-subtitle { 
          font-size: 11pt !important; 
          color: #444 !important; 
          font-weight: bold !important; 
          text-transform: uppercase !important;
          letter-spacing: 2px !important;
        }
        
        .pdf-table { 
          width: 100% !important; 
          border-collapse: collapse !important; 
          background-color: white !important; 
          margin-bottom: 10mm !important;
          table-layout: fixed !important;
        }
        
        .pdf-th, .pdf-td { 
          border-bottom: 1px solid #ddd !important; 
          padding: 12px 8px !important; 
          text-align: right !important; 
          font-size: 11pt !important; 
          background-color: white !important; 
          color: black !important; 
          line-height: 1.4 !important;
        }
        
        .pdf-th { 
          font-weight: 900 !important; 
          background-color: #f8fafc !important;
          border-bottom: 3px solid black !important;
        }
        
        .pdf-row-bold { font-weight: 900 !important; color: #000 !important; }
        .pdf-row-child { background-color: #fafaf9 !important; }
        .pdf-row-child .pdf-td { padding-right: 25px !important; color: #444 !important; }
        
        .pdf-serving-col { text-align: center !important; border-left: 1px solid #f1f5f9 !important; }
        .pdf-serving-val { font-weight: 900 !important; font-size: 12pt !important; }
        .pdf-unit { font-size: 8pt !important; color: #666 !important; font-weight: bold !important; margin-top: 2px !important; }
        
        .pdf-section { margin-top: 8mm !important; border-top: 1px solid #eee !important; padding-top: 5mm !important; }
        .pdf-section-title { font-weight: 900 !important; font-size: 10pt !important; color: #999 !important; text-transform: uppercase !important; letter-spacing: 2px !important; margin-bottom: 3mm !important; }
        .pdf-section-content { font-size: 10pt !important; line-height: 1.6 !important; color: black !important; background: #fafafa !important; padding: 15px !important; border-radius: 10px !important; border: 1px solid #f0f0f0 !important; }
        
        .pdf-footer { 
          font-size: 9pt !important; 
          font-style: italic !important; 
          margin-top: 10mm !important; 
          padding-top: 5mm !important; 
          border-top: 1px dashed #ccc !important;
          color: #666 !important;
          text-align: center !important;
        }

        .ar-text { color: #888 !important; font-size: 9pt !important; font-weight: normal !important; }
      `;
      container.appendChild(style);
      
      const content = document.createElement('div');
      content.innerHTML = printContent.innerHTML;
      container.appendChild(content);

      // Deep sanitize to prevent oklch errors and force colors
      const sanitize = (el: HTMLElement) => {
        // Remove ALL tailwind classes that might use oklch
        // Only keep our strictly defined pdf classes
        if (el.className) {
          const classes = el.className.split(' ');
          const safeClasses = classes.filter(c => 
            c.startsWith('pdf-') || 
            c === 'ar-text' || 
            c.includes('nutrient-row')
          );
          el.className = safeClasses.join(' ');
        }

        // Clear inline styles that might have oklch
        const inlineStyle = el.getAttribute('style');
        if (inlineStyle && inlineStyle.includes('oklch')) {
          el.style.color = 'black';
          el.style.backgroundColor = 'white';
        }

        Array.from(el.children).forEach(child => sanitize(child as HTMLElement));
      };

      document.body.appendChild(container);
      sanitize(container);

      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc) => {
          const el = clonedDoc.getElementById('pdf-export-container');
          if (el) el.style.left = '0';

          // CRITICAL: Remove all external style tags and link tags 
          // that might contain oklch colors which html2canvas cannot parse.
          const styles = clonedDoc.getElementsByTagName('style');
          for (let i = styles.length - 1; i >= 0; i--) {
            const s = styles[i];
            if (s.innerHTML.includes('oklch') && !s.innerHTML.includes('.pdf-table')) {
              s.remove();
            }
          }
          const links = clonedDoc.getElementsByTagName('link');
          for (let i = links.length - 1; i >= 0; i--) {
            const l = links[i];
            if (l.rel === 'stylesheet') {
              l.remove();
            }
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      
      const wPts = parseFloat(finalWidth) * 2.83465;
      const hPts = (canvas.height * wPts) / canvas.width; // Maintain aspect ratio based on content
      
      const pdf = new jsPDF({
        orientation: wPts > hPts ? 'l' : 'p',
        unit: 'pt',
        format: [wPts, hPts]
      });

      pdf.addImage(imgData, 'JPEG', 0, 0, wPts, hPts);
      pdf.save(`תווית_מזון_${Date.now()}.pdf`);

      document.body.removeChild(container);
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const translateUnit = (unit: string) => {
    const unitMap: Record<string, string> = {
      'kcal': 'קלוריות',
      'g': 'גרם',
      'mg': 'מ"ג',
      'mcg': 'מק"ג',
      'teaspoons': 'כפיות',
      'various': '',
      'קק"ל': 'קלוריות',
      'מיליגרם': 'מ"ג',
      'מיקרוגרם': 'מק"ג',
      'גרם': 'גרם'
    };
    return unitMap[unit] || unit;
  };

  const handleSave = async () => {
    if (!versionTitle.trim() || !onSaveVersion) return;
    setIsSaving(true);
    try {
      await onSaveVersion(versionTitle);
      setShowSaveDialog(false);
      setVersionTitle('');
      alert('הגרסה נשמרה בהצלחה בענן');
    } catch (error) {
      console.error('Save error:', error);
      alert('שגיאה בשמירת הגרסה. נא לוודא חיבור לרשת.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadLocal = () => {
    try {
      const data = {
        title: versionTitle || 'תווית',
        servingSizes,
        selectedNutrients: Array.from(selectedNutrients),
        timestamp: new Date().toISOString(),
        type: 'nutrition_label_export'
      };
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `label_version_${new Date().getTime()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      setShowSaveDialog(false);
      setVersionTitle('');
    } catch (error) {
      console.error('Download error:', error);
      alert('שגיאה בהורדת הקובץ המקומי');
    }
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8 w-full max-w-full transition-all duration-500 mx-auto px-2 sm:px-6" dir="rtl">
      {/* Label Management Center */}
      <div className="bg-white rounded-3xl sm:rounded-[3rem] border border-stone-200 shadow-xl shadow-stone-100/50 overflow-hidden">
        <div className="px-4 py-8 sm:px-12 sm:py-12 border-b border-stone-100 flex flex-col lg:flex-row items-center justify-between gap-6 sm:gap-8 bg-gradient-to-br from-stone-50/50 to-white">
          <div className="flex flex-col items-center text-center lg:flex-row lg:text-right gap-4 sm:gap-8">
            <div className="w-16 h-16 sm:w-24 sm:h-24 bg-stone-900 rounded-2xl sm:rounded-3xl flex items-center justify-center text-white shadow-2xl shadow-stone-200 shrink-0 transform -rotate-3">
              <FileText className="w-8 h-8 sm:w-12 sm:h-12" />
            </div>
            <div className="space-y-1 sm:space-y-2">
              <h4 className="text-xl sm:text-3xl font-black text-stone-900 tracking-tighter leading-tight">ניהול גרסאות תווית</h4>
              <div className="flex flex-col sm:flex-row items-center lg:items-start gap-2 sm:gap-4">
                <p className="text-[9px] sm:text-sm text-stone-400 font-bold uppercase tracking-wider sm:tracking-[0.2em]">הדפסה, שמירה וניהול היסטוריית גרסאות</p>
                <label className="flex items-center gap-2 bg-stone-100 px-3 py-1.5 rounded-full cursor-pointer hover:bg-stone-200 transition-colors">
                  <input 
                    type="checkbox" 
                    checked={isArabicEnabled} 
                    onChange={(e) => setIsArabicEnabled(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <span className="text-[10px] font-black text-stone-600 uppercase">תרגום לערבית</span>
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-row items-center justify-center gap-3 sm:gap-4 w-full lg:w-auto">
            <button
              onClick={() => setShowPrintOptions(!showPrintOptions)}
              className={`flex items-center justify-center gap-2 px-6 py-4 rounded-2xl text-xs sm:text-sm font-black border transition-all duration-300 w-full lg:w-auto ${
                showPrintOptions ? 'bg-emerald-600 border-emerald-600 text-white shadow-emerald-200 shadow-xl' : 'bg-white border-stone-200 text-stone-600 hover:border-emerald-600 hover:text-emerald-600'
              }`}
            >
              <Printer className="w-5 h-5 sm:w-6 sm:h-6" />
              <span className="whitespace-nowrap">הדפסת מדבקה</span>
            </button>

            <button
              onClick={handleDownloadPDF}
              disabled={isSaving}
              className="flex items-center justify-center gap-2 px-6 py-4 rounded-2xl text-xs sm:text-sm font-black border border-stone-200 bg-white text-stone-600 hover:border-emerald-600 hover:text-emerald-600 transition-all duration-300 w-full lg:w-auto disabled:opacity-50"
              title="הורד תיצוג תווית כקובץ PDF"
            >
              <Download className="w-5 h-5 sm:w-6 sm:h-6" />
              <span className="whitespace-nowrap">{isSaving ? 'מכין PDF...' : 'ייצוא PDF'}</span>
            </button>
            
            {onSaveVersion && (
              <button
                onClick={() => setShowSaveDialog(!showSaveDialog)}
                className={`flex items-center justify-center gap-2 px-6 py-4 rounded-2xl text-xs sm:text-sm font-black border transition-all duration-300 w-full lg:w-auto ${
                  showSaveDialog ? 'bg-black border-black text-white shadow-xl' : 'bg-white border-stone-200 text-stone-600 hover:border-black hover:text-black'
                }`}
              >
                <Save className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="whitespace-nowrap">שמירת גרסה</span>
              </button>
            )}

            {labelVersions.length > 0 && (
              <button
                onClick={() => setShowHistory(!showHistory)}
                className={`flex items-center justify-center gap-2 px-6 py-4 rounded-2xl text-xs sm:text-sm font-black border transition-all duration-300 w-full sm:col-span-2 lg:col-span-1 lg:w-auto ${
                  showHistory ? 'bg-amber-500 border-amber-500 text-white shadow-amber-200 shadow-xl' : 'bg-white border-stone-200 text-stone-600 hover:border-amber-500 hover:text-amber-500'
                }`}
              >
                <History className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="whitespace-nowrap">היסטוריה ({labelVersions.length})</span>
              </button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {showSaveDialog && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden bg-white border-b border-stone-100"
            >
              <div className="p-4 sm:p-8 space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center text-white">
                    <Save className="w-4 h-4" />
                  </div>
                  <h5 className="font-black text-stone-900">שמירת גרסה חדשה</h5>
                </div>
                <div className="flex flex-col sm:flex-row gap-4 items-end bg-stone-50 p-4 sm:p-6 rounded-2xl border border-stone-100">
                  <div className="flex-1 space-y-2 text-right w-full">
                    <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block">כותרת הגרסה</label>
                    <input 
                      type="text"
                      value={versionTitle}
                      onChange={(e) => setVersionTitle(e.target.value)}
                      placeholder="למשל: תווית בעברית - גרסת יצוא..."
                      className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-black outline-none transition-all"
                      dir="rtl"
                    />
                  </div>
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => setShowSaveDialog(false)}
                      className="flex-1 sm:flex-none px-6 py-3 text-stone-500 font-bold text-sm hover:bg-stone-100 rounded-xl transition-colors"
                    >
                      ביטול
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={isSaving || !versionTitle}
                      className="flex-1 sm:flex-none px-8 py-3 bg-black text-white font-bold text-sm rounded-xl hover:bg-stone-800 transition-all disabled:opacity-30 flex items-center justify-center gap-2"
                      title="שמור בענן"
                    >
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      שמור בענן
                    </button>
                    <button
                      onClick={handleDownloadLocal}
                      disabled={!versionTitle}
                      className="flex-1 sm:flex-none px-8 py-3 bg-emerald-600 text-white font-bold text-sm rounded-xl hover:bg-emerald-700 transition-all disabled:opacity-30 flex items-center justify-center gap-2"
                      title="הורד גרסה למחשב (קובץ מקומי)"
                    >
                      <Download className="w-4 h-4" />
                      הורדה מקומית
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {showHistory && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden bg-stone-50 border-b border-stone-100"
            >
              <div className="p-4 sm:p-6">
                 <div className="flex items-center gap-3 mb-4">
                  <History className="w-4 h-4 text-amber-600" />
                  <h5 className="font-black text-stone-900 text-sm italic">היסטוריית קונפיגורציות שמורות:</h5>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {labelVersions.map((v, idx) => (
                    <button
                      key={`${v.id}-${idx}`}
                      onClick={() => onLoadVersion && onLoadVersion(v)}
                      className="bg-white p-4 rounded-2xl border border-stone-200 hover:border-black hover:shadow-lg transition-all text-right group relative flex items-center justify-between"
                    >
                      <div className="absolute right-0 w-1 h-2/3 bg-amber-500 opacity-0 group-hover:opacity-100 transition-opacity rounded-l-full" />
                      <div className="flex-1 min-w-0 pr-2">
                        <span className="text-xs sm:text-sm font-black text-stone-900 group-hover:text-black block truncate">{v.title}</span>
                        <p className="text-[9px] sm:text-[10px] text-stone-400 font-bold mt-0.5">
                          {new Date(v.createdAt?.toDate?.() || v.createdAt).toLocaleDateString('he-IL')} • {v.servingSizes?.length || 0} מנות
                        </p>
                      </div>
                      <ChevronLeft className="w-4 h-4 text-stone-300 group-hover:text-amber-500 transition-colors shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {showPrintOptions && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden bg-emerald-50/30 border-b border-stone-100"
            >
              <div className="p-4 sm:p-8 space-y-6">
                <div className="flex items-center gap-3 mb-2">
                  <Printer className="w-5 h-5 text-emerald-600" />
                  <h5 className="font-black text-stone-900">הגדרות הדפסה ומדבקה</h5>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 bg-white p-4 sm:p-6 rounded-2xl border border-emerald-100">
                  {/* Printer Selection */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-[10px] font-black text-emerald-700 uppercase tracking-widest">
                      <Settings2 className="w-3 h-3" />
                      סוג מדפסת / מדבקה
                    </label>
                    <select 
                      value={selectedPreset.id}
                      onChange={(e) => {
                        const preset = PRINTER_PRESETS.find(p => p.id === e.target.value);
                        if (preset) setSelectedPreset(preset);
                      }}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {PRINTER_PRESETS.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Quantity */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-[10px] font-black text-emerald-700 uppercase tracking-widest">
                      <Layers className="w-3 h-3" />
                      כמות להדפסה
                    </label>
                    <div className="flex items-center bg-stone-50 border border-stone-200 rounded-xl overflow-hidden">
                      <button 
                        onClick={() => setPrintQuantity(Math.max(1, printQuantity - 1))}
                        className="px-4 py-2 hover:bg-emerald-50 text-emerald-600 transition-colors font-bold"
                      >-</button>
                      <input 
                        type="number"
                        value={printQuantity}
                        onChange={(e) => setPrintQuantity(parseInt(e.target.value) || 1)}
                        className="w-full text-center text-xs font-bold outline-none bg-transparent"
                      />
                      <button 
                        onClick={() => setPrintQuantity(printQuantity + 1)}
                        className="px-4 py-2 hover:bg-emerald-50 text-emerald-600 transition-colors font-bold"
                      >+</button>
                    </div>
                  </div>

                  {/* Visual Settings */}
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-[10px] font-black text-emerald-700 uppercase tracking-widest">
                        <Palette className="w-3 h-3" />
                        צבע הדפסה
                      </label>
                      <div className="flex gap-2 bg-stone-50 p-1 rounded-xl border border-stone-200">
                        <button 
                          onClick={() => setPrintColor('bw')}
                          className={`flex-1 py-1.5 rounded-lg text-[9px] font-black transition-all ${printColor === 'bw' ? 'bg-white text-emerald-600 shadow-sm border border-stone-100' : 'text-stone-400'}`}
                        >שחור-לבן</button>
                        <button 
                          onClick={() => setPrintColor('color')}
                          className={`flex-1 py-1.5 rounded-lg text-[9px] font-black transition-all ${printColor === 'color' ? 'bg-white text-emerald-600 shadow-sm border border-stone-100' : 'text-stone-400'}`}
                        >צבעוני</button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <div className="relative">
                          <input 
                            type="checkbox" 
                            checked={isPrintLabelEnabled} 
                            onChange={(e) => setIsPrintLabelEnabled?.(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                        </div>
                        <span className="text-[10px] font-black text-stone-600 uppercase">הדפסת טבלת ערכים</span>
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <div className="relative">
                          <input 
                            type="checkbox" 
                            checked={isPrintAllergensEnabled} 
                            onChange={(e) => setIsPrintAllergensEnabled?.(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                        </div>
                        <span className="text-[10px] font-black text-stone-600 uppercase">הדפסת מידע אלרגנים</span>
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <div className="relative">
                          <input 
                            type="checkbox" 
                            checked={isPrintDeclarationsEnabled} 
                            onChange={(e) => setIsPrintDeclarationsEnabled?.(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
                        </div>
                        <span className="text-[10px] font-black text-stone-600 uppercase">הדפסת הצהרות</span>
                      </label>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-row gap-3">
                    <button 
                      onClick={handlePrint}
                      className="flex-1 bg-emerald-600 text-white px-6 py-3 rounded-xl text-xs font-black hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-100 flex items-center justify-center gap-2 active:scale-95"
                    >
                      <Printer className="w-4 h-4" />
                      הדפס תווית
                    </button>
                    <button 
                      onClick={handleDownloadPDF}
                      disabled={isSaving}
                      className="flex-1 bg-white text-stone-600 border border-stone-200 px-6 py-3 rounded-xl text-xs font-black hover:bg-stone-50 transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      {isSaving ? 'מכין...' : 'PDF'}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Hidden Print Content */}
      <div className="hidden">
        <div ref={printRef} style={{ direction: 'rtl', width: '100%' }}>
          {isPrintLabelEnabled && (
            <div className="pdf-label-main">
              <div className="pdf-header">
                <div className="pdf-title">סימון תזונתי</div>
              </div>
              <table className="pdf-table">
                <thead>
                  <tr>
                    <th className="pdf-th">סימון תזונתי</th>
                    {servingSizes.map((size, idx) => (
                      <th key={`pdf-head-${size}-${idx}`} className="pdf-th pdf-serving-col">
                        ל-{size} ג'
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allDisplayItems.map((req, idx) => {
                    const val100 = getLabelValue(req as LabelRequirement, 100);
                    if (val100 === null) return null;

                    const unitHe = translateUnit(req.unit);
                    const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
                    const labelAr = nutrient?.labelAr;

                    return (
                      <tr key={`pdf-nutr-${req.item_he}-${idx}`} className={`${req.is_child ? 'pdf-row-child' : 'pdf-row-bold'}`}>
                        <td className="pdf-td">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              {(() => {
                                // Add "מתוכם:" or "מתוכן:" for child nutrients
                                if (req.is_child) {
                                  // Find the parent to decide whether it's "מתוכם" (masculine - fats) or "מתוכן" (feminine - carbs)
                                  const idx_in_all = allDisplayItems.findIndex(item => item.item_he === req.item_he);
                                  const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
                                  const parent = prevItems.find(item => !item.is_child);
                                  const isFirstChild = !prevItems[0]?.is_child;
                                  
                                  if (isFirstChild && parent) {
                                    const parentName = String(parent.item_he);
                                    const prefix = parentName.includes('פחמימות') ? 'מתוכן:' : 'מתוכם:';
                                    return <span style={{ fontWeight: 'bold', fontSize: '9pt', marginBottom: '2px' }}>{prefix}</span>;
                                  }
                                }
                                return null;
                              })()}
                              <span style={{ fontWeight: req.is_child ? 'normal' : 'bold' }}>
                                {req.item_he}{unitHe ? ` (${unitHe})` : ''}
                              </span>
                            </div>
                            {isArabicEnabled && labelAr && (
                                <span className="ar-text">{labelAr}</span>
                            )}
                          </div>
                        </td>
                        {servingSizes.map((size, sIdx) => (
                          <td key={`pdf-val-${size}-${sIdx}`} className="pdf-td pdf-serving-col">
                            <div className="pdf-serving-val">
                              {getLabelValue(req as LabelRequirement, size) || '-'}
                            </div>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          
          <div className="pdf-extra-sections">
            {isPrintIngredientsEnabled && (
              <div className="pdf-section">
                <h6 className="pdf-section-title">רשימת רכיבים</h6>
                <div className="pdf-section-content">
                  {renderIngredientsList(true)}
                </div>
              </div>
            )}
            
            {isPrintAllergensEnabled && (
              <div className="pdf-section">
                <h6 className="pdf-section-title">מידע על אלרגנים</h6>
                <div className="pdf-section-content">
                  {renderAllergensList(true)}
                </div>
              </div>
            )}
            
            {isPrintDeclarationsEnabled && (
              <div className="pdf-section">
                <h6 className="pdf-section-title">הצהרות נוספות</h6>
                <div className="pdf-section-content">
                  {renderDeclarationsList(true)}
                </div>
              </div>
            )}
          </div>

          {isPrintLabelEnabled && (
            <div className="pdf-footer">
              * הערכים המחושבים עשויים להשתנות בהתאם לתהליך הייצור, הבישול והתנאים הסביבתיים.
              <br/>
              הופק באמצעות מערכת ניהול תוויות מזון מקצועית.
            </div>
          )}
        </div>
      </div>

      {/* Ingredients List Preview - Separate from Label */}
      <div className="mt-8 pt-8 border-t border-stone-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-stone-400" />
            <h5 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">הדפסת רשימת רכיבים</h5>
          </div>
          <label className="flex items-center gap-2 cursor-pointer group">
            <div className="relative">
              <input 
                type="checkbox" 
                checked={isPrintIngredientsEnabled} 
                onChange={(e) => setIsPrintIngredientsEnabled?.(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-7 h-4 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
            </div>
            <span className="text-[9px] font-black text-stone-400 uppercase">להדפסה</span>
          </label>
        </div>
        
        <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
          {renderIngredientsList()}
        </div>
      </div>

      {/* Allergens List Preview - Separate from Label */}
      <div className="mt-8 pt-8 border-t border-stone-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-stone-400" />
            <h5 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">הדפסת מידע אלרגנים</h5>
          </div>
          <label className="flex items-center gap-2 cursor-pointer group">
            <div className="relative">
              <input 
                type="checkbox" 
                checked={isPrintAllergensEnabled} 
                onChange={(e) => setIsPrintAllergensEnabled?.(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-7 h-4 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
            </div>
            <span className="text-[9px] font-black text-stone-400 uppercase">להדפסה</span>
          </label>
        </div>
        
        <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
          {renderAllergensList()}
        </div>
      </div>

      {/* Declarations List Preview - Separate from Label */}
      <div className="mt-8 pt-8 border-t border-stone-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-stone-400" />
            <h5 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">הדפסת הצהרות</h5>
          </div>
          <label className="flex items-center gap-2 cursor-pointer group">
            <div className="relative">
              <input 
                type="checkbox" 
                checked={isPrintDeclarationsEnabled} 
                onChange={(e) => setIsPrintDeclarationsEnabled?.(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-7 h-4 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
            </div>
            <span className="text-[9px] font-black text-stone-400 uppercase">להדפסה</span>
          </label>
        </div>
        
        <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
          {renderDeclarationsList()}
        </div>
      </div>

      {/* Nutrition Table Print Toggle - Matching Ingredients UI style */}
      <div className="mt-8 pt-8 border-t border-stone-100">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-stone-400" />
            <h5 className="text-[10px] font-black text-stone-400 uppercase tracking-widest">הדפסת טבלת ערכים</h5>
          </div>
          <label className="flex items-center gap-2 cursor-pointer group">
            <div className="relative">
              <input 
                type="checkbox" 
                checked={isPrintLabelEnabled} 
                onChange={(e) => setIsPrintLabelEnabled?.(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-7 h-4 bg-stone-100 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
            </div>
            <span className="text-[9px] font-black text-stone-400 uppercase">להדפסה</span>
          </label>
        </div>
        <div className={`bg-white p-4 rounded-2xl border border-stone-100 shadow-sm transition-all ${!isPrintLabelEnabled ? 'opacity-40' : ''}`}>
           <p className="text-[10px] font-bold text-stone-400 italic">
             {isPrintLabelEnabled ? 'טבלת הערכים התזונתיים תצורף להדפסה' : 'טבלת הערכים התזונתיים לא תודפס (יוצגו רכיבים בלבד אם נבחרו)'}
           </p>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-8 items-start justify-center">
            <div className="relative w-full xl:w-auto">
              {isZoomed && createPortal(
                <div className="fixed inset-0 z-[9999] bg-white overflow-y-auto w-screen h-screen" dir="rtl">
                  <AnimatePresence mode="wait">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 bg-stone-900/60 backdrop-blur-3xl z-[10000]"
                      onClick={() => setIsZoomed(false)}
                    />
                  </AnimatePresence>

                  <motion.div 
                    layoutId="nutrition-label-container"
                    className="relative z-[10001] min-h-screen bg-white font-sans text-right px-2 py-4 sm:p-10 lg:p-16 shadow-none border-none w-full max-w-full"
                    dir="rtl"
                    style={{ fontFamily: 'Arial, sans-serif' }}
                  >
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="relative w-full"
                    >
                      {/* Zoom and Navigation controls */}
                      <div className="fixed top-4 left-4 z-[10002] flex flex-col gap-2 no-print sm:top-8 sm:left-8">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsZoomed(false);
                          }}
                          className="bg-stone-900 text-white p-3 rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all flex items-center justify-center border-2 border-white/20"
                        >
                          <X className="w-6 h-6 sm:w-8 sm:h-8" />
                        </button>
                        
                        <div className="bg-stone-900/90 backdrop-blur-md rounded-2xl p-2 border border-white/20 shadow-2xl flex flex-col gap-2">
                          <button 
                            onClick={() => setZoomLevel(prev => Math.min(prev + 0.2, 2))}
                            className="p-2 text-white hover:bg-white/10 rounded-lg transition-colors"
                            title="הגדל"
                          >
                            <Maximize2 className="w-5 h-5" />
                          </button>
                          <div className="h-px bg-white/10 mx-2" />
                          <button 
                            onClick={() => setZoomLevel(prev => Math.max(prev - 0.2, 0.5))}
                            className="p-2 text-white hover:bg-white/10 rounded-lg transition-colors"
                            title="הקטן"
                          >
                            <Minimize2 className="w-5 h-5" />
                          </button>
                          <div className="h-px bg-white/10 mx-2" />
                          <button 
                            onClick={() => setZoomLevel(1)}
                            className="text-[8px] font-black text-white py-1 flex items-center justify-center"
                          >
                            RESET
                          </button>
                        </div>
                      </div>

                      <div 
                        className="w-full mx-auto py-6 sm:py-10 transition-transform duration-300 origin-top"
                        style={{ transform: `scale(${zoomLevel})` }}
                      >
                        <div className="overflow-x-auto pb-10 no-scrollbar">
                          <div className="min-w-full inline-block align-middle">
                            <div className="text-center mb-10">
                              <h3 className="font-black text-4xl sm:text-6xl lg:text-8xl tracking-tight mb-4">בניית תווית</h3>
                              <div className="h-4 bg-black w-full mb-6" />
                              {!isPrintLabelEnabled && <p className="text-amber-500 font-bold mb-4">הדפסת הטבלה כבויה - יוצג בתוצאה בלבד</p>}
                              <p className="text-stone-400 font-bold text-[10px] sm:text-sm uppercase tracking-[0.2em]">ערכים מחושבים ל-100 ג' ולמנות אישיות</p>
                            </div>
                            
                            <table className={`w-full border-collapse text-sm sm:text-base lg:text-xl ${!isPrintLabelEnabled ? 'opacity-30 grayscale' : ''}`} dir="rtl">
                            <thead>
                              <tr className="border-b-4 border-black">
                                <th className="py-4 sm:py-6 text-right font-black px-2 sm:px-4 bg-stone-50/50">סימון תזונתי</th>
                                {servingSizes.map((size, idx) => (
                                  <th key={`${size}-${idx}`} className={`py-4 sm:py-6 text-center font-black border-l border-black/10 px-4 sm:px-8 min-w-[100px] sm:min-w-[140px] group relative ${size === 100 ? 'bg-emerald-50/50' : ''}`}>
                                    <div className="flex flex-col items-center gap-1">
                                      <span>ל-{size} ג'</span>
                                      {size !== 100 && (
                                        <button 
                                          onClick={() => onRemoveServing(size)}
                                          className="opacity-0 group-hover:opacity-100 absolute -top-1 -left-1 bg-red-100 text-red-600 rounded-full p-1 hover:bg-red-200 transition-all no-print"
                                          title="הסר עמודה"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {allDisplayItems.map((req, idx) => {
                                const unitHe = translateUnit(req.unit);
                                const val100 = getLabelValue(req as LabelRequirement, 100);
                                
                                if (val100 === null) return null;

                                const nutrient = ALL_NUTRIENTS.find(n => n.labelHe === req.item_he);
                                const labelAr = nutrient?.labelAr;

                                return (
                                  <tr key={`full-nutr-${req.item_he}-${req.unit}-${idx}`} className={`border-b border-black/10 hover:bg-stone-50 transition-colors ${req.is_child ? 'bg-stone-50/30' : 'font-bold'}`}>
                                    <td className={`py-4 sm:py-5 px-2 sm:px-4 ${req.is_child ? 'pr-8 sm:pr-12' : ''} ${!req.is_child ? 'text-stone-900' : 'text-stone-600'}`}>
                                      <div className="nutrient-row flex items-center justify-between gap-4">
                                        <div className="flex flex-col">
                                          {(() => {
                                            if (req.is_child) {
                                              const idx_in_all = allDisplayItems.findIndex(item => item.item_he === req.item_he);
                                              const prevItems = allDisplayItems.slice(0, idx_in_all).reverse();
                                              const parent = prevItems.find(item => !item.is_child);
                                              const isFirstChild = !prevItems[0]?.is_child;
                                              
                                              if (isFirstChild && parent) {
                                                const parentName = String(parent.item_he);
                                                const prefix = parentName.includes('פחמימות') ? 'מתוכן:' : 'מתוכם:';
                                                return <span className="text-[8px] sm:text-[10px] font-black text-stone-400 mb-0.5">{prefix}</span>;
                                              }
                                            }
                                            return null;
                                          })()}
                                          <span className="label-he flex-1">
                                            {String(req.item_he).includes(`(${unitHe})`) ? String(req.item_he) : `${req.item_he}${unitHe ? ` (${unitHe})` : ''}`}
                                          </span>
                                        </div>
                                        {isArabicEnabled && labelAr && (
                                          <span className="label-ar text-stone-400 font-bold text-sm lg:text-base whitespace-nowrap" dir="rtl">
                                            {labelAr}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    {servingSizes.map((size, sIdx) => (
                                      <td key={`${size}-${sIdx}`} className={`py-4 sm:py-5 px-2 sm:px-4 text-center border-l border-black/5 whitespace-nowrap ${size === 100 ? 'font-black' : ''}`} dir="ltr">
                                        <div className="flex flex-col items-center">
                                          <span>{getLabelValue(req as LabelRequirement, size) || '-'}</span>
                                        </div>
                                      </td>
                                    ))}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          {renderIngredientsList()}
                          {renderAllergensList()}
                          {renderDeclarationsList()}
                        </div>
                      </div>
                        
                        <div className="mt-8 p-6 bg-stone-50 rounded-3xl border border-stone-200 text-stone-500 font-bold text-xs sm:text-sm text-center italic">
                          * הערכים המחושבים עשויים להשתנות בהתאם לתהליך הבישול והייבוש הסופי.
                        </div>

                        <div className="mt-12 flex justify-center no-print pb-10">
                           <button 
                            onClick={() => setIsZoomed(false)}
                            className="w-full sm:w-auto bg-stone-900 text-white px-10 sm:px-16 py-4 sm:py-5 rounded-2xl font-black text-sm sm:text-xl hover:bg-stone-800 transition-all shadow-2xl active:scale-95 flex items-center justify-center gap-3"
                          >
                            סגור והמשך
                            <Maximize2 className="w-5 h-5 rotate-180" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                </div>,
                document.body
              )}

              {isGuideZoomed && createPortal(
                <div className="fixed inset-0 z-[9999] bg-white overflow-y-auto w-screen h-screen" dir="rtl">
                  <AnimatePresence mode="wait">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 bg-stone-900/60 backdrop-blur-3xl z-[10000]"
                      onClick={() => setIsGuideZoomed(false)}
                    />
                  </AnimatePresence>

                  <motion.div 
                    layoutId="regulation-guide-container"
                    className="relative z-[10001] min-h-screen bg-white font-sans text-right p-6 sm:p-10 lg:p-20 shadow-none border-none w-full max-w-full"
                    dir="rtl"
                  >
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsGuideZoomed(false);
                      }}
                      className="fixed top-4 left-4 z-[10002] bg-stone-900 text-white p-4 rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-all no-print flex items-center justify-center border-2 border-white/20 sm:top-8 sm:left-8"
                    >
                      <X className="w-8 h-8" />
                    </button>

                    <div className="w-full max-w-4xl mx-auto py-10">
                      <div className="text-center mb-12 space-y-3">
                        <div className="w-20 h-20 bg-emerald-100 rounded-3xl flex items-center justify-center text-emerald-600 mx-auto mb-6">
                          <Info className="w-10 h-10" />
                        </div>
                        <h3 className="font-black text-4xl sm:text-6xl tracking-tight text-stone-900">מדריך חוקי רגולציה</h3>
                        <div className="h-2 w-32 bg-emerald-500 mx-auto rounded-full" />
                        <p className="text-stone-400 font-bold text-sm sm:text-xl uppercase tracking-[0.2em] pt-4">הנחיות סימון תזונתי - רגולציה ישראלית 2024</p>
                      </div>

                      <div className="space-y-10">
                        <div className="bg-stone-50 p-10 rounded-[3rem] border border-stone-200">
                          <h4 className="text-2xl font-black text-stone-900 mb-6 flex items-center gap-4">
                            <span className="w-2 h-8 bg-emerald-500 rounded-full" />
                            תעדוף וסדר הצגת רכיבים
                          </h4>
                          <div className="text-lg text-stone-600 leading-relaxed space-y-4">
                            <p>על פי תקנות משרד הבריאות, סימון תזונתי חייב להופיע בטבלה ברורה ובסדר ספציפי המאפשר לצרכן להשוות בין מוצרים בקלות.</p>
                            <p className="font-bold text-stone-800">הסדר המחייב:</p>
                            <ul className="list-disc list-inside space-y-2 pr-4">
                              <li>אנרגיה (קק"ל)</li>
                              <li>סך השומנים (גרם)</li>
                              <li>חומצות שומן רוויות (גרם)</li>
                              <li>חומצות שומן טראנס (גרם)</li>
                              <li>כולסטרול (מ"ג)</li>
                              <li>נתרן (מ"ג)</li>
                              <li>פחמימות (גרם)</li>
                              <li>סוכרים (גרם)</li>
                              <li>חלבונים (גרם)</li>
                            </ul>
                          </div>
                        </div>

                        <div className="bg-stone-50 p-10 rounded-[3rem] border border-stone-200">
                          <h4 className="text-2xl font-black text-stone-900 mb-6 flex items-center gap-4">
                            <span className="w-2 h-8 bg-amber-500 rounded-full" />
                            כללי עיגול ערכים ותצוגה
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-lg">
                            <div className="space-y-4">
                              <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                                <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">ערכים מעל 10</p>
                                <p className="text-stone-800 font-bold">מעגלים למספר השלם הקרוב ביותר.</p>
                              </div>
                              <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                                <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">ערכים בין 0.5 ל-10</p>
                                <p className="text-stone-800 font-bold">מעגלים לספרה עשרונית אחת (דיוק של 0.1).</p>
                              </div>
                            </div>
                            <div className="space-y-4">
                              <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                                <p className="font-black text-stone-400 text-xs uppercase tracking-widest mb-2">מקרים בהם יירשם "0"</p>
                                <p className="text-stone-800">סימון "0" יתבצע כאשר התכולה נמוכה מהסף המינימלי:</p>
                                <ul className="mt-3 text-sm space-y-1 text-stone-500">
                                  <li>• חלבון, שומן, פחמימות: פחות מ-0.5 גרם</li>
                                  <li>• נתרן: פחות מ-5 מ"ג</li>
                                  <li>• כולסטרול: פחות מ-2 מ"ג</li>
                                </ul>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="bg-stone-50 p-10 rounded-[3rem] border border-stone-200">
                          <h4 className="text-2xl font-black text-stone-900 mb-6 flex items-center gap-4">
                            <span className="w-2 h-8 bg-blue-500 rounded-full" />
                            נוסחאות חישוב אנרגטי
                          </h4>
                          <p className="text-lg text-stone-600 mb-6 font-medium">ערך האנרגיה מחושב לפי סכום המכפלות של אבות המזון במקדמי ההמרה הרשמיים:</p>
                          <div className="bg-stone-900 p-8 sm:p-12 rounded-[2.5rem] shadow-2xl overflow-x-auto" dir="ltr">
                            <p className="text-emerald-400 font-mono text-xl sm:text-3xl text-center whitespace-nowrap">
                              (P*4) + (C*4) + (F*9) + (Pol*2.4) + (Fib*2) + (Alc*7)
                            </p>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 mt-8">
                            {[
                              { label: 'חלבון', coef: '*4' },
                              { label: 'פחמימות', coef: '*4' },
                              { label: 'שומן', coef: '*9' },
                              { label: 'פוליאולים', coef: '*2.4' },
                              { label: 'סיבים', coef: '*2' },
                              { label: 'אלכוהול', coef: '*7' },
                            ].map(item => (
                              <div key={item.label} className="bg-white p-4 rounded-2xl border border-stone-100 text-center">
                                <p className="text-[10px] font-black text-stone-400 uppercase mb-1">{item.label}</p>
                                <p className="text-lg font-black text-stone-900">{item.coef}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="mt-16 flex justify-center pb-20">
                        <button 
                          onClick={() => setIsGuideZoomed(false)}
                          className="bg-stone-900 text-white px-20 py-6 rounded-3xl font-black text-2xl hover:bg-stone-800 transition-all shadow-2xl active:scale-95 flex items-center gap-4"
                        >
                          חזרה למחשבון
                          <Minimize2 className="w-6 h-6" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </div>,
                document.body
              )}

              <motion.div 
                layoutId="nutrition-label-container"
                onClick={() => !isZoomed && setIsZoomed(true)}
                className={`
                  mx-auto bg-white border-2 border-black font-sans text-right relative z-[210] overflow-hidden
                  w-full max-w-sm p-6 rounded-3xl cursor-pointer hover:border-emerald-500 hover:shadow-2xl transition-all group
                `}
                dir="rtl"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                {/* Compact Preview State */}
                <div className="space-y-5">
                    <div className="flex items-center justify-between border-b-2 border-black pb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-white">
                          <Maximize2 className="w-4 h-4" />
                        </div>
                        <h3 className="font-black text-xl tracking-tight">בניית תווית</h3>
                      </div>
                      <ChevronUp className="w-5 h-5 text-stone-300 group-hover:text-emerald-500 group-hover:-translate-y-1 transition-all" />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                              {allDisplayItems.slice(0, 4).map((req, idx) => {
                                const val = getLabelValue(req as LabelRequirement, 100);
                                if (val === null) return null;
                                return (
                                  <div key={`preview-nutrient-${req.item_he}-${req.unit}-${idx}`} className="bg-stone-50 p-3 rounded-2xl border border-stone-100 hover:bg-white hover:border-emerald-200 transition-colors flex flex-col justify-between">
                                    <div className="flex items-start justify-between gap-1 mb-1">
                                      <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest">{req.item_he}</p>
                              {isArabicEnabled && (
                                <p className="text-[9px] font-bold text-stone-400 text-left" dir="rtl">
                                  {ALL_NUTRIENTS.find(n => n.labelHe === req.item_he)?.labelAr}
                                </p>
                              )}
                            </div>
                            <div>
                              <p className="text-2xl font-black text-stone-900 tracking-tighter block leading-none">
                                {val} 
                              </p>
                              <p className="text-[10px] text-stone-400 font-bold mt-1 leading-none">
                                {translateUnit(req.unit)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-4 border-t border-stone-100">
                      <button className="w-full py-3 bg-stone-900 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 group-hover:bg-emerald-600 transition-colors">
                        צפה בתווית המלאה
                        <Maximize2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Label Explanation Panel - Desktop: Sticky, Mobile: Below */}
            <motion.div 
              layoutId="regulation-guide-container"
              className="w-full max-w-xl mx-auto xl:mx-0 bg-white rounded-[2rem] border border-stone-200 text-right shadow-sm overflow-hidden sticky top-8 h-fit cursor-pointer group hover:border-emerald-200 transition-all" 
              dir="rtl"
              onClick={() => !isGuideZoomed && setIsGuideZoomed(true)}
            >
              <div className="w-full p-6 flex items-center justify-between text-stone-900">
                <div className="flex items-center gap-3 font-black">
                  <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                    <Maximize2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h5 className="text-sm">מדריך חוקי סימון תזונתי</h5>
                    <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest mt-0.5">לחץ להגדלה למסך מלא</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowExplanation(!showExplanation);
                    }}
                    className="p-2 hover:bg-stone-50 rounded-lg transition-colors"
                  >
                    {showExplanation ? <ChevronUp className="w-5 h-5 text-stone-300" /> : <ChevronDown className="w-5 h-5 text-stone-300" />}
                  </button>
                </div>
              </div>
              
              <AnimatePresence>
                {showExplanation && (
                  <motion.div 
                    key="explanation-content"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-8 pb-8 space-y-6 text-xs text-stone-600 leading-relaxed border-t border-stone-100 pt-6">
                      <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
                        <p className="font-black text-stone-800 mb-2 flex items-center gap-2">
                           <span className="w-1.5 h-4 bg-emerald-500 rounded-full" />
                           תעדוף וסדר (Priority):
                        </p>
                        <p>הרכיבים מסודרים לפי סדר החשיבות שנקבע בתקנות (אנרגיה, שומנים, נתרן, פחמימות, חלבונים).</p>
                      </div>

                      <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
                        <p className="font-black text-stone-800 mb-2 flex items-center gap-2">
                           <span className="w-1.5 h-4 bg-amber-500 rounded-full" />
                           כללי עיגול (Rounding Rules):
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                          <div className="flex justify-between border-b border-stone-200 pb-1">
                            <span className="font-bold">ערכים &gt; 10:</span>
                            <span>שלם קרוב</span>
                          </div>
                          <div className="flex justify-between border-b border-stone-200 pb-1">
                            <span className="font-bold">0.5 - 10:</span>
                            <span>ספרה עשרונית</span>
                          </div>
                          <div className="flex justify-between border-b border-stone-200 pb-1">
                            <span className="font-bold">חלבון &lt; 0.5ג':</span>
                            <span className="text-red-600">"0"</span>
                          </div>
                          <div className="flex justify-between border-b border-stone-200 pb-1">
                            <span className="font-bold">נתרן &lt; 5מ"ג:</span>
                            <span className="text-red-600">"0"</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-stone-50 p-4 rounded-xl border border-stone-100">
                        <p className="font-black text-stone-800 mb-2 flex items-center gap-2">
                          <span className="w-1.5 h-4 bg-blue-500 rounded-full" />
                          חישוב אנרגיה (Formula):
                        </p>
                        <p className="font-mono text-[10px] bg-white p-3 rounded-lg border border-stone-200 text-left shadow-inner text-blue-700" dir="ltr">
                          (P*4) + (C_net*4) + (F*9) + (Pol*2.4) + (Alc*7) + (Fib*2)
                        </p>
                        <p className="text-[9px] mt-2 text-stone-400 font-medium">* החישוב מתבצע לפי מקדמי המרה רשמיים לאבות המזון.</p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        </div>
      );
    };

interface CheckCircle2Props {
  className?: string;
}

const CheckCircle2: React.FC<CheckCircle2Props> = ({ className }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    width="24" 
    height="24" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/>
  </svg>
);
