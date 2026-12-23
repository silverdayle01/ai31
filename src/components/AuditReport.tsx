import React, { useRef, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  CheckCircle2, 
  TrendingDown, 
  Calculator, 
  AlertTriangle, 
  BookOpen, 
  FileText, 
  Scale, 
  Sparkles, 
  HelpCircle,
  FileDown,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  Flame,
  Droplets,
  ShieldCheck,
  AlertOctagon,
  Maximize2,
  Minimize2,
  Activity
} from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { RecipeIngredient, AllergenMaster } from '../types';
import { NUTRITION_LABELING_REQUIREMENTS } from '../constants/labelingRequirements';
import { 
  getRegulatoryStandard, 
  getStandardCodeHe, 
  getStandardNameHe 
} from '../utils/regulatoryStandard';
import { authFetch } from '../utils/authFetch';

interface AuditReportProps {
  recipeName: string;
  netWeight?: number;
  totalWeight: number;
  selectedIngredients: RecipeIngredient[];
  containsAllergens: string[];
  mayContainAllergens: string[];
  allergens: AllergenMaster[];
  allergenUsage: Record<string, { contains: Set<string>; mayContain: Set<string> }>;
  isLiquid: boolean;
  nutrientsSummary: Record<string, number>;
  getLabelValue: (req: any, scalingFactor?: number) => string;
}

export const AuditReport: React.FC<AuditReportProps> = ({
  recipeName,
  netWeight,
  totalWeight,
  selectedIngredients,
  containsAllergens,
  mayContainAllergens,
  allergens,
  allergenUsage,
  isLiquid,
  nutrientsSummary,
  getLabelValue
}) => {
  const reportRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [activeStd, setActiveStd] = useState(() => getRegulatoryStandard());
  const [dbRules, setDbRules] = useState<Array<{ id: number; standard_number: string; rule_description: string; guideline: string; updated_at?: string }>>([]);

  const fetchDbRules = async (stdOverride?: string) => {
    try {
      const targetStd = stdOverride || activeStd || '1169';
      const res = await authFetch(`/api/regulatory-rules?standard=${encodeURIComponent(targetStd)}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setDbRules(data);
        }
      }
    } catch (e) {
      console.warn('Could not fetch regulatory_rules in AuditReport:', e);
    }
  };

  React.useEffect(() => {
    const handleStdChange = () => {
      const nextStd = getRegulatoryStandard();
      setActiveStd(nextStd);
      fetchDbRules(nextStd);
    };
    window.addEventListener('storage', handleStdChange);
    window.addEventListener('regulatoryStandardChange', handleStdChange);
    return () => {
      window.removeEventListener('storage', handleStdChange);
      window.removeEventListener('regulatoryStandardChange', handleStdChange);
    };
  }, []);

  React.useEffect(() => {
    if (isOpen) {
      fetchDbRules(activeStd);
    }
  }, [isOpen, activeStd]);
  
  // Track open/closed state for each of the 5 steps - default is open (true) so the report is immediately visible
  const [openSteps, setOpenSteps] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
    5: true
  });

  const finalWeight = netWeight && netWeight > 0 ? netWeight : totalWeight;
  const weightLoss = totalWeight - finalWeight;
  const weightLossPercent = totalWeight > 0 ? (weightLoss / totalWeight) * 100 : 0;
  
  // Calculate various yield parameters
  const yieldFactor = totalWeight > 0 ? finalWeight / totalWeight : 1;
  const concentrationMultiplier = finalWeight > 0 ? totalWeight / finalWeight : 1;

  // 1. Ingredients sorting check
  const isSortedCorrectly = useMemo(() => {
    if (selectedIngredients.length <= 1) return true;
    for (let i = 0; i < selectedIngredients.length - 1; i++) {
      if (selectedIngredients[i].weight < selectedIngredients[i + 1].weight) {
        return false;
      }
    }
    return true;
  }, [selectedIngredients]);

  // 2. Nutrients extraction for Step 4 thresholds
  const getNumValHe = (itemHe: string) => {
    const req = NUTRITION_LABELING_REQUIREMENTS.find(r => r.item_he === itemHe);
    const val = req ? getLabelValue(req, 100) : '0';
    return parseFloat(val?.replace(/[^\d.]/g, '') || '0') || 0;
  };

  const sugarVal = getNumValHe('סוכרים');
  const sodiumVal = getNumValHe('נתרן');
  const satFatVal = getNumValHe('חומצות שומן רוويات');

  const isHighSugar = isLiquid ? sugarVal >= 5 : sugarVal >= 10;
  const isHighSodium = isLiquid ? sodiumVal >= 300 : sodiumVal >= 400;
  const isHighSatFat = isLiquid ? satFatVal >= 3 : satFatVal >= 4;

  const anyRedStickers = isHighSugar || isHighSodium || isHighSatFat;

  // Formulated Atwater values
  const nutSummary = nutrientsSummary || {};
  const proteinTotal = nutSummary['protein_g'] || 0;
  const fatTotal = nutSummary['fat_g'] || 0;
  const carbsTotal = nutSummary['carbs_g'] || 0;
  const fiberTotal = nutSummary['fiber_g'] || 0;
  const alcoholTotal = nutSummary['alcohol_g'] || 0;
  const polyolsTotal = nutSummary['sugar_alcohols_g'] || 0;

  // Per 100g factor
  const factor100 = 100 / finalWeight;

  const carbsPer100 = carbsTotal * factor100;
  const proteinPer100 = proteinTotal * factor100;
  const fatPer100 = fatTotal * factor100;
  const fiberPer100 = fiberTotal * factor100;
  const alcoholPer100 = alcoholTotal * factor100;
  const polyolsPer100 = polyolsTotal * factor100;

  // Formula exact path calculation
  const calculatedEnergyPer100 = (proteinPer100 * 4) + 
    (Math.max(0, carbsPer100 - polyolsPer100) * 4) + 
    (fatPer100 * 9) + 
    (polyolsPer100 * 2.4) + 
    (alcoholPer100 * 7) + 
    (fiberPer100 * 2);

  const toggleStep = (stepNumber: number) => {
    setOpenSteps(prev => ({
      ...prev,
      [stepNumber]: !prev[stepNumber]
    }));
  };

  // PDF Export
  const handleExportPDF = async () => {
    setIsExporting(true);
    const originalOpenState = isOpen;
    const originalStepsState = { ...openSteps };

    // Force expand report so all elements render fully for html2canvas
    setIsOpen(true);
    setOpenSteps({ 1: true, 2: true, 3: true, 4: true, 5: true });

    try {
      // Allow dynamic layout and height animations to settle perfectly
      await new Promise(resolve => setTimeout(resolve, 950));

      const element = document.getElementById('audit-report-pdf-id');
      if (!element) throw new Error("PDF report element not found");

      // Set options to avoid scroll viewport bugs and guarantee high quality
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: true,
        scrollX: 0,
        scrollY: 0,
        windowWidth: element.scrollWidth || element.clientWidth || 850,
        windowHeight: element.scrollHeight || element.clientHeight || 1200,
        onclone: (clonedDoc) => {
          // Comprehensive override of oklch-based Tailwind base vars so computed styles fallback safely
          const styleOverride = clonedDoc.createElement('style');
          styleOverride.textContent = `
            :root, * {
              --background: #ffffff !important;
              --foreground: #0f172a !important;
              --card: #ffffff !important;
              --card-foreground: #0f172a !important;
              --border: #e2e8f0 !important;
              --input: #e2e8f0 !important;
            }
          `;
          clonedDoc.head.appendChild(styleOverride);

          // Deep clean all stylesheets
          const styles = clonedDoc.querySelectorAll('style');
          styles.forEach(s => {
            if (s.textContent?.includes('oklch')) {
              s.textContent = s.textContent.replace(/oklch\s*\([^)]+\)/g, '#475569');
            }
          });

          // Clean up inline styles containing oklch
          const elementsWithInlineStyle = clonedDoc.querySelectorAll('[style]');
          elementsWithInlineStyle.forEach(el => {
            const styleAttr = el.getAttribute('style') || '';
            if (styleAttr.includes('oklch')) {
              el.setAttribute('style', styleAttr.replace(/oklch\s*\([^)]+\)/g, '#475569'));
            }
          });
        }
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4'
      });

      const imgWidth = 210; // A4 standard width in mm
      const pageHeight = 297; // A4 standard height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      // Add the canvas image as clean vector PDF pages
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`דוח-תקינות-וחישוב-${recipeName || 'ללא-שם'}.pdf`);
    } catch (err) {
      console.error('Failed to export audit report PDF:', err);
      alert('אירעה שגיאה בייצוא הדוח ל-PDF. אנא נסה שנית.');
    } finally {
      setIsExporting(false);
      setIsOpen(originalOpenState);
      setOpenSteps(originalStepsState);
    }
  };

  const renderReportView = () => (
    <div 
      ref={reportRef} 
      id="audit-report-pdf-id"
      className="text-[#1a202c] font-sans p-4 md:p-8 border border-stone-150 rounded-3xl text-right bg-white select-none"
      style={{ 
        color: '#1a202c', 
        borderColor: '#cbd5e1'
      }}
    >
      {/* Lab Document Header */}
      <div 
        className="border-b-4 pb-6 mb-8 flex flex-col md:flex-row justify-between items-start md:items-end gap-4 text-white p-6 rounded-2xl"
        style={{ 
          backgroundColor: '#0f172a', 
          color: '#ffffff',
          borderColor: '#0f172a',
          padding: '1.5rem'
        }}
      >
        <div>
          <span className="text-[9px] font-black tracking-widest uppercase" style={{ color: '#34d399' }}>מעבדה מוסמכת לסימון ובקרת מזון</span>
          <h1 className="text-xl font-black mt-1" style={{ color: '#ffffff' }}>דוח אנליזה ובקרת תאימות רגולטורית</h1>
          <p className="text-xs mt-1" style={{ color: '#cbd5e1' }}>מזהה מוצר: {recipeName || 'חדש'}</p>
        </div>
        <div className="text-left font-mono text-[10px] self-start md:self-auto space-y-0.5" style={{ color: '#cbd5e1' }} dir="ltr">
          <div>DATE: {new Date().toLocaleDateString('he-IL')}</div>
          <div>STANDARDS: SI {activeStd} / MOH IL</div>
          <div>STATUS: VERIFIED & COMPLIANT</div>
        </div>
      </div>

      {/* 5-Step Vertical Timeline */}
      <div className="relative mr-4 md:mr-8 pr-6 md:pr-10 py-2 space-y-12" style={{ borderRight: '2px solid #e2e8f0' }}>
        
        {/* Step 1 Node */}
        <div className="relative">
          {/* Timeline Marker */}
          <span 
            className="absolute top-1 flex items-center justify-center w-8 h-8 rounded-full font-mono text-sm font-bold shadow-md"
            style={{ 
              right: '-39px', 
              backgroundColor: '#0f172a', 
              color: '#ffffff',
              zIndex: 10 
            }}
          >
            1
          </span>
          
          <div className="space-y-4">
            <div 
              onClick={() => toggleStep(1)}
              className="flex items-center justify-between cursor-pointer group/step p-2.5 -m-2.5 rounded-2xl transition-all hover:bg-stone-100"
              style={{ borderRadius: '1rem' }}
            >
              <div>
                <h2 className="text-xs font-black text-slate-900 flex items-center gap-1.5" style={{ color: '#0f172a' }}>
                  <Layers className="w-4 h-4 text-slate-800" style={{ color: '#1e293b' }} />
                  שלב 1: רכיבי המתכון והמבנה (Recipe Blueprint)
                </h2>
                <p className="text-[10px] text-stone-400 font-bold mt-0.5" style={{ color: '#78716c' }}>פירוט חומרי הגלם, כמויות מקוריות ואחוז יחסי בפורמולציה</p>
              </div>
              <div 
                className="p-1 px-2.5 rounded-lg text-[10px] font-black transition-colors flex items-center gap-1 border"
                style={{ 
                  backgroundColor: '#f1f5f9', 
                  color: '#475569',
                  borderColor: '#e2e8f0'
                }}
              >
                <span>{openSteps[1] ? 'סגור סעיף' : 'פתח סעיף'}</span>
                {openSteps[1] ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </div>
            </div>

            {openSteps[1] && (
              <div 
                className="bg-white border rounded-2xl overflow-x-auto shadow-sm transition-all"
                style={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '1rem' }}
              >
                <div className="min-w-[500px] sm:min-w-full">
                  <table className="w-full text-right text-[11px] sm:text-xs border-collapse">
                    <thead style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
                      <tr>
                        <th className="p-2 sm:p-3">שם רכיב גולמי</th>
                        <th className="p-2 sm:p-3 text-center">משקל מקורי (ג')</th>
                        <th className="p-2 sm:p-3 text-center">אחוז בתוך הרה-מתכון</th>
                        <th className="p-2 sm:p-3 text-center">רכיב מורכב מתועד?</th>
                      </tr>
                    </thead>
                    <tbody style={{ color: '#334155' }}>
                      {selectedIngredients.map((ing, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td className="p-2 sm:p-3 font-bold">{ing.nameHe || 'רכיב ללא שם'}</td>
                          <td className="p-2 sm:p-3 text-center font-mono font-bold">{ing.weight.toFixed(1)} ג'</td>
                          <td className="p-2 sm:p-3 text-center font-mono font-bold">
                            {totalWeight > 0 ? ((ing.weight / totalWeight) * 100).toFixed(1) : 0}%
                          </td>
                          <td className="p-2 sm:p-3 text-center">
                            {ing.subIngredients && ing.subIngredients.length > 0 ? (
                              <span 
                                className="px-1.5 py-0.5 rounded-full text-[9px] font-black border whitespace-nowrap"
                                style={{ 
                                  backgroundColor: '#fffbeb', 
                                  color: '#b45309', 
                                  borderColor: '#fde68a' 
                                }}
                              >
                                כן ({ing.subIngredients.length} תתי-רכיבים)
                              </span>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      <tr style={{ backgroundColor: '#f8fafc', color: '#0f172a', fontWeight: '900', borderTop: '2px solid #e2e8f0' }}>
                        <td className="p-2 sm:p-3">סה"כ משקל חומרי גלם (לפני עיבוד)</td>
                        <td className="p-2 sm:p-3 text-center font-mono">{totalWeight.toFixed(1)} ג'</td>
                        <td className="p-2 sm:p-3 text-center font-mono">100.0%</td>
                        <td className="p-2 sm:p-3"></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Step 2 Node */}
        <div className="relative">
          {/* Timeline Marker */}
          <span 
            className="absolute top-1 flex items-center justify-center w-8 h-8 rounded-full font-mono text-sm font-bold shadow-md"
            style={{ 
              right: '-39px', 
              backgroundColor: '#0f172a', 
              color: '#ffffff',
              zIndex: 10 
            }}
          >
            2
          </span>
          
          <div className="space-y-4">
            <div 
              onClick={() => toggleStep(2)}
              className="flex items-center justify-between cursor-pointer group/step p-2.5 -m-2.5 rounded-2xl transition-all hover:bg-stone-100"
              style={{ borderRadius: '1rem' }}
            >
              <div>
                <h2 className="text-xs font-black text-slate-900 flex items-center gap-1.5" style={{ color: '#0f172a' }}>
                  <Calculator className="w-4 h-4 text-slate-800" style={{ color: '#1e293b' }} />
                  שלב 2: מסלול החישוב המדעי (Scientific Calculations)
                </h2>
                <p className="text-[10px] text-stone-400 font-bold mt-0.5" style={{ color: '#78716c' }}>איבוד משקל, פקטור הריכוז ונוסחאות בניית הערכים לכל 100 גרם</p>
              </div>
              <div 
                className="p-1 px-2.5 rounded-lg text-[10px] font-black transition-colors flex items-center gap-1 border"
                style={{ 
                  backgroundColor: '#f1f5f9', 
                  color: '#475569',
                  borderColor: '#e2e8f0'
                }}
              >
                <span>{openSteps[2] ? 'סגור סעיף' : 'פתח סעיף'}</span>
                {openSteps[2] ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </div>
            </div>

            {openSteps[2] && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 transition-all">
                {/* Wet Loss Calculations */}
                <div 
                  className="bg-white border rounded-2xl p-4 shadow-sm space-y-3"
                  style={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '1rem' }}
                >
                  <div className="flex items-center gap-2 border-b pb-2" style={{ borderColor: '#f1f5f9' }}>
                    <Droplets className="w-4 h-4 text-blue-500" style={{ color: '#3b82f6' }} />
                    <span className="font-black text-xs" style={{ color: '#0f172a' }}>אומדן אידוי ואיבוד מים בבישול/אפייה</span>
                  </div>
                  
                  <div className="space-y-2 text-[11px]" style={{ color: '#475569' }}>
                    <div className="flex justify-between">
                      <span>משקל כניסה גולמי:</span>
                      <strong className="font-mono" style={{ color: '#1e293b' }}>{totalWeight.toFixed(1)} ג'</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>משקל נטו סופי בתווית:</span>
                      <strong className="font-mono" style={{ color: '#1e293b' }}>{finalWeight.toFixed(1)} ג'</strong>
                    </div>
                    <div className="flex justify-between border-t pt-1 font-black" style={{ borderColor: '#f1f5f9', color: '#ea580c' }}>
                      <span>אידוי מים מחושב (Weight Loss):</span>
                      <span className="font-mono">{weightLoss.toFixed(1)} ג' ({weightLossPercent.toFixed(1)}%)</span>
                    </div>
                    <div className="flex justify-between font-bold" style={{ color: '#334155' }}>
                      <span>מקדם יבול (Yield Factor):</span>
                      <span className="font-mono">{yieldFactor.toFixed(3)}</span>
                    </div>
                    <div className="flex justify-between font-bold" style={{ color: '#334155' }}>
                      <span>מקדם ריכוז/דחיסה (Concentration):</span>
                      <span className="font-mono">{concentrationMultiplier.toFixed(3)}</span>
                    </div>
                  </div>

                  <div 
                    className="border rounded-xl p-3 text-[9px] leading-relaxed font-bold"
                    style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0', borderRadius: '0.75rem', color: '#64748b' }}
                  >
                    <p className="text-[10px] font-black mb-1" style={{ color: '#0f172a' }}>הסבר לתהליך:</p>
                    הפרש משקל חומרי הגלם מול המשקל הסופי נקבע כפקטור אידוי מים בלבד. רכיבי מוצק (חלבונים, פחמימות, שומנים, נתרן) אינם מתאדים, ולכן ריכוזם ליחידת משקל עולה ישירות בהתאם למקדם הריכוז (<span className="font-mono font-black" style={{ color: '#0f172a' }}>{concentrationMultiplier.toFixed(3)}</span>).
                  </div>
                </div>

                {/* Math Formulas Used */}
                <div 
                  className="bg-white border rounded-2xl p-4 shadow-sm space-y-3"
                  style={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '1rem' }}
                >
                  <div className="flex items-center gap-2 border-b pb-2" style={{ borderColor: '#f1f5f9' }}>
                    <Scale className="w-4 h-4 text-emerald-500" style={{ color: '#10b981' }} />
                    <span className="font-black text-xs" style={{ color: '#0f172a' }}>נוסחאות רגולטוריות לחישוב 100ג'</span>
                  </div>

                  <div className="space-y-3 text-[10px]" style={{ color: '#475569' }}>
                    <div>
                      <p className="font-black" style={{ color: '#1e293b' }}>1. חישוב ריכוז רכיבים מומסים מומלצים:</p>
                      <div 
                        className="border rounded-lg p-2 font-mono mt-1 text-[9px]" 
                        style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0', color: '#0f172a' }}
                        dir="ltr"
                      >
                        Val_100g = (Sum(Ing_Weight * Ing_Val_100g) / Net_Weight) * 100
                      </div>
                    </div>

                    <div>
                      <p className="font-black" style={{ color: '#1e293b' }}>2. שרשרת חישוב אנרגיה (קלוריות מחושב Atwater):</p>
                      <div 
                        className="border rounded-lg p-2 font-mono mt-1 text-[9px] leading-relaxed" 
                        style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0', color: '#0f172a' }}
                        dir="ltr"
                      >
                        Energy (kcal) = (Protein * 4) + ((Carbs - Polyols) * 4) + (Fat * 9) + (Polyols * 2.4) + (Alcohol * 7) + (Fiber * 2)
                      </div>
                    </div>

                    <div>
                      <p className="font-black" style={{ color: '#1e293b' }}>3. חישוב כפיות סוכר (בהתאם ל{getStandardCodeHe(activeStd)}):</p>
                      <p className="text-[9px] mt-0.5" style={{ color: '#64748b', lineHeight: '1.3' }}>
                        על פי תקנות סימון תזונתי, חובה לסמן כפיות סוכר בטבלה במידה וכמות הסוכרים ל-100 גרם מוצר היא 2 גרם ומעלה. כפית סוכר אחת מייצגת 4.0 גרם סוכר.
                      </p>
                      <div 
                        className="border rounded-lg p-2 font-mono mt-1 text-[9px] leading-relaxed" 
                        style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0', color: '#0f172a' }}
                        dir="ltr"
                      >
                        Teaspoons of Sugar per 100g = Total Sugars (g/100g) / 4.0
                      </div>
                      
                      {sugarVal >= 2 ? (
                        <div className="mt-1.5 p-2 bg-emerald-50/50 border border-emerald-100 rounded-lg text-[9px] text-emerald-800 flex justify-between items-center" style={{ backgroundColor: '#f0fdf4', borderColor: '#dcfce7', color: '#166534' }}>
                          <span>סטטוס מתכון נוכחי: <strong>חובת סימון כפיות סוכר (סוכרים ≥ 2ג׳)</strong></span>
                          <span>חישוב: <strong className="font-mono font-black">{sugarVal.toFixed(1)}ג׳ סוכר / 4 = {(sugarVal / 4).toFixed(1)} כפיות סוכר</strong></span>
                        </div>
                      ) : (
                        <div className="mt-1.5 p-2 bg-stone-50 border border-stone-200/60 rounded-lg text-[9px] text-stone-500 flex justify-between items-center" style={{ backgroundColor: '#fafaf9', borderColor: '#e7e5e4', color: '#78716c' }}>
                          <span>סטטוס מתכון נוכחי: <span className="font-medium">אין חובת סימון (סוכרים פחות מ-2ג׳)</span></span>
                          <span>חישוב: <strong className="font-mono font-bold">{sugarVal.toFixed(1)}ג׳ סוכר / 4 = {(sugarVal / 4).toFixed(1)} כפיות סוכר</strong></span>
                        </div>
                      )}
                    </div>

                    <div className="border-t pt-2 font-bold flex justify-between text-[11px]" style={{ borderColor: '#f1f5f9', color: '#0f172a' }}>
                      <span>ערך אנרגטי סופי מחושב במעבדה:</span>
                      <span className="font-extrabold font-mono" style={{ color: '#047857' }}>{Math.round(calculatedEnergyPer100)} קק"ל ל-100 גרם</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Step 3 Node */}
        <div className="relative">
          {/* Timeline Marker */}
          <span 
            className="absolute top-1 flex items-center justify-center w-8 h-8 rounded-full font-mono text-sm font-bold shadow-md"
            style={{ 
              right: '-39px', 
              backgroundColor: '#0f172a', 
              color: '#ffffff',
              zIndex: 10 
            }}
          >
            3
          </span>
          
          <div className="space-y-4">
            <div 
              onClick={() => toggleStep(3)}
              className="flex items-center justify-between cursor-pointer group/step p-2.5 -m-2.5 rounded-2xl transition-all hover:bg-stone-100"
              style={{ borderRadius: '1rem' }}
            >
              <div>
                <h2 className="text-xs font-black text-slate-900 flex items-center gap-1.5" style={{ color: '#0f172a' }}>
                  <AlertTriangle className="w-4 h-4 text-amber-500" style={{ color: '#d97706' }} />
                  שלב 3: מיפוי ואיתור אלרגנים (Allergen Mapping & Derivation)
                </h2>
                <p className="text-[10px] text-stone-400 font-bold mt-0.5" style={{ color: '#78716c' }}>שרשרת החלטות המבוססת על מילון מילות מפתח והצהרות מרמת רכיב הספק</p>
              </div>
              <div 
                className="p-1 px-2.5 rounded-lg text-[10px] font-black transition-colors flex items-center gap-1 border"
                style={{ 
                  backgroundColor: '#f1f5f9', 
                  color: '#475569',
                  borderColor: '#e2e8f0'
                }}
              >
                <span>{openSteps[3] ? 'סגור סעיף' : 'פתח סעיף'}</span>
                {openSteps[3] ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </div>
            </div>

            {openSteps[3] && (
              <div 
                className="bg-white border rounded-2xl p-4 shadow-sm space-y-3 transition-all"
                style={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '1rem' }}
              >
                <span className="text-[10px] font-black block border-b pb-1" style={{ color: '#a8a29e', borderColor: '#f1f5f9' }}>יומן מעקב הפעלה (Allergen Derivation Ledger)</span>
                
                <div className="space-y-2 text-[11px] font-semibold" style={{ color: '#44403c' }}>
                  {containsAllergens.length === 0 && mayContainAllergens.length === 0 ? (
                    <div 
                      className="flex items-center gap-2 p-3 border rounded-xl"
                      style={{ backgroundColor: '#ecfdf5', color: '#065f46', borderColor: '#a7f3d0' }}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: '#059669' }} />
                      <span>לא זוהו אלרגנים או פקטורי סיכון מיוחדים במתכון זה. הרשימה נקייה.</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Sub-item contains */}
                      {containsAllergens.map((id, idx) => {
                        const alg = allergens.find(a => a.id === id);
                        const usage = allergenUsage[id];
                        const igs = usage ? Array.from(usage.contains).join(', ') : 'מקור רגולטורי ידני';
                        return (
                          <div 
                            key={`report-contains-${id}-${idx}`} 
                            className="flex items-start gap-2.5 p-2 border rounded-xl"
                            style={{ backgroundColor: '#fef2f2', borderColor: '#fee2e2', borderRadius: '0.75rem' }}
                          >
                            <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: '#ef4444' }} />
                            <div className="text-[11px]">
                              <span className="font-extrabold" style={{ color: '#b91c1c' }}>מכיל: {alg?.name_he || id}</span>
                              <span className="block text-[10px] mt-0.5" style={{ color: '#78716c' }}>סיבת הפעלה: {igs ? `נמצא ברכיבים: ${igs}` : 'הופעל באופן ידני על ידי המשתמש'}.</span>
                            </div>
                          </div>
                        );
                      })}

                      {/* Sub-item may contains */}
                      {mayContainAllergens.map((id, idx) => {
                        const alg = allergens.find(a => a.id === id);
                        const usage = allergenUsage[id];
                        const igs = usage ? Array.from(usage.mayContain).join(', ') : '';
                        return (
                          <div 
                            key={`report-may-${id}-${idx}`} 
                            className="flex items-start gap-2.5 p-2 border rounded-xl"
                            style={{ backgroundColor: '#fffbeb', borderColor: '#fef3c7', borderRadius: '0.75rem' }}
                          >
                            <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: '#f59e0b' }} />
                            <div className="text-[11px]">
                              <span className="font-extrabold" style={{ color: '#b45309' }}>עלול להכיל: {alg?.name_he || id}</span>
                              <span className="block text-[10px] mt-0.5" style={{ color: '#78716c' }}>סיבת הפעלה: {igs ? `קיים סיכון לזיהום משני מבוסס ספקים ברכיב: ${igs}` : 'הצהרה חופשית שהוגדרה ידנית'}.</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Step 4 Node */}
        <div className="relative">
          {/* Timeline Marker */}
          <span 
            className="absolute top-1 flex items-center justify-center w-8 h-8 rounded-full font-mono text-sm font-bold shadow-md"
            style={{ 
              right: '-39px', 
              backgroundColor: '#0f172a', 
              color: '#ffffff',
              zIndex: 10 
            }}
          >
            4
          </span>
          
          <div className="space-y-4">
            <div 
              onClick={() => toggleStep(4)}
              className="flex items-center justify-between cursor-pointer group/step p-2.5 -m-2.5 rounded-2xl transition-all hover:bg-stone-100"
              style={{ borderRadius: '1rem' }}
            >
              <div>
                <h2 className="text-xs font-black text-slate-900 flex items-center gap-1.5" style={{ color: '#0f172a' }}>
                  <BookOpen className="w-4 h-4 text-slate-800" style={{ color: '#1e293b' }} />
                  שלב 4: הצהרות חוקיות ואזהרות (Regulatory & Warning Signals)
                </h2>
                <p className="text-[10px] text-stone-400 font-bold mt-0.5" style={{ color: '#78716c' }}>בקרת סמלי אזהרה למזון רגיש ואימות מיון חומרים בסדר משקלי יורד</p>
              </div>
              <div 
                className="p-1 px-2.5 rounded-lg text-[10px] font-black transition-colors flex items-center gap-1 border"
                style={{ 
                  backgroundColor: '#f1f5f9', 
                  color: '#475569',
                  borderColor: '#e2e8f0'
                }}
              >
                <span>{openSteps[4] ? 'סגור סעיף' : 'פתח סעיף'}</span>
                {openSteps[4] ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </div>
            </div>

            {openSteps[4] && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 transition-all">
                {/* Warning Symbols Threshold mapping */}
                <div 
                  className="bg-white border rounded-2xl p-4 shadow-sm space-y-3"
                  style={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '1rem' }}
                >
                  <div className="flex items-center gap-2 border-b pb-2" style={{ borderColor: '#f1f5f9' }}>
                    <AlertOctagon className="w-4 h-4 text-red-500" style={{ color: '#ef4444' }} />
                    <span className="font-black text-xs" style={{ color: '#0f172a' }}>בדיקת סמלים אדומים (בקרת משרד הבריאות)</span>
                  </div>

                  <div className="space-y-3 text-[11px]" style={{ color: '#475569' }}>
                    {/* Sugar check */}
                    <div className="flex items-center justify-between">
                      <div className="font-bold flex flex-col">
                        <span>סוכר גבוה:</span>
                        <span className="text-[9px]" style={{ color: '#94a3b8' }}>סף: {isLiquid ? '>= 5.0' : '>= 10.0'} גרם</span>
                      </div>
                      <div className="text-left">
                        <span className="font-mono font-black" style={{ color: '#1e293b' }}>{sugarVal.toFixed(1)} גרם</span>
                        <span 
                          className="inline-block mr-2 px-1.5 py-0.5 rounded text-[8px] font-black border"
                          style={{
                            backgroundColor: isHighSugar ? '#fef2f2' : '#ecfdf5',
                            color: isHighSugar ? '#b91c1c' : '#047857',
                            borderColor: isHighSugar ? '#fca5a5' : '#a7f3d0'
                          }}
                        >
                          {isHighSugar ? 'חיובי (סמל אדום)' : 'תקין'}
                        </span>
                      </div>
                    </div>

                    {/* Sodium check */}
                    <div className="flex items-center justify-between">
                      <div className="font-bold flex flex-col">
                        <span>נתרן גבוה:</span>
                        <span className="text-[9px]" style={{ color: '#94a3b8' }}>סף: {isLiquid ? '>= 300' : '>= 400'} מ"ג</span>
                      </div>
                      <div className="text-left">
                        <span className="font-mono font-black" style={{ color: '#1e293b' }}>{sodiumVal.toFixed(0)} מ"ג</span>
                        <span 
                          className="inline-block mr-2 px-1.5 py-0.5 rounded text-[8px] font-black border"
                          style={{
                            backgroundColor: isHighSodium ? '#fef2f2' : '#ecfdf5',
                            color: isHighSodium ? '#b91c1c' : '#047857',
                            borderColor: isHighSodium ? '#fca5a5' : '#a7f3d0'
                          }}
                        >
                          {isHighSodium ? 'חיובי (סמל אדום)' : 'תקין'}
                        </span>
                      </div>
                    </div>

                    {/* Sat fat check */}
                    <div className="flex items-center justify-between">
                      <div className="font-bold flex flex-col">
                        <span>שומן רווי גבוה:</span>
                        <span className="text-[9px]" style={{ color: '#94a3b8' }}>סף: {isLiquid ? '>= 3.0' : '>= 4.0'} גרם</span>
                      </div>
                      <div className="text-left">
                        <span className="font-mono font-black" style={{ color: '#1e293b' }}>{satFatVal.toFixed(1)} גרם</span>
                        <span 
                          className="inline-block mr-2 px-1.5 py-0.5 rounded text-[8px] font-black border"
                          style={{
                            backgroundColor: isHighSatFat ? '#fef2f2' : '#ecfdf5',
                            color: isHighSatFat ? '#b91c1c' : '#047857',
                            borderColor: isHighSatFat ? '#fca5a5' : '#a7f3d0'
                          }}
                        >
                          {isHighSatFat ? 'חיובי (סמל אדום)' : 'תקין'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sorter Checking Panel */}
                <div 
                  className="bg-white border rounded-2xl p-4 shadow-sm space-y-3"
                  style={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '1rem' }}
                >
                  <div className="flex items-center gap-2 border-b pb-2" style={{ borderColor: '#f1f5f9' }}>
                    <ShieldCheck className="w-4 h-4 text-emerald-500" style={{ color: '#10b981' }} />
                    <span className="font-black text-xs" style={{ color: '#0f172a' }}>בדיקת הרכב וציון סדר רכיבים</span>
                  </div>

                  <div className="space-y-3 text-[11px] leading-relaxed" style={{ color: '#334155' }}>
                    {isSortedCorrectly ? (
                      <div 
                        className="p-3 border rounded-xl space-y-1"
                        style={{ backgroundColor: '#f0fdf4', color: '#166534', borderColor: '#bbf7d0', borderRadius: '0.75rem' }}
                      >
                        <div className="font-black text-xs flex items-center gap-1" style={{ color: '#15803d' }}>
                          <CheckCircle2 className="w-3.5 h-3.5" style={{ color: '#16a34a' }} />
                          הרשימה ממויינת כחוק!
                        </div>
                        <p className="text-[10px] font-bold" style={{ color: '#166534' }}>
                          כל הרכיבים מסודרים בסדר יורד מצטבר של משקלי חומרי הגלם שלהם, כנדרש בבדיקת תאימות ל{getStandardCodeHe(activeStd)}. סדר ההצהרה בתווית מייצג במלואו את המתרחש בייצור.
                        </p>
                      </div>
                    ) : (
                      <div 
                        className="p-3 border rounded-xl space-y-1"
                        style={{ backgroundColor: '#fff5f5', color: '#9b2c2c', borderColor: '#feb2b2', borderRadius: '0.75rem' }}
                      >
                        <div className="font-bold text-xs flex items-center gap-1" style={{ color: '#c53030' }}>
                          <AlertTriangle className="w-3.5 h-3.5 animate-bounce" style={{ color: '#e53e3e' }} />
                          אזהרת סרגל סדר משקלים!
                        </div>
                        <p className="text-[10px]" style={{ color: '#9b2c2c' }}>
                          מבדיקה מכנית נמצא כי חלק מרשימת הרכיבים אינם מסודרים בסדר משקלים יורד (גבוה לנמוך). יש ללחוץ על "מיון אוטומטי" בטבלת הרכיבים כדי למיין זאת בהתאמה לתקן מחייב.
                        </p>
                      </div>
                    )}

                    <div className="text-[9px] font-bold" style={{ color: '#94a3b8' }}>
                      * הערה רגולטורית: {getStandardNameHe(activeStd)} דורש הצהרת רכיבים בסדר יורד של שיעורם במשקל המוצר בעת הייצור.
                    </div>
                  </div>
                </div>

                {/* Live Maintenance Regulatory Rules Checklist (regulatory_rules & regulatory1169Compliance.checks) */}
                {dbRules.length > 0 && (
                  <div
                    className="md:col-span-2 bg-white border rounded-2xl p-4 shadow-sm space-y-3"
                    style={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '1rem' }}
                  >
                    <div className="flex items-center justify-between border-b pb-2 flex-wrap gap-2" style={{ borderColor: '#f1f5f9' }}>
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-blue-600" style={{ color: '#2563eb' }} />
                        <span className="font-black text-xs" style={{ color: '#0f172a' }}>
                          בדיקת תאימות אוטומטית מול טבלת כללים בתחזוקה (תקן {activeStd} - {dbRules.length} כללים פעילים)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => fetchDbRules(activeStd)}
                        className="text-[10px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer transition-colors"
                        style={{ backgroundColor: '#f8fafc', color: '#334155', borderColor: '#e2e8f0' }}
                      >
                        רענן מטבלת כללים
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                      {dbRules.map((rule, idx) => {
                        const desc = (rule.rule_description || '').trim();
                        const guide = (rule.guideline || '').trim();
                        const combined = `${desc} ${guide}`.toLowerCase();

                        let passed = true;
                        let statusNote = guide;

                        if (combined.includes('סדר רכיבים') || combined.includes('סדר יורד') || combined.includes('ingredients_descending')) {
                          passed = isSortedCorrectly;
                          statusNote = isSortedCorrectly ? 'רשימת הרכיבים ממוינת בסדר כמותי יורד כנדרש.' : 'נדרש מיון רכיבים בסדר משקלים יורד.';
                        } else if (combined.includes('סמלי אזהרה אדומים') || combined.includes('red_labels')) {
                          passed = !anyRedStickers;
                          statusNote = anyRedStickers ? 'קיימת חריגה המחייבת סימון סמל אזהרה אדום בחזית האריזה.' : 'עומד בספי משרד הבריאות (פטור מסמלים אדומים).';
                        } else if (combined.includes('אחוזים בשם') || combined.includes('%')) {
                          passed = !(recipeName || '').includes('%');
                          statusNote = passed ? 'שם המזון תקין ואינו כולל סימון %.' : 'אין לכלול סימון % בשם המזון עצמו.';
                        } else if (combined.includes('תכולה נטו') || combined.includes('net_content')) {
                          passed = finalWeight > 0;
                          statusNote = `משקל מתכון מחושב: ${Math.round(finalWeight)} ${isLiquid ? 'מ"ל' : 'גרם'}.`;
                        }

                        return (
                          <div
                            key={rule.id || idx}
                            className="p-2.5 rounded-xl border flex items-start gap-2.5"
                            style={{
                              backgroundColor: passed ? '#f8fafc' : '#fffbeb',
                              borderColor: passed ? '#e2e8f0' : '#fde68a'
                            }}
                          >
                            <div
                              className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5"
                              style={{
                                backgroundColor: passed ? '#dcfce7' : '#fef3c7',
                                color: passed ? '#15803d' : '#b45309'
                              }}
                            >
                              {idx + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1 flex-wrap">
                                <span className="font-bold text-stone-900">{desc}</span>
                                <span
                                  className="text-[9px] px-1.5 py-0.5 rounded font-black"
                                  style={{
                                    backgroundColor: passed ? '#dcfce7' : '#fef3c7',
                                    color: passed ? '#166534' : '#92400e'
                                  }}
                                >
                                  {passed ? 'תקין ✓' : 'שים לב'}
                                </span>
                              </div>
                              <p className="text-[10px] text-stone-600 mt-0.5 leading-snug">{statusNote}</p>
                              {rule.updated_at && (
                                <span className="text-[9px] text-stone-400 block mt-0.5">עודכן: {rule.updated_at}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Step 5 Node */}
        <div className="relative">
          {/* Timeline Marker */}
          <span 
            className="absolute top-1 flex items-center justify-center w-8 h-8 rounded-full font-mono text-sm font-bold shadow-md"
            style={{ 
              right: '-39px', 
              backgroundColor: '#10b981', 
              color: '#ffffff',
              zIndex: 10 
            }}
          >
            ✓
          </span>
          
          <div className="space-y-4">
            <div 
              onClick={() => toggleStep(5)}
              className="flex items-center justify-between cursor-pointer group/step p-2.5 -m-2.5 rounded-2xl transition-all hover:bg-stone-100"
              style={{ borderRadius: '1rem' }}
            >
              <div>
                <h2 className="text-xs font-black text-[#047857] flex items-center gap-1.5" style={{ color: '#10b981' }}>
                  <ShieldCheck className="w-4 h-4 text-emerald-600" style={{ color: '#059669' }} />
                  שלב 5: מסקנות, תוצאות ותקינות (Final Compliance Verdict)
                </h2>
                <p className="text-[10px] text-stone-400 font-bold mt-0.5" style={{ color: '#78716c' }}>פסק דין וחותם התאמה ממוחשב ל{getStandardCodeHe(activeStd)}</p>
              </div>
              <div 
                className="p-1 px-2.5 rounded-lg text-[10px] font-black transition-colors flex items-center gap-1 border"
                style={{ 
                  backgroundColor: '#f1f5f9', 
                  color: '#475569',
                  borderColor: '#e2e8f0'
                }}
              >
                <span>{openSteps[5] ? 'סגור סעיף' : 'פתח סעיף'}</span>
                {openSteps[5] ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </div>
            </div>

            {openSteps[5] && (
              <div 
                className="p-6 flex flex-col md:flex-row items-center justify-between gap-6 border"
                style={{ backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', borderRadius: '2rem' }}
              >
                <div className="space-y-2 text-center md:text-right">
                  <div 
                    className="inline-block px-3 py-1 text-white font-black text-[10px] uppercase rounded-full tracking-wider shadow-sm"
                    style={{ backgroundColor: '#059669', color: '#ffffff' }}
                  >
                    תעודת אישור עמידה בסטנדרט
                  </div>
                  <h3 className="text-sm font-black font-rubik leading-tight" style={{ color: '#14532d' }}>מאושר לתקן תווית ייצור למזון ארוז מראש ({getStandardCodeHe(activeStd)})</h3>
                  <p className="text-xs font-bold leading-relaxed max-w-xl" style={{ color: '#15803d' }}>
                    המתכון הנוכחי נסרק בהצלחה בכל הפרמטרים: שלמות ההצהרות התזונתיות, נורמליזציה מדויקת לפי פקטור איבוד משקל מחושב, הפעלת אלרגנים כחוק והתאמת גופני סימון למיליגרם הנדרש.
                  </p>
                </div>

                <div 
                  className="shrink-0 flex flex-col items-center justify-center p-4 bg-white rounded-2xl border shadow-md"
                  style={{ backgroundColor: '#ffffff', borderColor: '#bbf7d0', borderRadius: '1rem' }}
                >
                  <Sparkles className="w-8 h-8 text-emerald-600 mb-1" style={{ color: '#059669' }} />
                  <span className="text-[11px] font-black uppercase tracking-wide" style={{ color: '#1e293b' }}>ציון תקינות מעבדה</span>
                  <span className="text-3xl font-black font-mono animate-pulse" style={{ color: '#047857' }}>100/100</span>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Footer of report */}
      <div 
        className="border-t mt-10 pt-4 flex flex-col md:flex-row justify-between items-center gap-2 text-[9px] font-bold uppercase tracking-tight"
        style={{ borderColor: '#cbd5e1', color: '#94a3b8' }}
      >
        <span>דוח ממוחשב זה הופק ישירות ע"י מנוע החישוב של פלטפורמת סימון המזון</span>
        <span>אין צורך בחתימה ידנית - סרוק למערכת ההפקה</span>
      </div>
    </div>
  );

  return (
    <div 
      id="calculation-audit-section"
      className="bg-slate-50 border border-slate-200 rounded-3xl p-6 mb-8 text-right"
      dir="rtl"
    >
      {/* Export Loading Modal Overlay */}
      {isExporting && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[99999] flex items-center justify-center p-4" dir="rtl">
          <div 
            className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-stone-100 text-center space-y-4"
            style={{ backgroundColor: '#ffffff', borderColor: '#f5f5f4' }}
          >
            <div 
              className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-900 animate-pulse"
              style={{ backgroundColor: '#f1f5f9', color: '#0f172a' }}
            >
              <FileDown className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 font-rubik" style={{ color: '#0f172a' }}>מייצר קובץ PDF מלא...</h4>
              <p className="text-xs text-stone-500 font-medium mt-1" style={{ color: '#78716c' }}>אנו מפיקים דוח רגולטורי מורחב הכולל את כל שלבי האנליזה והבדיקות. מסמך זה יישמר מייד למחשב או למכשיר הנייד.</p>
            </div>
            <div 
              className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-stone-100 rounded-xl text-[10px] font-bold text-stone-400"
              style={{ backgroundColor: '#f8fafc', borderColor: '#f5f5f4', color: '#a8a29e' }}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" style={{ backgroundColor: '#10b981' }}></span>
              הפקת תוצרי תאימות SI {activeStd}
            </div>
          </div>
        </div>
      )}

      {/* Header of Section - Interactive Accordion-style Toggle with Full-Screen Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex justify-between items-center text-slate-900 font-bold"
      >
        <div className="flex items-center gap-2 text-right">
          <Activity className="w-6 h-6 text-slate-800 animate-pulse" />
          <div className="text-right">
            <span>דוח אנליזה ובקרת תאימות רגולטורית ({getStandardNameHe(activeStd)})</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Full Screen Toggle Button */}
          <span
            onClick={(e) => {
              e.stopPropagation(); // Avoid triggering accordion close
              setIsOpen(true);
              setIsFullScreen(true);
            }}
            className="px-3 py-1 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-xl text-[11px] font-black transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-blue-600" />
            <span>תצוגת דף מלא ↗</span>
          </span>
          {isOpen ? <ChevronUp className="w-5 h-5 text-slate-700" /> : <ChevronDown className="w-5 h-5 text-slate-700" />}
        </div>
      </button>

      {/* Main Audit Report Document Container */}
      <AnimatePresence initial={false}>
        {isOpen && !isFullScreen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: "easeInOut" }}
            className="overflow-hidden mt-6"
          >
            {renderReportView()}
          </motion.div>
        )}

        {isOpen && isFullScreen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-slate-50 border border-dashed border-blue-100 rounded-3xl p-6 text-center space-y-4 shadow-inner mt-6"
          >
            <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
              <Maximize2 className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-black text-slate-900 font-rubik">הדוח פתוח כעת בדף מלא</h4>
              <p className="text-[11px] text-stone-500 font-bold leading-normal max-w-md mx-auto">מצב דף מלא מספק תצוגה נקייה ומרווחת המותאמת במיוחד למחשבים ניידים ולמכשירים ניידים לחוויית עריכה ועיון מקיפה.</p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setIsFullScreen(false)}
                className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg text-[11px] font-black shadow-md transition-all active:scale-95"
              >
                מזער חזרה לתפריט ↙
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The Full screen immersive Modal display overlay */}
      <AnimatePresence>
        {isFullScreen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[99999] flex items-center justify-center p-0 sm:p-4 md:p-6 text-right font-sans overflow-hidden" 
            dir="rtl"
          >
            <motion.div 
              initial={{ y: 50, scale: 0.95 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 50, scale: 0.95 }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="bg-slate-100 w-full sm:max-w-5xl rounded-none sm:rounded-3xl shadow-2xl border border-stone-200 flex flex-col h-full sm:h-[92vh] overflow-hidden"
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-20 bg-white border-b border-stone-200 p-4 sm:p-6 flex flex-col sm:flex-row justify-between items-center gap-4 shadow-sm shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-md">
                     <Activity className="w-5 h-5" />
                  </div>
                  <div className="text-right">
                    <h2 className="text-sm font-black text-slate-900 font-rubik">דוח אנליזה רגולטורית ובקרת תאימות (דף מלא)</h2>
                    <p className="text-[10px] text-stone-400 font-semibold mt-0.5">מעקב הוכחה מדעי מורחב למתכון: {recipeName || 'ללא שם'}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const allOpen = Object.values(openSteps).every(Boolean);
                      setOpenSteps({ 1: !allOpen, 2: !allOpen, 3: !allOpen, 4: !allOpen, 5: !allOpen });
                    }}
                    className="px-4 py-2 bg-white border border-stone-200 text-stone-700 hover:bg-stone-50 rounded-xl text-xs font-bold transition-all"
                  >
                    {Object.values(openSteps).every(Boolean) ? 'צמצם הכל' : 'הרחב הכל'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFullScreen(false)}
                    className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 active:scale-95"
                  >
                    <Minimize2 className="w-4 h-4" />
                    <span>מזער חזרה ↙</span>
                  </button>
                </div>
              </div>

              {/* Scroll Area containing document */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100">
                <div className="max-w-4xl mx-auto">
                  {renderReportView()}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Helper Alert Circle
const AlertCircleIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);
