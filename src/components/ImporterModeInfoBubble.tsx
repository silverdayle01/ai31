import React, { useState, useRef, useEffect } from 'react';
import { Info, X, CheckCircle2 } from 'lucide-react';

interface ImporterModeInfoBubbleProps {
  className?: string;
}

export const ImporterModeInfoBubble: React.FC<ImporterModeInfoBubbleProps> = ({ className = '' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close on escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className={`relative inline-block ${className}`} ref={containerRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className="w-5 h-5 rounded-full bg-blue-100/80 hover:bg-blue-200 text-blue-700 flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
        title="לחץ לקבלת הסבר מפורט על מצב יבואן"
        aria-label="הסבר על מצב יבואן"
      >
        <Info className="w-3.5 h-3.5" />
      </button>

      {/* Floating Speech Bubble */}
      {isOpen && (
        <div
          className="absolute z-50 top-full mt-2 right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 w-80 sm:w-96 p-4 bg-white border border-blue-200 rounded-2xl shadow-xl text-right animate-in fade-in zoom-in-95 duration-150"
          dir="rtl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Bubble Pointer Triangle */}
          <div className="absolute -top-2 right-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 w-3.5 h-3.5 bg-white border-t border-r border-blue-200 rotate-[-45deg] z-10" />

          {/* Header */}
          <div className="flex items-center justify-between border-b border-stone-100 pb-2.5 mb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <Info className="w-3.5 h-3.5" />
              </div>
              <h4 className="text-xs sm:text-sm font-black text-stone-900">
                מה זה מצב יבואן?
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 transition-colors"
              title="סגור הסבר"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Content Description */}
          <div className="space-y-2 text-xs text-stone-700 leading-relaxed">
            <p className="font-semibold text-blue-950 bg-blue-50/60 p-2 rounded-xl border border-blue-100/80">
              מצב ייעודי להתאמת תוויות מזון זרות (כגון FDA מארה״ב או אירופה) לדרישות החוק ותקן <strong>ת״י 1169</strong> בישראל:
            </p>

            <ul className="space-y-1.5 pr-1">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>תרגום רכיבים ואלרגנים:</strong> זיהוי ותרגום לעברית תקנית, הבלטת אלרגנים בגוף הרשימה וניסוח שורות ״מכיל״ ו״עלול להכיל״.
                </span>
              </li>

              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>נרמול ל-100 גרם/מ״ל:</strong> המרת הנתונים מגודל מנת הגשה (Serving Size) ל-100 גרם כמחויב בתקן הישראלי.
                </span>
              </li>

              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>התאמת טבלה תזונתית:</strong> הסרת כולסטרול (אינו מוצג לפי ת״י 1169), חישוב כפיות סוכר והמרת נתרן למלח.
                </span>
              </li>

              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>סמלים אדומים ומדבקת יבוא:</strong> בדיקת ספי סימון מזיק (סוכר, שומן רווי, נתרן) והוספת פרטי יבואן וארץ ייצור.
                </span>
              </li>
            </ul>

            <div className="pt-2 border-t border-stone-100 text-[11px] text-stone-500">
              💡 עבור מוצרים בייצור מקומי ישראלי, ניתן להסיר את הסימון.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
