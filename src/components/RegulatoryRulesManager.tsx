import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldCheck, 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  X, 
  Save, 
  RefreshCw, 
  AlertCircle, 
  CheckCircle2, 
  Filter, 
  RotateCcw,
  Clock,
  User,
  FileText,
  HelpCircle,
  Sparkles,
  Info,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { RegulatoryRule, RegulatoryRuleTarget } from '../types';
import { authFetch } from '../utils/authFetch';

export const RULE_TARGET_OPTIONS: RegulatoryRuleTarget[] = [
  'כללי',
  'רכיבים',
  'רכיבים תזונתיים'
];

export function resolveRuleTarget(rule: Partial<RegulatoryRule>): RegulatoryRuleTarget {
  const explicit = String(rule.target_category || '').trim();
  if (explicit === 'כללי' || explicit === 'רכיבים' || explicit === 'רכיבים תזונתיים') {
    return explicit;
  }
  const combined = `${rule.rule_description || ''} ${rule.guideline || ''}`.toLowerCase();
  if (
    combined.includes('mandatory_nutrients') ||
    combined.includes('red_labels') ||
    combined.includes('modifications1169') ||
    combined.includes('סימון תזונתי') ||
    combined.includes('הסימון התזונתי') ||
    combined.includes('כולסטרול') ||
    combined.includes('כפיות סוכר') ||
    combined.includes('סמלי אזהרה אדומים') ||
    combined.includes('מדבקות אזהרה אדומות') ||
    combined.includes('רכיבים תזונתיים')
  ) {
    return 'רכיבים תזונתיים';
  }
  if (
    combined.includes('ingredients_descending') ||
    combined.includes('allergens_bold') ||
    combined.includes('quid') ||
    combined.includes('רשימת הרכיבים') ||
    combined.includes('סדר רכיבים') ||
    combined.includes('שמות הרכיבים') ||
    combined.includes('שמות רכיבים') ||
    combined.includes('הדגשת אלרגנים') ||
    combined.includes('רכיב אלרגני') ||
    combined.includes('רכיב מורכב') ||
    combined.includes('סדר יורד') ||
    combined.includes('סימון כמותי של רכיבים')
  ) {
    return 'רכיבים';
  }
  return 'כללי';
}

const REQUIRED_1169_CHECKLIST_RULES: Array<{
  standard_number: '1169';
  target_category: RegulatoryRuleTarget;
  rule_description: string;
  guideline: string;
}> = [
  {
    standard_number: '1169',
    target_category: 'רכיבים',
    rule_description: 'רשימת תיוג ובדיקות תאימות (ingredients_descending): סדר רכיבים כמותי יורד',
    guideline: 'הרכיבים חייבים להיות מסודרים בסדר כמותי יורד לפי משקלם בעת הייצור ומתורגמים לשמות תקניים בעברית כנדרש בת"י 1169.'
  },
  {
    standard_number: '1169',
    target_category: 'רכיבים',
    rule_description: 'רשימת תיוג ובדיקות תאימות (allergens_bold): הדגשת אלרגנים בגוף הרכיבים',
    guideline: 'כל רכיב אלרגני המופיע ב\'מכיל\' (גלוטן, חלב, סויה, אגוזים, בוטנים, שומשום, ביצים, חרדל, סלרי, דגים, סולפיט וכו\') חייב להופיע ברשימת הרכיבים ולהיות מודגש בה ישירות בגופן מובחן ובולט (סעיף 21 בת"י 1169). אם האלרגנים ב\'מכיל\' לא הודגשו בבולט בתווית המקור לפני הבדיקה יש לציין זאת בדוח ולהדגישם, ואם רכיב מופיע ב\'מכיל\' אך אינו מופיע כלל ברשימת הרכיבים – חובה לציין זאת בדוח מאחר וגם אי אפשר לסמן אותו בבולט ברשימת הרכיבים.'
  },
  {
    standard_number: '1169',
    target_category: 'רכיבים תזונתיים',
    rule_description: 'רשימת תיוג ובדיקות תאימות (mandatory_nutrients): סימון תזונתי חובה ל-100 גרם / 100 מ"ל',
    guideline: 'טבלת הסימון התזונתי חייבת להכיל את כל רכיבי החובה המחייבים ל-100 גרם או 100 מ"ל בהתאם לתקן 1169: אנרגיה (קק"ל), סך השומנים, חומצות שומן רוויות, חומצות שומן טראנס, פחמימות, סוכרים, כפיות סוכר (כאשר סוכרים מעל 0), חלבונים ונתרן/מלח.'
  },
  {
    standard_number: '1169',
    target_category: 'רכיבים תזונתיים',
    rule_description: 'רשימת תיוג ובדיקות תאימות (red_labels): בדיקת סמלי אזהרה אדומים (סף מוצק / סף נוזל)',
    guideline: 'בדיקת ערכי המוצר מול ספי משרד הבריאות למזון מוצק (סוכר מעל 10 גרם, שומן רווי מעל 4 גרם, נתרן מעל 400 מ"ג ל-100 גרם) או למזון נוזלי (סוכר מעל 5 גרם, שומן רווי מעל 3 גרם, נתרן מעל 300 מ"ג ל-100 מ"ל) לחובת סימון מדבקות אזהרה אדומות בחזית האריזה.'
  },
  {
    standard_number: '1169',
    target_category: 'כללי',
    rule_description: 'רשימת תיוג ובדיקות תאימות (net_content): תכולה נטו ויחידות מידה',
    guideline: 'בדיקת הימצאות סימון תכולה נטו (משקל או נפח) ביחידות מידה תקניות בעברית (גרם, ק"ג, מ"ל, ליטר), ומניעת כפילות עמודת מנה אם גודל המנה שווה ל-100 גרם.'
  },
  {
    standard_number: '1169',
    target_category: 'כללי',
    rule_description: 'רשימת תיוג ובדיקות תאימות (producer_importer): פרטי יצרן / יבואן וארץ מקור',
    guideline: 'בדיקת הימצאות פרטי יצרן וכתובתו, ובמוצר מיובא ציון שם וכתובת היבואן בישראל בעברית, ארץ הייצור המקורית, הוראות אחסון וכשרות.'
  },
  {
    standard_number: '1169',
    target_category: 'רכיבים תזונתיים',
    rule_description: 'רשימת תיוג ובדיקות תאימות (modifications1169): הסרת כולסטרול וחוקי עיגול סוכרים וכפיות סוכר',
    guideline: 'על פי סעיף 30 בת"י 1169 כולסטרול אינו נכלל בטבלת הסימון התזונתי ומוסר ממנה. ערך סוכרים הקטן מ-0.5 גרם ל-100 גרם מעוגל ל-0 גרם (ובמקרה זה שורת כפיות הסוכר מושמטת מהטבלה), בין 0.5 ל-10 גרם נרשם בדיוק של 0.1 גרם, ומעל 10 גרם מעוגל למספר שלם.'
  }
];

type SortField = 'default' | 'updated_at' | 'created_at' | 'standard_number' | 'target_category' | 'rule_description' | 'updated_by' | 'is_active';
type SortOrder = 'asc' | 'desc';

interface RegulatoryRulesManagerProps {
  readOnly?: boolean;
  currentUserEmail?: string;
}

export const RegulatoryRulesManager: React.FC<RegulatoryRulesManagerProps> = ({ 
  readOnly = false,
  currentUserEmail = 'מנהל מערכת'
}) => {
  const [rules, setRules] = useState<RegulatoryRule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStandard, setSelectedStandard] = useState<'all' | '1145' | '1169' | 'both'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [targetFilter, setTargetFilter] = useState<'all' | RegulatoryRuleTarget>('all');
  const [sortField, setSortField] = useState<SortField>('default');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const didSyncChecklistRef = useRef(false);
  
  // Modal / Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RegulatoryRule | null>(null);
  
  const [formStandard, setFormStandard] = useState<'1145' | '1169' | '1145, 1169'>('1145');
  const [formTargetCategory, setFormTargetCategory] = useState<RegulatoryRuleTarget>('כללי');
  const [formDescription, setFormDescription] = useState('');
  const [formGuideline, setFormGuideline] = useState('');
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [formUpdatedBy, setFormUpdatedBy] = useState(currentUserEmail);

  const hasStandard1145 = (std: string) => String(std || '').includes('1145');
  const hasStandard1169 = (std: string) => String(std || '').includes('1169');
  const isBothStandards = (std: string) => hasStandard1145(std) && hasStandard1169(std);
  const isRuleActive = (rule: RegulatoryRule) =>
    rule.is_active === undefined || rule.is_active === null || (rule.is_active !== false && Number(rule.is_active) !== 0);
  const normalizeStandardValue = (std: string): '1145' | '1169' | '1145, 1169' => {
    if (isBothStandards(std)) return '1145, 1169';
    if (hasStandard1169(std)) return '1169';
    return '1145';
  };

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Delete confirm modal
  const [ruleToDelete, setRuleToDelete] = useState<RegulatoryRule | null>(null);

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchRules = async () => {
    try {
      setIsLoading(true);
      const res = await authFetch('/api/regulatory-rules');
      if (!res.ok) {
        throw new Error(`שגיאה בטעינת הכללים: ${res.status}`);
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        // Ensure regulatory1169Compliance.checks items are synced in the DB if missing
        if (!didSyncChecklistRef.current) {
          didSyncChecklistRef.current = true;
          const existingDescs = new Set(data.map((r: RegulatoryRule) => (r.rule_description || '').trim()));
          const missing = REQUIRED_1169_CHECKLIST_RULES.filter(item => !existingDescs.has(item.rule_description.trim()));
          if (missing.length > 0) {
            for (const m of missing) {
              try {
                await authFetch('/api/regulatory-rules', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    standard_number: m.standard_number,
                    target_category: m.target_category,
                    rule_description: m.rule_description,
                    guideline: m.guideline,
                    updated_by: 'מנהל מערכת'
                  })
                });
              } catch {}
            }
            const resUpdated = await authFetch('/api/regulatory-rules');
            if (resUpdated.ok) {
              const updatedData = await resUpdated.json();
              if (Array.isArray(updatedData)) {
                setRules(updatedData);
                return;
              }
            }
          }
        }
        setRules(data);
      }
    } catch (err: any) {
      console.error('Failed to fetch regulatory rules:', err);
      showNotification('שגיאה בטעינת טבלת הכללים', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
  }, []);

  const handleSortClick = (field: SortField) => {
    if (sortField === field) {
      if (sortOrder === 'desc') {
        setSortOrder('asc');
      } else {
        setSortField('default');
        setSortOrder('desc');
      }
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const openAddModal = () => {
    setEditingRule(null);
    setFormStandard(
      selectedStandard === 'both'
        ? '1145, 1169'
        : selectedStandard === '1169'
        ? '1169'
        : '1145'
    );
    setFormTargetCategory(targetFilter !== 'all' ? targetFilter : 'כללי');
    setFormDescription('');
    setFormGuideline('');
    setFormIsActive(true);
    setFormUpdatedBy(currentUserEmail || 'מנהל מערכת');
    setIsModalOpen(true);
  };

  const openEditModal = (rule: RegulatoryRule) => {
    setEditingRule(rule);
    setFormStandard(normalizeStandardValue(rule.standard_number));
    setFormTargetCategory(resolveRuleTarget(rule));
    setFormDescription(rule.rule_description);
    setFormGuideline(rule.guideline);
    setFormIsActive(isRuleActive(rule));
    setFormUpdatedBy(currentUserEmail || rule.updated_by || 'מנהל מערכת');
    setIsModalOpen(true);
  };

  const handleQuickChangeTarget = async (rule: RegulatoryRule, nextTarget: RegulatoryRuleTarget) => {
    if (readOnly) return;
    try {
      const res = await authFetch(`/api/regulatory-rules/${rule.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          standard_number: rule.standard_number,
          target_category: nextTarget,
          rule_description: rule.rule_description,
          guideline: rule.guideline,
          is_active: isRuleActive(rule) ? 1 : 0,
          updated_by: currentUserEmail || rule.updated_by || 'מנהל מערכת'
        })
      });
      if (!res.ok) throw new Error('עדכון יעד ההנחיה נכשל');
      setRules(prev =>
        prev.map(r =>
          r.id === rule.id
            ? {
                ...r,
                target_category: nextTarget,
                updated_by: currentUserEmail || r.updated_by
              }
            : r
        )
      );
      showNotification(`יעד ההנחיה עודכן ל-"${nextTarget}"`);
    } catch (err: any) {
      console.error(err);
      showNotification(err.message || 'שגיאה בעדכון יעד ההנחיה', 'error');
    }
  };

  const handleToggleRuleStatus = async (rule: RegulatoryRule) => {
    if (readOnly) return;
    const nextActive = !isRuleActive(rule) ? 1 : 0;
    try {
      const res = await authFetch(`/api/regulatory-rules/${rule.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          is_active: nextActive,
          updated_by: currentUserEmail || 'מנהל מערכת'
        })
      });
      if (!res.ok) throw new Error('עדכון סטטוס הכלל נכשל');
      const data = await res.json();
      setRules(prev =>
        prev.map(r =>
          r.id === rule.id
            ? {
                ...r,
                is_active: nextActive,
                updated_at: data.updated_at || r.updated_at,
                updated_by: currentUserEmail || r.updated_by
              }
            : r
        )
      );
      showNotification(nextActive === 1 ? 'הכלל סומן כפעיל' : 'הכלל סומן כלא פעיל');
    } catch (err: any) {
      console.error(err);
      showNotification(err.message || 'שגיאה בעדכון סטטוס הכלל', 'error');
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingRule(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDescription.trim()) {
      showNotification('נא להזין תיאור לכלל', 'error');
      return;
    }
    if (!formGuideline.trim()) {
      showNotification('נא להזין הנחיה לבדיקה', 'error');
      return;
    }

    try {
      setIsSaving(true);
      if (editingRule) {
        // PUT update
        const res = await authFetch(`/api/regulatory-rules/${editingRule.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            standard_number: formStandard,
            target_category: formTargetCategory,
            rule_description: formDescription.trim(),
            guideline: formGuideline.trim(),
            is_active: formIsActive ? 1 : 0,
            updated_by: formUpdatedBy.trim() || currentUserEmail || 'מנהל מערכת'
          })
        });

        if (!res.ok) throw new Error('עדכון הכלל נכשל');
        showNotification('הכלל עודכן בהצלחה!');
      } else {
        // POST create
        const res = await authFetch('/api/regulatory-rules', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            standard_number: formStandard,
            target_category: formTargetCategory,
            rule_description: formDescription.trim(),
            guideline: formGuideline.trim(),
            is_active: formIsActive ? 1 : 0,
            updated_by: formUpdatedBy.trim() || currentUserEmail || 'מנהל מערכת'
          })
        });

        if (!res.ok) throw new Error('הוספת הכלל נכשלה');
        showNotification('הכלל החדש נוסף בהצלחה!');
      }

      closeModal();
      await fetchRules();
    } catch (err: any) {
      console.error(err);
      showNotification(err.message || 'שגיאה בשמירת הכלל', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!ruleToDelete) return;
    try {
      const res = await authFetch(`/api/regulatory-rules/${ruleToDelete.id}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error('מחיקת הכלל נכשלה');
      showNotification('הכלל נמחק בהצלחה');
      setRuleToDelete(null);
      await fetchRules();
    } catch (err: any) {
      console.error(err);
      showNotification(err.message || 'שגיאה במחיקת הכלל', 'error');
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm('האם לשחזר את כללי הזהב ורשימת התיוג של תקן 1145 ושל תקן 1169 לברירת המחדל? פעולה זו תאפס את הכללים הקיימים.')) {
      return;
    }
    try {
      setIsResetting(true);
      didSyncChecklistRef.current = false;
      const res = await authFetch('/api/regulatory-rules/reset-defaults', { method: 'POST' });
      if (!res.ok) throw new Error('שחזור ברירת המחדל נכשל');
      showNotification('כללי הזהב ורשימת תיוג התאימות (1145 + 1169) שוחזרו בהצלחה!');
      await fetchRules();
    } catch (err: any) {
      console.error(err);
      showNotification('שגיאה בשחזור ברירת מחדל', 'error');
    } finally {
      setIsResetting(false);
    }
  };

  // Filtered and sorted rules
  const filteredRules = useMemo(() => {
    const filtered = rules.filter(r => {
      const matchStd =
        selectedStandard === 'all'
          ? true
          : selectedStandard === 'both'
          ? isBothStandards(r.standard_number)
          : selectedStandard === '1145'
          ? hasStandard1145(r.standard_number)
          : hasStandard1169(r.standard_number);

      const active = isRuleActive(r);
      const matchStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'active'
          ? active
          : !active;

      const resolvedTarget = resolveRuleTarget(r);
      const matchTarget = targetFilter === 'all' ? true : resolvedTarget === targetFilter;

      const q = searchQuery.toLowerCase().trim();
      const statusLabel = active ? 'פעיל' : 'לא פעיל';
      const matchQuery = !q || 
        r.rule_description.toLowerCase().includes(q) ||
        r.guideline.toLowerCase().includes(q) ||
        resolvedTarget.toLowerCase().includes(q) ||
        r.updated_by.toLowerCase().includes(q) ||
        (r.updated_at && r.updated_at.toLowerCase().includes(q)) ||
        r.standard_number.includes(q) ||
        statusLabel.includes(q);
      return matchStd && matchStatus && matchTarget && matchQuery;
    });

    if (sortField === 'default') {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      let valA = '';
      let valB = '';

      if (sortField === 'updated_at') {
        valA = a.updated_at || '';
        valB = b.updated_at || '';
      } else if (sortField === 'created_at') {
        valA = a.created_at || '';
        valB = b.created_at || '';
      } else if (sortField === 'standard_number') {
        valA = String(a.standard_number || '');
        valB = String(b.standard_number || '');
      } else if (sortField === 'target_category') {
        valA = resolveRuleTarget(a);
        valB = resolveRuleTarget(b);
      } else if (sortField === 'rule_description') {
        valA = a.rule_description || '';
        valB = b.rule_description || '';
      } else if (sortField === 'updated_by') {
        valA = a.updated_by || '';
        valB = b.updated_by || '';
      } else if (sortField === 'is_active') {
        valA = isRuleActive(a) ? '1' : '0';
        valB = isRuleActive(b) ? '1' : '0';
      }

      const cmp = valA.localeCompare(valB, 'he');
      if (cmp === 0) {
        return sortOrder === 'asc' ? (a.id - b.id) : (b.id - a.id);
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }, [rules, selectedStandard, statusFilter, targetFilter, searchQuery, sortField, sortOrder]);

  const count1145 = rules.filter(r => hasStandard1145(r.standard_number)).length;
  const count1169 = rules.filter(r => hasStandard1169(r.standard_number)).length;
  const countBoth = rules.filter(r => isBothStandards(r.standard_number)).length;
  const countActive = rules.filter(r => isRuleActive(r)).length;
  const countInactive = rules.length - countActive;
  const countTargetGeneral = rules.filter(r => resolveRuleTarget(r) === 'כללי').length;
  const countTargetIngredients = rules.filter(r => resolveRuleTarget(r) === 'רכיבים').length;
  const countTargetNutrients = rules.filter(r => resolveRuleTarget(r) === 'רכיבים תזונתיים').length;

  return (
    <div className="p-6 md:p-8 space-y-6" dir="rtl">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-stone-200">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl flex items-center justify-center text-white shadow-md shadow-blue-200">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-stone-900 tracking-tight">טבלת כללים (ת"י 1145 ותקן 1169)</h2>
              <span className="bg-blue-100 text-blue-800 text-[10.5px] font-black px-2.5 py-0.5 rounded-full">
                {rules.length} כללים במערכת
              </span>
            </div>
            <p className="text-stone-500 text-xs font-semibold mt-1">
              ניהול כללי הזהב, רשימת תיוג ובדיקות תאימות רגולטורית (regulatory1169Compliance.checks) למנוע הבדיקה ולפיתוח
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={handleResetDefaults}
                disabled={isResetting}
                className="px-3.5 py-2 rounded-xl text-xs font-bold border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="שחזר את כללי הזהב ורשימת תיוג התאימות המקוריים של ת״י 1145 ותקן 1169"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin text-blue-600' : 'text-stone-500'}`} />
                <span>שחזר כללי ברירת מחדל</span>
              </button>

              <button
                type="button"
                onClick={openAddModal}
                className="px-4 py-2 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-700 text-white transition-all flex items-center gap-2 shadow-sm shadow-blue-200 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>הוסף כלל חדש</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={fetchRules}
            disabled={isLoading}
            className="p-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 cursor-pointer"
            title="רענן נתונים"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-bold shadow-xs ${
              notification.type === 'success' 
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900' 
                : 'bg-red-50 border-red-300 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600" />
              )}
              <span>{notification.text}</span>
            </div>
            <button onClick={() => setNotification(null)} className="text-stone-400 hover:text-stone-600 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls Bar: Standard Filter + Sort by Last Updated + Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-stone-50 p-3 rounded-2xl border border-stone-200">
        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedStandard('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap cursor-pointer ${
              selectedStandard === 'all'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
            }`}
          >
            כל התקנים ({rules.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedStandard('1145')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              selectedStandard === '1145'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-indigo-700 hover:bg-indigo-50'
            }`}
          >
            <span>ת"י 1145 (ישראלי)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${selectedStandard === '1145' ? 'bg-indigo-700 text-white' : 'bg-indigo-100 text-indigo-800'}`}>
              {count1145}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedStandard('1169')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              selectedStandard === '1169'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <span>תקן 1169 (אירופי EU)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${selectedStandard === '1169' ? 'bg-emerald-700 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
              {count1169}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedStandard('both')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              selectedStandard === 'both'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-purple-700 hover:bg-purple-50'
            }`}
          >
            <span>משותף לשני התקנים (1145 + 1169)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${selectedStandard === 'both' ? 'bg-purple-700 text-white' : 'bg-purple-100 text-purple-800'}`}>
              {countBoth}
            </span>
          </button>

          <span className="h-5 w-px bg-stone-200 mx-1 hidden sm:inline-block" />

          {/* Status Filter Pills */}
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'active' ? 'all' : 'active')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              statusFilter === 'active'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${statusFilter === 'active' ? 'bg-white' : 'bg-emerald-500'}`} />
            <span>פעיל ({countActive})</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'inactive' ? 'all' : 'inactive')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              statusFilter === 'inactive'
                ? 'bg-stone-700 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${statusFilter === 'inactive' ? 'bg-white' : 'bg-stone-400'}`} />
            <span>לא פעיל ({countInactive})</span>
          </button>

          <span className="h-5 w-px bg-stone-200 mx-1 hidden sm:inline-block" />

          {/* Target Category Filter Pills (יעד להנחיה) */}
          <button
            type="button"
            onClick={() => setTargetFilter(targetFilter === 'כללי' ? 'all' : 'כללי')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              targetFilter === 'כללי'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>יעד: כללי ({countTargetGeneral})</span>
          </button>
          <button
            type="button"
            onClick={() => setTargetFilter(targetFilter === 'רכיבים' ? 'all' : 'רכיבים')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              targetFilter === 'רכיבים'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-amber-800 hover:bg-amber-50'
            }`}
          >
            <span>יעד: רכיבים ({countTargetIngredients})</span>
          </button>
          <button
            type="button"
            onClick={() => setTargetFilter(targetFilter === 'רכיבים תזונתיים' ? 'all' : 'רכיבים תזונתיים')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              targetFilter === 'רכיבים תזונתיים'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-white border border-stone-200 text-teal-800 hover:bg-teal-50'
            }`}
          >
            <span>יעד: רכיבים תזונתיים ({countTargetNutrients})</span>
          </button>
        </div>

        {/* Sort & Search Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Sort by תאריך עדכון אחרון */}
          <button
            type="button"
            onClick={() => handleSortClick('updated_at')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
              sortField === 'updated_at'
                ? 'bg-blue-50 border-blue-300 text-blue-800 shadow-2xs'
                : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-100'
            }`}
            title="לחץ למיון לפי תאריך עדכון אחרון"
          >
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            <span>
              {sortField === 'updated_at'
                ? (sortOrder === 'desc' ? 'מיון: עדכון אחרון (מהחדש לישן)' : 'מיון: עדכון אחרון (מהישן לחדש)')
                : 'מיין לפי תאריך עדכון אחרון'}
            </span>
            {sortField === 'updated_at' ? (
              sortOrder === 'desc' ? <ArrowDown className="w-3.5 h-3.5 text-blue-700" /> : <ArrowUp className="w-3.5 h-3.5 text-blue-700" />
            ) : (
              <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
            )}
          </button>

          {/* Search */}
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש בתיאור הכלל או בהנחיה..."
              className="w-full bg-white border border-stone-200 rounded-xl pr-9 pl-8 py-2 text-xs font-medium text-stone-900 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all text-right"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table Content */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center p-16 text-stone-400 space-y-3">
            <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
            <span className="text-xs font-bold">טוען נתוני טבלת כללים...</span>
          </div>
        ) : filteredRules.length === 0 ? (
          <div className="p-12 text-center text-stone-500 space-y-3">
            <ShieldCheck className="w-10 h-10 text-stone-300 mx-auto" />
            <h4 className="text-sm font-bold text-stone-800">לא נמצאו כללים תואמים</h4>
            <p className="text-xs text-stone-400 max-w-md mx-auto">
              {searchQuery ? 'נסה לשנות את מונח החיפוש או לבחור תקן אחר.' : 'אין עדיין כללים בטבלה זו. ניתן ללחוץ על "שחזר כללי ברירת מחדל" או להוסיף כלל חדש.'}
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={handleResetDefaults}
                className="mt-2 px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-xl text-xs font-black transition-all cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                שחזר כללי ברירת מחדל של התקן
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50/80 border-b border-stone-200 text-stone-700 font-black select-none">
                  <th className="py-3.5 px-4 w-12 text-center">#</th>
                  <th 
                    onClick={() => handleSortClick('standard_number')}
                    className="py-3.5 px-4 w-32 cursor-pointer hover:bg-stone-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>מספר תקן</span>
                      {sortField === 'standard_number' ? (
                        sortOrder === 'desc' ? <ArrowDown className="w-3.5 h-3.5 text-blue-600" /> : <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-stone-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSortClick('is_active')}
                    className="py-3.5 px-4 w-28 cursor-pointer hover:bg-stone-100/80 transition-colors text-center"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>סטטוס</span>
                      {sortField === 'is_active' ? (
                        sortOrder === 'desc' ? <ArrowDown className="w-3.5 h-3.5 text-blue-600" /> : <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-stone-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSortClick('target_category')}
                    className="py-3.5 px-4 w-40 cursor-pointer hover:bg-stone-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>יעד להנחיה</span>
                      {sortField === 'target_category' ? (
                        sortOrder === 'desc' ? <ArrowDown className="w-3.5 h-3.5 text-blue-600" /> : <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-stone-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSortClick('rule_description')}
                    className="py-3.5 px-4 w-72 cursor-pointer hover:bg-stone-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>תיאור הכלל</span>
                      {sortField === 'rule_description' ? (
                        sortOrder === 'desc' ? <ArrowDown className="w-3.5 h-3.5 text-blue-600" /> : <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-stone-400" />
                      )}
                    </div>
                  </th>
                  <th className="py-3.5 px-4 min-w-[280px]">הנחיה לבדיקה</th>
                  <th 
                    onClick={() => handleSortClick('updated_by')}
                    className="py-3.5 px-4 w-40 cursor-pointer hover:bg-stone-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>משתמש שעדכן</span>
                      {sortField === 'updated_by' ? (
                        sortOrder === 'desc' ? <ArrowDown className="w-3.5 h-3.5 text-blue-600" /> : <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-stone-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSortClick('updated_at')}
                    className={`py-3.5 px-4 w-44 cursor-pointer transition-colors ${
                      sortField === 'updated_at' ? 'bg-blue-50/70 text-blue-900' : 'hover:bg-stone-100/80'
                    }`}
                    title="לחץ למיון לפי תאריך עדכון אחרון"
                  >
                    <div className="flex items-center gap-1.5">
                      <Clock className={`w-3.5 h-3.5 ${sortField === 'updated_at' ? 'text-blue-600' : 'text-stone-500'}`} />
                      <span>תאריך עדכון אחרון</span>
                      {sortField === 'updated_at' ? (
                        sortOrder === 'desc' ? <ArrowDown className="w-3.5 h-3.5 text-blue-600" /> : <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
                      )}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSortClick('created_at')}
                    className="py-3.5 px-4 w-36 cursor-pointer hover:bg-stone-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>תאריך יצירה</span>
                      {sortField === 'created_at' ? (
                        sortOrder === 'desc' ? <ArrowDown className="w-3.5 h-3.5 text-blue-600" /> : <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-stone-400" />
                      )}
                    </div>
                  </th>
                  {!readOnly && <th className="py-3.5 px-4 w-24 text-center">פעולות</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 font-medium text-stone-800">
                {filteredRules.map((rule, idx) => {
                  const isBoth = isBothStandards(rule.standard_number);
                  const is1145 = hasStandard1145(rule.standard_number) && !isBoth;
                  const isChecklistRule = rule.rule_description.includes('רשימת תיוג ובדיקות תאימות');
                  const active = isRuleActive(rule);
                  const resolvedTarget = resolveRuleTarget(rule);
                  return (
                    <tr 
                      key={rule.id}
                      className={`hover:bg-blue-50/30 transition-colors group ${
                        !active ? 'bg-stone-50/60 opacity-70' : ''
                      }`}
                    >
                      {/* Serial / ID */}
                      <td className="py-3 px-4 text-center font-bold text-stone-400">
                        {idx + 1}
                      </td>

                      {/* מספר תקן 1145, 1169 או שניהם */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isBoth ? (
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black border bg-purple-50 border-purple-200 text-purple-900">
                            <ShieldCheck className="w-3 h-3 text-purple-600 shrink-0" />
                            <span>תקן 1145 + 1169</span>
                          </div>
                        ) : (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                            is1145
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          }`}>
                            <ShieldCheck className="w-3 h-3" />
                            <span>תקן {rule.standard_number}</span>
                          </span>
                        )}
                      </td>

                      {/* סטטוס: פעיל / לא פעיל */}
                      <td className="py-3 px-4 whitespace-nowrap text-center">
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => handleToggleRuleStatus(rule)}
                          title={readOnly ? undefined : (active ? 'לחץ להעברה למצב לא פעיל' : 'לחץ להפעלת הכלל')}
                          className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-black border transition-all ${
                            readOnly ? 'cursor-default' : 'cursor-pointer'
                          } ${
                            active
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100/80'
                              : 'bg-stone-100 border-stone-200 text-stone-500 hover:bg-stone-200/80'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${active ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                          <span>{active ? 'פעיל' : 'לא פעיל'}</span>
                        </button>
                      </td>

                      {/* יעד להנחיה: כללי / רכיבים / רכיבים תזונתיים */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {readOnly ? (
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                            resolvedTarget === 'רכיבים'
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : resolvedTarget === 'רכיבים תזונתיים'
                              ? 'bg-teal-50 border-teal-200 text-teal-800'
                              : 'bg-slate-100 border-slate-200 text-slate-700'
                          }`}>
                            {resolvedTarget}
                          </span>
                        ) : (
                          <select
                            value={resolvedTarget}
                            onChange={(e) => handleQuickChangeTarget(rule, e.target.value as RegulatoryRuleTarget)}
                            title="שנה יעד להנחיה (כללי / רכיבים / רכיבים תזונתיים)"
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer outline-none transition-all ${
                              resolvedTarget === 'רכיבים'
                                ? 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100/70'
                                : resolvedTarget === 'רכיבים תזונתיים'
                                ? 'bg-teal-50 border-teal-200 text-teal-900 hover:bg-teal-100/70'
                                : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200/70'
                            }`}
                          >
                            {RULE_TARGET_OPTIONS.map(opt => (
                              <option key={opt} value={opt} className="bg-white text-stone-900 font-bold">
                                {opt}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>

                      {/* תיאור הכלל */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-stone-900 leading-snug flex flex-col gap-1">
                          {isChecklistRule && (
                            <span className="inline-flex items-center self-start px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-black">
                              בדיקת תאימות דוח 1169
                            </span>
                          )}
                          <span className={!active ? 'line-through text-stone-500' : ''}>{rule.rule_description}</span>
                        </div>
                      </td>

                      {/* הנחיה לבדיקה */}
                      <td className="py-3 px-4">
                        <div className="text-stone-600 text-[11.5px] leading-relaxed max-w-2xl bg-stone-50/60 p-2 rounded-lg border border-stone-100">
                          {rule.guideline}
                        </div>
                      </td>

                      {/* משתמש שעדכן את הכלל */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-stone-700">
                          <User className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                          <span className="font-bold text-[11px] truncate max-w-[140px]" title={rule.updated_by}>
                            {rule.updated_by || 'מנהל מערכת'}
                          </span>
                        </div>
                      </td>

                      {/* תאריך עדכון אחרון */}
                      <td className={`py-3 px-4 whitespace-nowrap ${sortField === 'updated_at' ? 'bg-blue-50/25' : ''}`}>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-100/80 border border-stone-200/80 text-stone-700 text-[11px] font-bold">
                          <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                          <span dir="ltr">{rule.updated_at || '—'}</span>
                        </div>
                      </td>

                      {/* תאריך יצירה */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-stone-400 text-[11px]" dir="ltr">
                          {rule.created_at || '—'}
                        </div>
                      </td>

                      {/* פעולות */}
                      {!readOnly && (
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(rule)}
                              className="p-1.5 text-stone-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all cursor-pointer"
                              title="ערוך כלל"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRuleToDelete(rule)}
                              className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                              title="מחק כלל"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Footer Info Box */}
      <div className="p-4 bg-gradient-to-r from-blue-50/70 to-indigo-50/70 border border-blue-200/80 rounded-2xl flex items-start gap-3 text-blue-950 text-xs">
        <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="font-black block">אודות טבלת הכללים:</span>
          <p className="leading-relaxed text-blue-900/90 font-medium">
            הכללים הרשומים בטבלה זו משמשים כבסיס ההנחיות הרגולטוריות לבדיקת שמות מתכונים, סימון כמותי (QUID), מניעת הטעיה, אימות רשימת הרכיבים ו<strong>רשימת תיוג ובדיקות תאימות רגולטורית (regulatory1169Compliance.checks)</strong> על פי <strong>ת"י 1145</strong> ו-<strong>תקן 1169</strong>. כל שינוי, תוספת או עדכון נרשמים עם שם המשתמש ו<strong>תאריך עדכון אחרון</strong> הניתן למיון.
          </p>
        </div>
      </div>

      {/* ADD / EDIT MODAL */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-xl overflow-hidden"
              dir="rtl"
            >
              {/* Modal Header */}
              <div className="p-5 bg-gradient-to-r from-stone-50 to-blue-50/40 border-b border-stone-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                    {editingRule ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-stone-900">
                      {editingRule ? 'עריכת כלל רגולטורי' : 'הוספת כלל רגולטורי חדש'}
                    </h3>
                    <p className="text-[11px] text-stone-500 font-medium">
                      הגדרת מספר תקן, תיאור הכלל והנחיית הבדיקה
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="p-1.5 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="p-5 space-y-4">
                {/* מספר תקן: 1145, 1169 או שני התקנים (1145 + 1169) */}
                <div>
                  <label className="block text-xs font-black text-stone-800 mb-1.5">
                    מספר תקן <span className="text-red-500">*</span>
                    <span className="text-[11px] font-medium text-stone-500 mr-1.5">
                      (ניתן לבחור תקן בודד או את שני התקנים יחד כאשר ההנחיה משותפת)
                    </span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormStandard('1145')}
                      className={`p-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        formStandard === '1145'
                          ? 'bg-indigo-50 border-indigo-400 text-indigo-900 shadow-xs ring-2 ring-indigo-500/15'
                          : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>תקן ת"י 1145</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormStandard('1169')}
                      className={`p-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        formStandard === '1169'
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900 shadow-xs ring-2 ring-emerald-500/15'
                          : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>תקן 1169 (EU)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormStandard('1145, 1169')}
                      className={`p-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        formStandard === '1145, 1169'
                          ? 'bg-purple-50 border-purple-400 text-purple-900 shadow-xs ring-2 ring-purple-500/15'
                          : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
                      <span>שני התקנים (1145 + 1169)</span>
                    </button>
                  </div>

                  {/* Multi-select checkboxes for toggling 1145 and 1169 directly */}
                  <div className="mt-2 flex items-center gap-4 px-3 py-2 bg-stone-50 rounded-xl border border-stone-200/80 text-[11px] font-bold text-stone-700">
                    <span className="text-stone-500">סימון תקנים פעילים לכלל זה:</span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={hasStandard1145(formStandard)}
                        onChange={(e) => {
                          const checked1145 = e.target.checked;
                          const checked1169 = hasStandard1169(formStandard);
                          if (checked1145 && checked1169) setFormStandard('1145, 1169');
                          else if (checked1145) setFormStandard('1145');
                          else if (checked1169) setFormStandard('1169');
                        }}
                        className="rounded border-stone-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>ת"י 1145</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={hasStandard1169(formStandard)}
                        onChange={(e) => {
                          const checked1169 = e.target.checked;
                          const checked1145 = hasStandard1145(formStandard);
                          if (checked1145 && checked1169) setFormStandard('1145, 1169');
                          else if (checked1169) setFormStandard('1169');
                          else if (checked1145) setFormStandard('1145');
                        }}
                        className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>תקן 1169</span>
                    </label>
                  </div>
                </div>

                {/* סטטוס הכלל: פעיל / לא פעיל */}
                <div>
                  <label className="block text-xs font-black text-stone-800 mb-1.5">
                    סטטוס הכלל
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormIsActive(true)}
                      className={`p-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        formIsActive
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900 shadow-xs ring-2 ring-emerald-500/15'
                          : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${formIsActive ? 'bg-emerald-500' : 'bg-stone-300'}`} />
                      <span>פעיל (נבדק בדוח ובמתכון)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormIsActive(false)}
                      className={`p-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        !formIsActive
                          ? 'bg-stone-100 border-stone-400 text-stone-900 shadow-xs ring-2 ring-stone-500/15'
                          : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${!formIsActive ? 'bg-stone-600' : 'bg-stone-300'}`} />
                      <span>לא פעיל (מושהה מהבדיקה)</span>
                    </button>
                  </div>
                </div>

                {/* יעד להנחיה: כללי / רכיבים / רכיבים תזונתיים */}
                <div>
                  <label className="block text-xs font-black text-stone-800 mb-1.5">
                    יעד להנחיה <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {RULE_TARGET_OPTIONS.map((opt) => {
                      const isSelected = formTargetCategory === opt;
                      const activeStyle =
                        opt === 'רכיבים'
                          ? 'bg-amber-50 border-amber-400 text-amber-900 shadow-xs ring-2 ring-amber-500/15'
                          : opt === 'רכיבים תזונתיים'
                          ? 'bg-teal-50 border-teal-400 text-teal-900 shadow-xs ring-2 ring-teal-500/15'
                          : 'bg-slate-100 border-slate-400 text-slate-900 shadow-xs ring-2 ring-slate-500/15';
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setFormTargetCategory(opt)}
                          className={`p-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                            isSelected ? activeStyle : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                          }`}
                        >
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* תיאור הכלל */}
                <div>
                  <label className="block text-xs font-black text-stone-800 mb-1.5">
                    תיאור הכלל <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="לדוגמה: כלל סימון כמותי של רכיבים (QUID) או כלל 'עם' מול 'בטעם'..."
                    className="w-full bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs font-bold text-stone-900 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-stone-400 text-right"
                  />
                </div>

                {/* הנחיה לבדיקה */}
                <div>
                  <label className="block text-xs font-black text-stone-800 mb-1.5">
                    הנחיה לבדיקה <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={formGuideline}
                    onChange={(e) => setFormGuideline(e.target.value)}
                    placeholder="הזן הוראות מפורטות לבדיקה: מתי חל הכלל, מה נדרש לסמן, מתי יש פטור ודוגמאות מעשיות..."
                    className="w-full bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-blue-500 rounded-xl p-3 text-xs font-medium text-stone-900 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-stone-400 text-right leading-relaxed resize-none"
                  />
                </div>

                {/* משתמש שעדכן את הכלל */}
                <div>
                  <label className="block text-xs font-black text-stone-800 mb-1.5">
                    משתמש שעדכן את הכלל
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={formUpdatedBy}
                      onChange={(e) => setFormUpdatedBy(e.target.value)}
                      placeholder="שם או אימייל המשתמש..."
                      className="w-full bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-blue-500 rounded-xl pr-9 pl-3.5 py-2 text-xs font-bold text-stone-800 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all text-right"
                    />
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 rounded-xl text-xs font-bold border border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer"
                  >
                    ביטול
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-5 py-2 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-700 text-white transition-all flex items-center gap-1.5 shadow-sm shadow-blue-200 cursor-pointer"
                  >
                    {isSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>שומר...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>{editingRule ? 'שמור שינויים' : 'הוסף כלל'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION MODAL */}
      <AnimatePresence>
        {ruleToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-sm p-5 space-y-4"
              dir="rtl"
            >
              <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="text-center space-y-1">
                <h3 className="text-sm font-black text-stone-900">מחיקת כלל</h3>
                <p className="text-xs text-stone-500 font-medium">
                  האם אתה בטוח שברצונך למחוק את הכלל <strong className="text-stone-800">"{ruleToDelete.rule_description}"</strong>?
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRuleToDelete(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold border border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  ביטול
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-3.5 py-2 rounded-xl text-xs font-black bg-red-600 hover:bg-red-700 text-white cursor-pointer shadow-xs"
                >
                  מחק לצמיתות
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
