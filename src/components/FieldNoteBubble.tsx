import React, { useState } from 'react';
import { MessageSquare, Edit2, Trash2, Check, X } from 'lucide-react';

interface FieldNoteBubbleProps {
  label: string;
  note?: string;
  onSaveNote: (newNote: string) => void;
  isEditable?: boolean;
}

export const FieldNoteBubble: React.FC<FieldNoteBubbleProps> = ({
  label,
  note,
  onSaveNote,
  isEditable = true
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [tempNote, setTempNote] = useState(note || '');

  const handleOpen = () => {
    setTempNote(note || '');
    setIsOpen(true);
  };

  const handleSave = () => {
    onSaveNote(tempNote.trim());
    setIsOpen(false);
  };

  const handleDelete = () => {
    onSaveNote('');
    setTempNote('');
    setIsOpen(false);
  };

  return (
    <div className="inline-block relative">
      {/* Trigger button when note doesn't exist or compact view */}
      {!note ? (
        isEditable && (
          <button
            type="button"
            onClick={handleOpen}
            title={`הוסף הערת בודק ל${label}`}
            className="p-1 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors inline-flex items-center gap-1 text-[11px] font-normal cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">הוסף הערה</span>
          </button>
        )
      ) : (
        /* Rendered Speech Bubble */
        <div className="relative mt-1.5 p-2.5 bg-blue-50/90 border border-blue-200 text-blue-900 text-xs rounded-2xl rounded-tr-xs shadow-2xs flex items-start gap-2 max-w-full">
          <MessageSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <span className="font-black text-blue-950 block text-[11px]">הערת בודק ({label}):</span>
            <p className="whitespace-pre-wrap text-stone-800 text-xs mt-0.5">{note}</p>
          </div>
          {isEditable && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleOpen}
                title="ערוך הערה"
                className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-100/60 rounded-md transition-colors cursor-pointer"
              >
                <Edit2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                title="מחק הערה"
                className="p-1 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Note Edit Modal / Popover */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className="bg-white rounded-2xl border border-stone-200 shadow-2xl p-5 w-full max-w-md space-y-4 animate-in fade-in zoom-in-95 duration-150"
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                  <MessageSquare className="w-4 h-4" />
                </span>
                <h4 className="text-sm font-bold text-stone-900">
                  הערת בודק - {label}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1.5">
                תוכן ההערה (תישמר בבועת דיבור ותוצג בדוח ה-PDF):
              </label>
              <textarea
                value={tempNote}
                onChange={(e) => setTempNote(e.target.value)}
                placeholder={`רשום הערה, הנחיה או דגש רגולטורי ל${label}...`}
                rows={4}
                className="w-full text-xs p-3 rounded-xl border border-stone-300 focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none bg-stone-50"
                autoFocus
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
              {note ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-3 py-1.5 text-red-600 hover:bg-red-50 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  מחק הערה
                </button>
              ) : <div />}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-3.5 py-1.5 text-stone-600 hover:bg-stone-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  ביטול
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  שמור הערה
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
