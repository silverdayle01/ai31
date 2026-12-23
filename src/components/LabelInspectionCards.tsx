import React, { useState } from 'react';
import {
  SavedLabelInspection
} from '../services/labelInspectionService';
import {
  Calendar,
  Trash2,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Clock,
  Sparkles,
  Eye,
  MessageSquare,
  PenTool,
  RotateCcw,
  Loader2,
  Users
} from 'lucide-react';

interface LabelInspectionCardsProps {
  inspections: SavedLabelInspection[];
  selectedInspectionId?: string | null;
  onSelectInspection: (inspection: SavedLabelInspection) => void;
  onDeleteInspection: (id: string, e: React.MouseEvent) => void;
  onRerunInspection?: (inspection: SavedLabelInspection, e: React.MouseEvent) => void;
  rerunningId?: string | null;
  onNewInspection: () => void;
  isLoading?: boolean;
  isSuperAdmin?: boolean;
  userGroup?: string;
  groups?: { id: string; name: string }[];
  selectedGroupFilter?: string;
  onGroupFilterChange?: (group: string) => void;
}

export const LabelInspectionCards: React.FC<LabelInspectionCardsProps> = ({
  inspections,
  selectedInspectionId,
  onSelectInspection,
  onDeleteInspection,
  onRerunInspection,
  rerunningId,
  onNewInspection,
  isLoading = false,
  isSuperAdmin = false,
  userGroup = 'יזמים',
  groups = [],
  selectedGroupFilter = 'all',
  onGroupFilterChange
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'valid' | 'warning'>('all');

  const filtered = inspections.filter((item) => {
    if (isSuperAdmin && selectedGroupFilter && selectedGroupFilter !== 'all') {
      const itemGrp = (item.group || 'יזמים').trim();
      if (itemGrp !== selectedGroupFilter) return false;
    }

    const matchesSearch =
      (item.productName && item.productName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.productNameEn && item.productNameEn.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.sourceFileName && item.sourceFileName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.group && item.group.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;
    if (filterStatus === 'all') return true;
    return item.status === filterStatus;
  });

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('he-IL', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header and Filter Controls */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-black text-stone-900">
              כרטיסיות תוויות שנבדקו במסד הנתונים
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
              {filtered.length} תוויות
            </span>
            {!isSuperAdmin && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                קבוצה: {userGroup}
              </span>
            )}
          </div>
          <p className="text-xs text-stone-500 mt-1">
            {isSuperAdmin
              ? 'צפייה בכלל בדיקות התווית לפי קבוצה. לחץ על כרטיס כדי לראות את תוצאות הבדיקה לצד תווית המקור.'
              : `מציג אך ורק תוויות שהועלו ונבדקו בקבוצת "${userGroup}".`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSuperAdmin && onGroupFilterChange && (
            <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1">
              <Users className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <select
                value={selectedGroupFilter}
                onChange={(e) => onGroupFilterChange(e.target.value)}
                className="bg-transparent text-xs font-black text-amber-950 focus:outline-none cursor-pointer"
              >
                <option value="all">כל הקבוצות ({inspections.length})</option>
                {groups.map((g) => {
                  const cnt = inspections.filter((i) => (i.group || 'יזמים').trim() === g.name).length;
                  return (
                    <option key={g.id} value={g.name}>
                      {g.name} ({cnt})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* Search bar */}
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="חיפוש תווית לפי שם..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pr-8 pl-3 py-1.5 text-xs rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
            />
          </div>

          <button
            onClick={onNewInspection}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>בדיקת תווית חדשה</span>
          </button>
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center">
          <div className="w-14 h-14 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-3 text-stone-400">
            <FileText className="w-7 h-7" />
          </div>
          <h3 className="text-sm font-bold text-stone-800 mb-1">
            {searchTerm ? 'לא נמצאו תוויות מתאימות לחיפוש' : 'טרם נשמרו תוויות במסד הנתונים'}
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto mb-4">
            בצע בדיקת תווית חדשה בהעלאת תמונה או קובץ PDF. כל בדיקה תישמר אוטומטית ותוצג כאן ככרטיסיה.
          </p>
          <button
            onClick={onNewInspection}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            בצע בדיקה ראשונה
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const isSelected = selectedInspectionId === item.id;
            const res = item.inspectionResult || {};
            const redBadges = res.redBadges || {};
            const hasRedBadges =
              redBadges.highSugar || redBadges.highSaturatedFat || redBadges.highSodium;

            return (
              <div
                key={item.id}
                onClick={() => onSelectInspection(item)}
                className={`group relative bg-white rounded-2xl border transition-all cursor-pointer overflow-hidden flex flex-col hover:shadow-md hover:-translate-y-0.5 ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-sm'
                    : 'border-stone-200 hover:border-stone-300 shadow-2xs'
                }`}
              >
                {/* Top Image Preview */}
                <div className="relative h-44 bg-stone-100 border-b border-stone-100 overflow-hidden flex items-center justify-center">
                  {item.sourceLabelImage ? (
                    <img
                      src={item.sourceLabelImage}
                      alt={item.productName}
                      className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-stone-400 gap-1">
                      <FileText className="w-10 h-10 stroke-1" />
                      <span className="text-[11px]">תווית טקסט / קובץ</span>
                    </div>
                  )}

                  {/* Badges on top of image */}
                  <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 items-end">
                    <span className="px-2 py-0.5 bg-blue-700 text-white text-[10px] font-black rounded-md shadow-2xs">
                      גרסה {item.version || res.version || 1}
                    </span>

                    {item.importerMode ? (
                      <span className="px-2 py-0.5 bg-stone-900/80 backdrop-blur-xs text-white text-[10px] font-bold rounded-md shadow-2xs">
                        יבוא מותאם (1169)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-stone-900/80 backdrop-blur-xs text-white text-[10px] font-bold rounded-md shadow-2xs">
                        ת"י 1169
                      </span>
                    )}

                    {hasRedBadges && (
                      <span className="px-2 py-0.5 bg-red-600 text-white text-[10px] font-black rounded-md shadow-2xs">
                        סמלים אדומים
                      </span>
                    )}
                  </div>

                  {/* Delete button from database */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.id) onDeleteInspection(item.id, e);
                    }}
                    title="מחק כרטיסיה זו ממסד הנתונים לצמיתות"
                    className="absolute top-2.5 left-2.5 p-2 bg-white/95 hover:bg-red-50 text-stone-500 hover:text-red-600 rounded-xl shadow-xs border border-stone-200 transition-all z-10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <h3 className="text-sm font-bold text-stone-900 line-clamp-1 group-hover:text-blue-600 transition-colors">
                        {item.productName || 'תווית ללא שם'}
                      </h3>
                    </div>

                    {item.productNameEn && (
                      <p className="text-[11px] text-stone-500 line-clamp-1 mt-0.5">
                        {item.productNameEn}
                      </p>
                    )}

                    {/* Meta information */}
                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-stone-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDate(item.createdAt)}
                      </span>
                      {res.netWeightGrams ? (
                        <span className="font-semibold text-stone-600">
                          {res.netWeightGrams} גרם
                        </span>
                      ) : null}
                    </div>

                    {/* Inspector and Notes */}
                    {(item.inspectorName || res.inspectorName || item.fieldNotes || res.fieldNotes) && (
                      <div className="mt-2 flex items-center justify-between text-[10px] text-stone-500">
                        {(item.inspectorName || res.inspectorName) && (
                          <span className="flex items-center gap-1">
                            <PenTool className="w-3 h-3 text-stone-400" />
                            בודק: <strong>{item.inspectorName || res.inspectorName}</strong>
                          </span>
                        )}
                        {(item.fieldNotes || res.fieldNotes) && Object.values(item.fieldNotes || res.fieldNotes || {}).some(Boolean) && (
                          <span className="text-blue-600 flex items-center gap-1 font-bold">
                            <MessageSquare className="w-3 h-3" />
                            כולל הערות בועה
                          </span>
                        )}
                      </div>
                    )}

                    {/* Nutrient preview pills */}
                    {res.nutritionTable?.per100g && (
                      <div className="mt-3 pt-2.5 border-t border-stone-100 flex flex-wrap items-center gap-1.5">
                        {res.nutritionTable.per100g.calories !== undefined && (
                          <span className="px-1.5 py-0.5 bg-stone-100 text-stone-700 rounded text-[10px] font-mono">
                            {res.nutritionTable.per100g.calories} קל'
                          </span>
                        )}
                        {res.nutritionTable.per100g.protein !== undefined && (
                          <span className="px-1.5 py-0.5 bg-stone-100 text-stone-700 rounded text-[10px] font-mono">
                            חלבון: {res.nutritionTable.per100g.protein}
                          </span>
                        )}
                        {res.nutritionTable.per100g.sodium !== undefined && (
                          <span className="px-1.5 py-0.5 bg-stone-100 text-stone-700 rounded text-[10px] font-mono">
                            נתרן: {res.nutritionTable.per100g.sodium}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bottom Action */}
                  <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-blue-600 flex items-center gap-1 group-hover:underline">
                      <Eye className="w-3.5 h-3.5" />
                      צפה בתוצאה
                    </span>
                    {onRerunInspection ? (
                      <button
                        type="button"
                        disabled={rerunningId === item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRerunInspection(item, e);
                        }}
                        title="הרץ בדיקה חוזרת לתווית זו מול כללי ת״י 1169"
                        className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {rerunningId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3 h-3" />
                        )}
                        <span>{rerunningId === item.id ? 'בודק...' : 'בדיקה חוזרת'}</span>
                      </button>
                    ) : (
                      <span className="text-[10px] text-stone-400 font-bold">ת״י 1169</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
