import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Calculator,
  Info,
  CheckCircle2,
  AlertTriangle,
  Scale,
  FileText,
  Sparkles,
  ArrowLeft,
  ChevronLeft
} from 'lucide-react';
import {
  NutrientCalculationDetails,
  getNutrientCalculationDetails
} from '../utils/labelNutrientCalculations';

interface NutrientCalculationModalProps {
  isOpen: boolean;
  onClose: () => void;
  nutrientKey: string | null;
  inspectionResult: any;
  sourceLabelTitle?: string;
  importerMode?: boolean;
}

export const NutrientCalculationModal: React.FC<NutrientCalculationModalProps> = ({
  isOpen,
  onClose,
  nutrientKey,
  inspectionResult,
  sourceLabelTitle,
  importerMode
}) => {
  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'auto';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !nutrientKey || !inspectionResult) {
    return null;
  }

  const details: NutrientCalculationDetails = getNutrientCalculationDetails(
    nutrientKey,
    inspectionResult,
    sourceLabelTitle,
    importerMode
  );

  return createPortal(
    <div
      id="nutrient-calculation-modal"
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-stone-950/80 backdrop-blur-sm"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-6 bg-gradient-to-r from-stone-900 to-stone-800 text-white">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-amber-300 border border-white/10 shrink-0">
              <Calculator className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/30">
                  הסבר חישוב רגולטורי
                </span>
                <span className="text-xs text-stone-400">ת"י 1169</span>
              </div>
              <h3 className="text-xl font-black text-white mt-1">
                {details.nameHe}
              </h3>
              <p className="text-xs text-stone-300 mt-0.5">
                {details.nameEn} • יחידת מידה: {details.unit}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
            title="סגור חלון (ESC)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Section 1: Original Source Data Detected */}
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>הנתון שזוהה בתמונת התווית המקורית</span>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                {details.sourceLabelData.sourceStandard}
              </span>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs text-stone-500 block">ערך מקורי שחולץ:</span>
                <span className="text-base font-black text-stone-900">
                  {details.sourceLabelData.rawSourceValue}
                </span>
              </div>
              <div className="text-left">
                <span className="text-xs text-stone-500 block">ערך מוצג בטבלה (1169):</span>
                <span className="text-base font-black text-emerald-700">
                  {details.roundingRule.finalFormattedValue}
                </span>
              </div>
            </div>

            {details.sourceLabelData.notes && (
              <p className="text-xs text-stone-600 flex items-start gap-1.5 pt-1">
                <Info className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                <span>{details.sourceLabelData.notes}</span>
              </p>
            )}
          </div>

          {/* Section 2: Step-by-Step Calculation */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>שלבי החישוב וההמרות שלב-אחר-שלב</span>
            </div>

            <div className="space-y-3">
              {details.steps.map((step) => (
                <div
                  key={`step-${step.stepNumber}`}
                  className="border border-stone-200 rounded-2xl p-4 bg-white hover:border-stone-300 transition-colors shadow-sm"
                >
                  <div className="flex items-center gap-2.5 mb-2">
                    <span className="w-6 h-6 rounded-full bg-stone-900 text-white text-xs font-black flex items-center justify-center shrink-0">
                      {step.stepNumber}
                    </span>
                    <h4 className="font-bold text-sm text-stone-900">
                      {step.title}
                    </h4>
                  </div>

                  {step.formula && (
                    <div className="mb-2 bg-stone-100 rounded-xl px-3 py-2 border border-stone-200 text-xs font-mono text-stone-800">
                      <span className="text-stone-500 font-sans block text-[10px] mb-0.5">נוסחה רגולטורית:</span>
                      {step.formula}
                    </div>
                  )}

                  {step.numericApplication && (
                    <div className="mb-2 bg-amber-50/80 rounded-xl px-3 py-2 border border-amber-200 text-xs font-bold text-stone-900">
                      <span className="text-amber-800 font-sans block text-[10px] mb-0.5">הצבה מספרית בפועל:</span>
                      {step.numericApplication}
                    </div>
                  )}

                  <p className="text-xs text-stone-600 leading-relaxed">
                    {step.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Official Rounding Rule per Standard 1169 */}
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4.5 space-y-2">
            <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
              <Scale className="w-4 h-4 text-emerald-600" />
              <span>כלל העיגול הרשמי לפי ת"י 1169</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="bg-white p-3 rounded-xl border border-stone-200">
                <span className="text-[11px] text-stone-500 block">מדרגת העיגול בתקן:</span>
                <span className="text-xs font-bold text-stone-900">
                  {details.roundingRule.officialTier}
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-stone-200">
                <span className="text-[11px] text-stone-500 block">תוצאה מעוגלת סופית:</span>
                <span className="text-sm font-black text-emerald-700">
                  {details.roundingRule.finalFormattedValue}
                </span>
              </div>
            </div>
            <p className="text-xs text-stone-600 pt-1">
              {details.roundingRule.explanation}
            </p>
          </div>

          {/* Section 4: Red Warning Label Analysis (Front of Pack) */}
          {details.redLabelAnalysis && (
            <div
              className={`rounded-2xl p-4.5 border ${
                details.redLabelAnalysis.status === 'exceeded'
                  ? 'bg-red-50/80 border-red-200 text-red-950'
                  : 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  {details.redLabelAnalysis.status === 'exceeded' ? (
                    <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  <span>בדיקת סמל אזהרה אדום בחזית (תקנות משרד הבריאות)</span>
                </div>
                {details.redLabelAnalysis.badgeName && details.redLabelAnalysis.status === 'exceeded' && (
                  <span className="text-xs font-black px-2.5 py-1 rounded-full bg-red-600 text-white shadow-sm">
                    סמל אדום: {details.redLabelAnalysis.badgeName}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 mb-2 text-xs">
                <div className="bg-white/80 p-2.5 rounded-xl border border-black/5">
                  <span className="text-stone-500 block text-[10px]">סף משרד הבריאות למזון מוצק:</span>
                  <span className="font-bold text-stone-900">{details.redLabelAnalysis.thresholdText}</span>
                </div>
                <div className="bg-white/80 p-2.5 rounded-xl border border-black/5">
                  <span className="text-stone-500 block text-[10px]">ערך במוצר ל-100 גרם:</span>
                  <span className="font-bold text-stone-900">{details.redLabelAnalysis.actualText}</span>
                </div>
              </div>

              <p className="text-xs leading-relaxed">
                {details.redLabelAnalysis.message}
              </p>
            </div>
          )}

          {/* Section 5: Standard Comparison (Source vs 1169) */}
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4.5 space-y-2">
            <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
              <FileText className="w-4 h-4 text-purple-600" />
              <span>התאמה רגולטורית לתקן ת"י 1169 ומשמעות ההמרה</span>
            </div>
            <p className="text-xs text-stone-700 font-medium">
              {details.standardsComparison.differenceSummary}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
              <div className="bg-white p-3 rounded-xl border border-stone-200">
                <span className="font-bold text-stone-800 block mb-1 text-[11px] text-amber-800">בתווית המקור (לפני התאמה):</span>
                <span className="text-stone-600">{details.standardsComparison.standard1145Rule}</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-stone-200">
                <span className="font-bold text-stone-800 block mb-1 text-[11px] text-emerald-800">תקן ת"י 1169 (תווית מוצעת):</span>
                <span className="text-stone-600">{details.standardsComparison.standard1169Rule}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
          <span className="text-xs text-stone-500">
            לחץ ESC או לחץ מחוץ לחלון לסגירה
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-colors shadow-sm"
          >
            הבנתי, סגור
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
