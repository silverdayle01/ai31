import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Printer, 
  Save, 
  History, 
  FileText, 
  Maximize2, 
  Minimize2, 
  X, 
  Settings2, 
  Layers, 
  Palette,
  AlertTriangle,
  ChevronLeft
} from 'lucide-react';
import { AllergenMaster, LabelVersion } from '../types';

interface PrinterPreset {
  id: string;
  name: string;
  width: string;
  height: string;
  dpi: number;
}

const PRINTER_PRESETS: PrinterPreset[] = [
  { id: 'zebra-standard', name: 'סטנדרט (100x150mm)', width: '100mm', height: '150mm', dpi: 203 },
  { id: 'zebra-small', name: 'קטן (50x70mm)', width: '50mm', height: '70mm', dpi: 203 },
  { id: 'brother-dk', name: 'Brother DK (29x90mm)', width: '29mm', height: '90mm', dpi: 300 },
  { id: 'custom', name: 'הגדרה ידנית', width: '100mm', height: '150mm', dpi: 300 },
];

interface AllergenLabelProps {
  recipeName: string;
  contains: string[];
  mayContain: string[];
  allergensMaster: any[]; // Changed to any[] to avoid strict type mismatch during development
  onSaveVersion?: (title: string) => Promise<void>;
  labelVersions?: LabelVersion[];
  onLoadVersion?: (version: any) => void;
  isArabicEnabledProp?: boolean;
  declarations?: string[];
  declarationsMaster?: any[];
}

const CHOKING_WARNING_ID = 'decl_choking'; // Assuming this is consistent or we can identify it by text

export const AllergenLabel: React.FC<AllergenLabelProps> = ({
  recipeName,
  contains,
  mayContain,
  allergensMaster,
  onSaveVersion,
  labelVersions = [],
  onLoadVersion,
  isArabicEnabledProp = false,
  declarations = [],
  declarationsMaster = []
}) => {
  const [showPrintOptions, setShowPrintOptions] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [versionTitle, setVersionTitle] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<PrinterPreset>(PRINTER_PRESETS[0]);
  const [printQuantity, setPrintQuantity] = useState(1);
  const [printColor, setPrintColor] = useState<'bw' | 'color'>('bw');
  const [showBorder, setShowBorder] = useState(true);
  const [isTranslateDeclarationsEnabled, setIsTranslateDeclarationsEnabled] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const subAllergensMapHe: Record<string, string> = {
    '1_wheat': 'חיטה (גלוטן)',
    '1_spelt': 'כוסמין (גלוטן)',
    '1_kamut': 'קמוט (גלוטן)',
    '1_rye': 'שיפון (גלוטן)',
    '1_barley': 'שעורה (גלוטן)',
    '1_oats': 'שיבולת שועל (גלוטן)',
    '8_almond': 'שקד',
    '8_hazelnut': 'אגוז לוז',
    '8_walnut': 'אגוז מלך',
    '8_cashew': 'אגוז קשיו',
    '8_pecan': 'אגוז פקאן',
    '8_brazil': 'אגוז ברזיל',
    '8_pistachio': 'פיסטוק',
    '8_macadamia': 'אגוז מקדמיה',
  };

  const subAllergensMapAr: Record<string, string> = {
    '1_wheat': 'القمح (الغلوتين)',
    '1_spelt': 'الحنطة (الغلوتين)',
    '1_kamut': 'القمح الكاموت (الغلوتين)',
    '1_rye': 'الجاودار (الغلوتين)',
    '1_barley': 'الشعير (الغلوتين)',
    '1_oats': 'الشوفان (الغلوتين)',
    '8_almond': 'اللوز',
    '8_hazelnut': 'البندق',
    '8_walnut': 'عين الجمل (الجوز)',
    '8_cashew': 'الكاجو',
    '8_pecan': 'البقان',
    '8_brazil': 'الجوز البرازيلي',
    '8_pistachio': 'الفستق',
    '8_macadamia': 'الماكاديميا',
  };

  const getAllergenNamesHe = (ids: string[]) => {
    return ids.map(id => {
      if (subAllergensMapHe[id]) return subAllergensMapHe[id];
      const allergen = allergensMaster.find(a => String(a.id) === String(id));
      return allergen?.name_he || allergen?.nameHe || id;
    });
  };

  const getAllergenNamesAr = (ids: string[]) => {
    return ids.map(id => {
      if (subAllergensMapAr[id]) return subAllergensMapAr[id];
      const allergen = allergensMaster.find(a => String(a.id) === String(id));
      return allergen?.name_ar || allergen?.nameAr || allergen?.name_he || allergen?.nameHe || id;
    });
  };

  const resolveLabelAllergenIds = (ids: string[]) => {
    if (!ids || ids.length === 0) return [];
    const resolved = new Set<string>();
    const nameToSearch = (recipeName || '').toLowerCase();
    
    ids.forEach(id => {
      if (id === '1') {
        let added = false;
        if (nameToSearch.includes('חיטה')) { resolved.add('1_wheat'); added = true; }
        if (nameToSearch.includes('כוסמין')) { resolved.add('1_spelt'); added = true; }
        if (nameToSearch.includes('קמוט')) { resolved.add('1_kamut'); added = true; }
        if (nameToSearch.includes('שיפון')) { resolved.add('1_rye'); added = true; }
        if (nameToSearch.includes('שעורה')) { resolved.add('1_barley'); added = true; }
        if (nameToSearch.includes('שיבולת שועל') || nameToSearch.includes('שבולת שועל')) { resolved.add('1_oats'); added = true; }
        if (!added) resolved.add('1_wheat');
      } else if (id === '8') {
        let added = false;
        if (nameToSearch.includes('שקד')) { resolved.add('8_almond'); added = true; }
        if (nameToSearch.includes('לוז')) { resolved.add('8_hazelnut'); added = true; }
        if (nameToSearch.includes('מלך')) { resolved.add('8_walnut'); added = true; }
        if (nameToSearch.includes('קשיו')) { resolved.add('8_cashew'); added = true; }
        if (nameToSearch.includes('פקאן')) { resolved.add('8_pecan'); added = true; }
        if (nameToSearch.includes('ברזיל')) { resolved.add('8_brazil'); added = true; }
        if (nameToSearch.includes('פיסטוק')) { resolved.add('8_pistachio'); added = true; }
        if (nameToSearch.includes('מקדמיה')) { resolved.add('8_macadamia'); added = true; }
        if (!added) resolved.add('8_almond');
      } else {
        resolved.add(id);
      }
    });
    return Array.from(resolved);
  };

  const resolvedContains = resolveLabelAllergenIds(contains);
  const resolvedMayContain = resolveLabelAllergenIds(mayContain);

  const containsNamesHe = getAllergenNamesHe(resolvedContains);
  const mayContainNamesHe = getAllergenNamesHe(resolvedMayContain);
  
  const containsNamesAr = getAllergenNamesAr(resolvedContains);
  const mayContainNamesAr = getAllergenNamesAr(resolvedMayContain);

  const [printMode, setPrintMode] = useState<'all' | 'allergens' | 'declarations'>('all');

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;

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
          <title>${printMode === 'declarations' ? 'הדפסת הצהרות' : 'הדפסת תווית אלרגנים'}</title>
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
            .header { text-align: center; margin-bottom: 3mm; border-bottom: 1mm solid black; padding-bottom: 2mm; }
            .title { font-weight: 900; font-size: 14pt; }
            .section { margin-top: 4mm; }
            .section-title { font-weight: 900; font-size: 11pt; border-bottom: 0.5mm solid #000; display: inline-block; margin-bottom: 2mm; }
            .allergen-list { font-size: 10pt; line-height: 1.4; color: #000; }
            .warning-icon { color: #dc2626; display: inline-block; margin-left: 2mm; }
            .footer { font-size: 7pt; font-style: italic; margin-top: auto; padding-top: 2mm; text-align: center; color: #666; }
            .decl-badge { display: inline-block; padding: 1mm 2mm; border: 0.2mm solid #000; margin: 1mm; font-weight: bold; font-size: 9pt; }
            .print-only-declarations .allergens-section { display: none; }
            .print-only-allergens .declarations-section { display: none; }
          </style>
        </head>
        <body class="${printMode === 'declarations' ? 'print-only-declarations' : printMode === 'allergens' ? 'print-only-allergens' : ''}">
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

  const handleSave = async () => {
    if (!versionTitle.trim() || !onSaveVersion) return;
    setIsSaving(true);
    try {
      await onSaveVersion(versionTitle);
      setShowSaveDialog(false);
      setVersionTitle('');
    } finally {
      setIsSaving(false);
    }
  };

  const LabelContent = () => (
    <div className="bg-white p-6 sm:p-8 rounded-2xl border-4 border-stone-900 shadow-2xl relative overflow-hidden h-full flex flex-col">
      <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
      
      <div className="text-center mb-6 relative z-10">
        <div className="inline-flex items-center justify-center w-12 h-12 bg-amber-100 rounded-xl text-amber-600 mb-3">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <div className="flex flex-col items-center">
          <h3 className="font-black text-2xl sm:text-3xl text-stone-900 tracking-tighter uppercase mb-1">הצהרת אלרגנים והצהרות</h3>
          {isArabicEnabledProp && (
            <h3 className="font-black text-lg sm:text-xl text-stone-400 tracking-tight mb-1 font-sans" dir="rtl">إعلان مسببات الحساسية والتصريحات</h3>
          )}
        </div>
        <div className="h-1.5 w-24 bg-stone-900 mx-auto rounded-full mb-4" />
        <p className="text-xl font-bold text-stone-600 italic tracking-tight">{recipeName}</p>
      </div>

      <div className="space-y-6 flex-1">
        <div className="bg-stone-50 p-6 rounded-2xl border-2 border-stone-900/10 allergens-section">
          {containsNamesHe.length > 0 || mayContainNamesHe.length > 0 ? (
            <div className="space-y-4">
              <div className="text-base sm:text-lg text-stone-900 leading-relaxed text-right">
                {containsNamesHe.length > 0 && (
                  <span>
                    <span className="font-black">מכיל: </span>
                    <span className="font-medium">{containsNamesHe.join(', ')}. </span>
                  </span>
                )}
                {mayContainNamesHe.length > 0 && (
                  <span>
                    <span className="font-black">עלול להכיל: </span>
                    <span className="font-medium">{mayContainNamesHe.join(', ')}</span>
                  </span>
                )}
              </div>

              {isArabicEnabledProp && (containsNamesAr.length > 0 || mayContainNamesAr.length > 0) && (
                <div className="text-sm sm:text-base text-stone-900 leading-relaxed pt-3 border-t border-stone-200 mt-2" dir="rtl">
                  {containsNamesAr.length > 0 && (
                    <div className="mb-2">
                      <span className="font-black">يحتوي على: </span>
                      <span className="font-medium">{containsNamesAr.join('، ')}. </span>
                    </div>
                  )}
                  {mayContainNamesAr.length > 0 && (
                    <div>
                      <span className="font-black">قد يحتوي على: </span>
                      <span className="font-medium">{mayContainNamesAr.join('، ')}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm font-bold text-stone-400 italic text-center">לא צוינו אלרגנים</p>
          )}
        </div>

        {declarations.length > 0 && (
          <div className="bg-stone-50 p-6 rounded-2xl border-2 border-stone-900/10 mt-4 declarations-section">
            <div className="flex flex-wrap gap-2 justify-center">
              {declarations.map(declId => {
                const doc = declarationsMaster.find((d: any) => d.id === declId);
                if (!doc) return null;
                const isChoking = doc.text?.includes("חנק") || declId === CHOKING_WARNING_ID;
                const showArabic = isTranslateDeclarationsEnabled || isChoking;

                return (
                  <div 
                    key={declId}
                    className="flex flex-col items-center gap-1 px-4 py-2 bg-white border border-stone-200 rounded-xl shadow-sm text-center"
                  >
                    <span className="text-sm font-black text-stone-900">{doc.text}</span>
                    {isChoking ? (
                      <span className="text-[10px] font-bold text-stone-400 font-sans" dir="rtl">
                        تحذير: خطر الاختناق للأطفال دون سن 5 سنوات
                      </span>
                    ) : (
                      showArabic && doc.text_ar && (
                        <span className="text-[10px] font-bold text-stone-400 font-sans" dir="rtl">{doc.text_ar}</span>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-8 pt-4 border-t border-stone-100 flex flex-col items-center gap-1 allergens-section">
        <div className="text-[10px] font-bold text-stone-400 text-center uppercase tracking-widest">
          * מיוצר בסביבת עבודה המטפלת במגוון אלרגנים
        </div>
        {isArabicEnabledProp && (
          <div className="text-[9px] font-bold text-stone-400 text-center" dir="rtl">
            * تم إنتاجه في بيئة تتعامل مع מسببات حساسية متنوعة
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-6 sm:gap-8 w-full max-w-full mx-auto" dir="rtl">
      {/* Management Toolbar */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-xl overflow-hidden">
        <div className="px-6 py-6 bg-stone-50/50 border-b border-stone-100 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-amber-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-amber-200 shrink-0 transform -rotate-3">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-xl font-black text-stone-900 tracking-tighter">ניהול תווית אלרגנים והצהרות</h4>
              <p className="text-[10px] text-stone-400 font-bold uppercase tracking-widest">הפקה, הדפסה וניהול היסטוריית אלרגנים</p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:flex lg:flex-row gap-3 w-full lg:w-auto">
            <button
              onClick={() => setShowPrintOptions(!showPrintOptions)}
              className={`flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-xs font-black border transition-all ${
                showPrintOptions ? 'bg-amber-600 border-amber-600 text-white shadow-lg' : 'bg-white border-stone-200 text-stone-600 hover:border-amber-600 hover:text-amber-600'
              }`}
            >
              <Printer className="w-4 h-4" />
              <span>הדפסה</span>
            </button>
            <button
              onClick={() => setShowSaveDialog(!showSaveDialog)}
              className={`flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-xs font-black border transition-all ${
                showSaveDialog ? 'bg-black border-black text-white shadow-lg' : 'bg-white border-stone-200 text-stone-600 hover:border-black hover:text-black'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>שמור גרסה</span>
            </button>
            <button
              onClick={() => setShowHistory(!showHistory)}
              className={`flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-xs font-black border transition-all col-span-2 lg:col-span-1 ${
                showHistory ? 'bg-stone-800 border-stone-800 text-white shadow-lg' : 'bg-white border-stone-200 text-stone-600 hover:border-stone-800 hover:text-stone-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span>היסטוריה</span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {showPrintOptions && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-amber-50/30 border-b border-stone-100 p-6 overflow-hidden"
            >
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest">מצב הדפסה</label>
                  <div className="flex gap-1 bg-white p-1 rounded-xl border border-stone-200">
                    <button onClick={() => setPrintMode('all')} className={`flex-1 py-1 rounded-lg text-[8px] font-black ${printMode === 'all' ? 'bg-amber-600 text-white' : 'text-stone-400'}`}>הכל</button>
                    <button onClick={() => setPrintMode('allergens')} className={`flex-1 py-1 rounded-lg text-[8px] font-black ${printMode === 'allergens' ? 'bg-amber-600 text-white' : 'text-stone-400'}`}>אלרגנים</button>
                    <button onClick={() => setPrintMode('declarations')} className={`flex-1 py-1 rounded-lg text-[8px] font-black ${printMode === 'declarations' ? 'bg-amber-600 text-white' : 'text-stone-400'}`}>הצהרות</button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest">סוג מדבקה</label>
                  <select 
                    value={selectedPreset.id}
                    onChange={(e) => setSelectedPreset(PRINTER_PRESETS.find(p => p.id === e.target.value) || PRINTER_PRESETS[0])}
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-2 text-xs font-bold"
                  >
                    {PRINTER_PRESETS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest">כמות</label>
                  <input 
                    type="number"
                    value={printQuantity}
                    onChange={(e) => setPrintQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-white border border-stone-200 rounded-xl px-4 py-2 text-xs font-bold"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest">הגדרות צבע</label>
                  <div className="flex gap-2 bg-white p-1 rounded-xl border border-stone-200">
                    <button onClick={() => setPrintColor('bw')} className={`flex-1 py-1 rounded-lg text-[9px] font-black ${printColor === 'bw' ? 'bg-amber-600 text-white' : 'text-stone-400'}`}>שחור לבן</button>
                    <button onClick={() => setPrintColor('color')} className={`flex-1 py-1 rounded-lg text-[9px] font-black ${printColor === 'color' ? 'bg-amber-600 text-white' : 'text-stone-400'}`}>צבעוני</button>
                  </div>
                </div>
                <div className="flex items-end">
                  <button onClick={handlePrint} className="w-full bg-amber-600 text-white py-2 rounded-xl text-xs font-black hover:bg-amber-700 shadow-lg shadow-amber-100 flex items-center justify-center gap-2">
                    <Printer className="w-4 h-4" />
                    הדפס
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {showSaveDialog && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-white border-b border-stone-100 p-6 overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row gap-4 items-end">
                <div className="flex-1 space-y-2">
                  <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest">כותרת גרסה</label>
                  <input 
                    type="text"
                    value={versionTitle}
                    onChange={(e) => setVersionTitle(e.target.value)}
                    placeholder="למשל: תווית אלרגנים מעודכנת..."
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button disabled={isSaving || !versionTitle} onClick={handleSave} className="px-8 py-3 bg-black text-white font-black text-sm rounded-xl disabled:opacity-30">
                    {isSaving ? 'שומר...' : 'שמור גרסה'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {showHistory && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-stone-50 border-b border-stone-100 p-6 overflow-hidden text-right"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {labelVersions.filter(v => v.type === 'allergen').map((v, idx) => (
                  <button key={`allergen-v-${v.id}-${idx}`} onClick={() => onLoadVersion?.(v)} className="bg-white p-4 rounded-xl border border-stone-200 hover:border-amber-600 transition-all flex items-center justify-between">
                    <div className="text-right">
                      <span className="text-sm font-black text-stone-900 block">{v.title}</span>
                      <span className="text-[10px] text-stone-400 font-bold">{new Date(v.createdAt?.toDate?.() || v.createdAt).toLocaleDateString('he-IL')}</span>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-stone-300" />
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Label Preview */}
      <div className="flex flex-col items-center">
        <div ref={printRef} className="w-full max-w-sm aspect-[2/3]">
          <LabelContent />
        </div>
      </div>
    </div>
  );
};
