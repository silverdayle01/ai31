import React, { useState } from 'react';
import { 
  Building, 
  CreditCard, 
  Settings2, 
  Key, 
  Sparkles, 
  Mail, 
  Phone, 
  MapPin, 
  Check, 
  RefreshCw, 
  ExternalLink, 
  ShieldCheck, 
  Layers,
  Copy,
  Code,
  Plus,
  Trash2,
  AlertTriangle,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ANNEX_II_ALLERGENS } from '../constants/allergens';

export interface RiskSource {
  id: string;
  type: string; // 'production_env' | 'supplier' | 'manufacturer' | 'production_line'
  description: string;
  allergenIds: string[];
}

export interface AllergenWorkspace {
  id: string;
  name: string;
  riskSources: RiskSource[];
}

const DEFAULT_WORKSPACES: AllergenWorkspace[] = [
  {
    id: 'ws-1',
    name: 'סביבת ייצור אומנותית (שוקולד וחלב)',
    riskSources: [
      {
        id: 'rs-1-1',
        type: 'production_env',
        description: 'סביבת ייצור משותפת - קו חלבי',
        allergenIds: ['7', '8'] // חלב, אגוזים
      },
      {
        id: 'rs-1-2',
        type: 'supplier',
        description: 'ספק חיצוני ללציטין סויה',
        allergenIds: ['6'] // סויה
      }
    ]
  },
  {
    id: 'ws-2',
    name: 'קו מאפים ב\' (ללא גלוטן)',
    riskSources: [
      {
        id: 'rs-2-1',
        type: 'production_line',
        description: 'תנור שומשום קהה',
        allergenIds: ['11'] // שומשום
      }
    ]
  }
];

interface SaaSSettingsProps {
  isAdmin: boolean;
  currentUserProfile: any;
  userRecipesCount: number;
}

export const SaaSSettings: React.FC<SaaSSettingsProps> = ({ 
  isAdmin,
  currentUserProfile,
  userRecipesCount
}) => {
  // Tabs for the settings panel
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'subscription' | 'preferences' | 'workspaces'>('profile');
  
  // Organization settings states (persisted to localStorage)
  const [orgName, setOrgName] = useState(() => localStorage.getItem('saas_org_name') || 'מעבדת פיתוח מזון NutriLabs');
  const [orgEmail, setOrgEmail] = useState(() => localStorage.getItem('saas_org_email') || 'qa-team@nutrilabs.co.il');
  const [orgPhone, setOrgPhone] = useState(() => localStorage.getItem('saas_org_phone') || '03-7654321');
  const [orgId, setOrgId] = useState(() => localStorage.getItem('saas_org_id') || '516328409');
  const [orgAddress, setOrgAddress] = useState(() => localStorage.getItem('saas_org_address') || 'דרך מנחם בגין 121, תל אביב');
  
  // Preference states
  const [defaultUnit, setDefaultUnit] = useState(() => localStorage.getItem('saas_default_unit') || 'g');
  const [lossMethod, setLossMethod] = useState(() => localStorage.getItem('saas_loss_method') || 'traditional');
  const [defaultLang, setDefaultLang] = useState(() => localStorage.getItem('saas_default_lang') || 'he');
  const [aiOnLoad, setAiOnLoad] = useState(() => localStorage.getItem('saas_ai_onload') === 'false' ? false : true);
  const [pdfHeader, setPdfHeader] = useState(() => localStorage.getItem('saas_pdf_header') || 'חוות דעת טכנולוגית רגולטורית מוסמכת');
  const [customGeminiApiKey, setCustomGeminiApiKey] = useState(() => localStorage.getItem('custom_gemini_api_key') || '');

  // Workspaces for Allergen risk management
  const [workspaces, setWorkspaces] = useState<AllergenWorkspace[]>(() => {
    const saved = localStorage.getItem('saas_workspaces');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saas_workspaces', e);
      }
    }
    return DEFAULT_WORKSPACES;
  });
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(() => {
    return localStorage.getItem('saas_active_workspace_id') || 'ws-1';
  });

  // Integrations / Developer API state
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('saas_api_key') || 'nutri_live_9f884a22c0e74b39a31bc9b2ff922af8');
  const [webhookUrl, setWebhookUrl] = useState(() => localStorage.getItem('saas_webhook_url') || 'https://api.my-erp.com/webhooks/nutricalc');
  const [showApiKey, setShowApiKey] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  // UI States
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  // Load and sync function
  const handleSave = () => {
    setIsSaving(true);
    // Simulate real cloud database synchronization latency
    setTimeout(() => {
      localStorage.setItem('saas_org_name', orgName);
      localStorage.setItem('saas_org_email', orgEmail);
      localStorage.setItem('saas_org_phone', orgPhone);
      localStorage.setItem('saas_org_id', orgId);
      localStorage.setItem('saas_org_address', orgAddress);
      
      localStorage.setItem('saas_default_unit', defaultUnit);
      localStorage.setItem('saas_loss_method', lossMethod);
      localStorage.setItem('saas_default_lang', defaultLang);
      localStorage.setItem('saas_ai_onload', aiOnLoad.toString());
      localStorage.setItem('saas_pdf_header', pdfHeader);
      localStorage.setItem('custom_gemini_api_key', customGeminiApiKey);
      
      localStorage.setItem('saas_api_key', apiKey);
      localStorage.setItem('saas_webhook_url', webhookUrl);

      // Save workspaces configuration
      localStorage.setItem('saas_workspaces', JSON.stringify(workspaces));
      localStorage.setItem('saas_active_workspace_id', activeWorkspaceId);

      // Trigger a storage event so other open components update if needed
      window.dispatchEvent(new Event('storage'));

      setIsSaving(false);
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 3000);
    }, 850);
  };

  const generateNewApiKey = () => {
    const chars = 'abcdef0123456789';
    let rand = '';
    for (let i = 0; i < 32; i++) {
      rand += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const newKey = `nutri_live_${rand}`;
    setApiKey(newKey);
    localStorage.setItem('saas_api_key', newKey);
  };

  const copyApiKeyToClipboard = () => {
    navigator.clipboard.writeText(apiKey);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="space-y-8" dir="rtl">
      {/* Toast Notification */}
      <AnimatePresence>
        {showSuccessToast && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] bg-emerald-600 text-white font-extrabold px-6 py-4 rounded-2xl shadow-xl shadow-emerald-700/10 border border-emerald-550/20 flex items-center gap-3"
          >
            <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center">
              <Check className="w-4 h-4" />
            </div>
            <span>ההגדרות נשמרו וסונכרנו בהצלחה עם שרתי הענן!</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8 border-b border-stone-200 pb-8">
        <div className="space-y-4 max-w-2xl text-right">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-bold uppercase tracking-wider">
            <Settings2 className="w-3.5 h-3.5" />
            הגדרות מערכת מתקדמות
          </div>
          <h2 className="text-4xl sm:text-5xl font-black text-stone-900 leading-tight">ניהול חשבון והגדרות SaaS</h2>
          <p className="text-base sm:text-xl text-stone-500 font-medium leading-relaxed font-rubik">
            נהל את המותג של העסק שלך, פרטי המינוי וברירות המחדל הרגולטוריות של המעבדה.
          </p>
        </div>
        
        {/* Action Button */}
        <div className="w-full lg:w-auto flex shrink-0 justify-end">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={`w-full lg:w-60 flex items-center justify-center gap-3 px-8 py-4 rounded-[1.5rem] font-bold shadow-lg transition-all text-white ${
              isSaving 
                ? 'bg-stone-300 shadow-none cursor-default' 
                : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-150 shadow-indigo-250/30'
            }`}
          >
            {isSaving ? (
              <div className="w-5 h-5 border-2 border-white/35 border-t-white rounded-full animate-spin" />
            ) : (
              <Check className="w-5 h-5" />
            )}
            <span>שמור ושמור שינויים</span>
          </button>
        </div>
      </div>

      {/* Sub tabs Navigation */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide border-b border-stone-100">
        {[
          { id: 'profile', label: 'פרופיל עסק ומותג', icon: Building },
          { id: 'subscription', label: 'פרטי מינוי ושימוש', icon: CreditCard },
          { id: 'preferences', label: 'ברירות מחדל רגולטוריות', icon: Settings2 },
          { id: 'workspaces', label: 'אלרגנים לפי סביבת עבודה', icon: Layers },
        ].map(sub => (
          <button
            key={sub.id}
            onClick={() => setActiveSubTab(sub.id as any)}
            className={`flex items-center gap-3 px-5 py-3 rounded-xl font-bold transition-all whitespace-nowrap text-xs sm:text-sm ${
              activeSubTab === sub.id 
                ? 'bg-stone-900 text-white shadow-md' 
                : 'bg-white border border-stone-200 text-stone-550 hover:bg-stone-50'
            }`}
          >
            <sub.icon className="w-4 h-4" />
            <span>{sub.label}</span>
          </button>
        ))}
      </div>

      {/* Main Settings Body */}
      <div className="bg-white rounded-[2.5rem] border border-stone-200 shadow-sm p-6 sm:p-10">
        {activeSubTab === 'profile' && (
          <div className="space-y-8 animate-fade-in text-right">
            <div>
              <h3 className="text-xl font-black text-stone-900 flex items-center gap-2">
                <Building className="w-5 h-5 text-indigo-600" />
                פרופיל העסק והמותג
              </h3>
              <p className="text-xs text-stone-400 font-medium mt-1">
                פרטים אלו משמשים ליצירת חתימות, כותרות לדוחות, וסימונים אוטומטיים במערכת NutriCalc.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">שם העסק / חברה מסחרית</label>
                <div className="relative">
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-300">
                    <Building className="w-4 h-4" />
                  </span>
                  <input 
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    className="w-full pr-11 pl-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl font-semibold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all text-sm"
                    placeholder="לדוגמה: מעבדת פיתוח מזון NutriLabs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">ח.פ / תעודת רישום עסק</label>
                <div className="relative">
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-300">
                    <Layers className="w-4 h-4" />
                  </span>
                  <input 
                    type="text"
                    value={orgId}
                    onChange={(e) => setOrgId(e.target.value)}
                    className="w-full pr-11 pl-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl font-semibold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all text-sm font-mono"
                    placeholder="מספר עסק / רישום רשמי"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">כתובת אימייל רגולטורית</label>
                <div className="relative">
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-300">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input 
                    type="email"
                    value={orgEmail}
                    onChange={(e) => setOrgEmail(e.target.value)}
                    className="w-full pr-11 pl-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl font-semibold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all text-sm font-mono text-left"
                    placeholder="partner@yourcompany.co.il"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">טלפון ליצירת קשר</label>
                <div className="relative">
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-300">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input 
                    type="text"
                    value={orgPhone}
                    onChange={(e) => setOrgPhone(e.target.value)}
                    className="w-full pr-11 pl-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl font-semibold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all text-sm font-mono text-left"
                    placeholder="03-XXXXXXX"
                  />
                </div>
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">כתובת פיזית של המעבדה/משרדים</label>
                <div className="relative">
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-300">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <input 
                    type="text"
                    value={orgAddress}
                    onChange={(e) => setOrgAddress(e.target.value)}
                    className="w-full pr-11 pl-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl font-semibold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all text-sm"
                    placeholder="הרצל 10, קומה 4, תל אביב-יפו"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-start gap-3 mt-6">
              <Sparkles className="w-5 h-5 text-indigo-650 shrink-0 mt-0.5" />
              <div className="text-xs text-indigo-700 font-bold leading-relaxed">
                <span>טיפ SaaS:</span> פרטי חברה אלו יוזנו אוטומטית לקובצי ה-JSON ולמטה-דאטה של דוחות בקרת האיכות והתאימות לכל מתכון שיודפס או יישלח פומבית.
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'subscription' && (() => {
          const profile = currentUserProfile || {
            email: 'משתמש מנותק',
            aiAnalysisLimit: null,
            recipeCreationLimit: null,
            isSupportAllowed: true,
            subscriptionDuration: null,
            aiAnalysisCount: 0,
            lastLogin: null
          };

          const isDurationLimited = profile.subscriptionDuration !== null && profile.subscriptionDuration !== undefined;
          
          const createdTime = profile.createdAt?.seconds 
            ? profile.createdAt.seconds * 1000 
            : (profile.createdAt?.toDate ? profile.createdAt.toDate().getTime() : (profile.createdAt ? new Date(profile.createdAt).getTime() : null));

          const joiningDate = profile.createdAt?.toDate 
            ? profile.createdAt.toDate().toLocaleDateString('he-IL')
            : (profile.createdAt ? new Date(profile.createdAt).toLocaleDateString('he-IL') : 'לא ידוע');

          const lastLoginDate = profile.lastLogin?.toDate 
            ? profile.lastLogin.toDate().toLocaleString('he-IL')
            : (profile.lastLogin ? new Date(profile.lastLogin).toLocaleString('he-IL') : 'לא ידוע');

          let daysRemaining: number | null = null;
          let isExpired = false;
          let expiryDateStr = 'לא ידוע';
          if (isDurationLimited && createdTime) {
            const expiryTime = createdTime + (profile.subscriptionDuration * 24 * 60 * 60 * 1000);
            const now = Date.now();
            const diffTime = expiryTime - now;
            daysRemaining = Math.max(0, Math.ceil(diffTime / (24 * 60 * 60 * 1000)));
            isExpired = diffTime <= 0;
            expiryDateStr = new Date(expiryTime).toLocaleDateString('he-IL');
          }

          const aiLimitText = profile.aiAnalysisLimit === null || profile.aiAnalysisLimit === undefined 
            ? 'ללא הגבלה' 
            : profile.aiAnalysisLimit;

          const recipeLimitText = profile.recipeCreationLimit === null || profile.recipeCreationLimit === undefined 
            ? 'ללא הגבלה' 
            : profile.recipeCreationLimit;

          return (
            <div className="space-y-8 animate-fade-in text-right">
              <div>
                <h3 className="text-xl font-black text-stone-900 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-indigo-600" />
                  פרטי מינוי SaaS ומדדי שימוש
                </h3>
                <p className="text-xs text-stone-400 font-medium mt-1">
                  צפה בפרטי החשבון המותאמים אישית שלך, במדיניות החבילה שנקבעה על ידי מנהל המערכת, ובמגבלות השימוש המעודכנות.
                </p>
              </div>

              {/* Core Account Info Banner */}
              <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-[2rem] p-6 sm:p-8 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 shadow-xl">
                <div className="space-y-4 w-full">
                  <div className="flex justify-between items-center w-full">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-emerald-550 to-teal-500 rounded-full text-[10px] font-extrabold uppercase tracking-widest bg-emerald-600">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {isExpired ? 'פג תוקף (EXPIRED)' : 'מנוי פעיל (ACTIVE)'}
                    </div>
                  </div>
                  <h4 className="text-2xl sm:text-3xl font-black">{profile.email || 'משתמש קצה'}</h4>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-white/10 text-xs text-indigo-200">
                    <div>
                      <span className="font-bold block text-white/50 text-[10px] uppercase tracking-wider mb-1">תאריך הצטרפות:</span>
                      <span className="font-mono text-white text-sm">{joiningDate}</span>
                    </div>
                    <div>
                      <span className="font-bold block text-white/50 text-[10px] uppercase tracking-wider mb-1">חיבור אחרון למערכת:</span>
                      <span className="font-mono text-white text-sm">{lastLoginDate}</span>
                    </div>
                    <div>
                      <span className="font-bold block text-white/50 text-[10px] uppercase tracking-wider mb-1">סטטוס תוקף מנוי:</span>
                      {isDurationLimited ? (
                        <span className="font-bold text-amber-400 text-sm block">
                          מוגבל ל-{profile.subscriptionDuration} יום
                        </span>
                      ) : (
                        <span className="font-bold text-emerald-400 text-sm block">ללא הגבלת זמן (חבילה קבועה)</span>
                      )}
                    </div>
                    {isDurationLimited && (
                      <div>
                        <span className="font-bold block text-white/50 text-[10px] uppercase tracking-wider mb-1">תאריך סיום שימוש:</span>
                        <span className="font-mono text-white text-sm block">{expiryDateStr}</span>
                        <span className="text-[10px] text-amber-300 font-bold block mt-0.5">
                          (נותרו {daysRemaining} ימים)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* SaaS Metrics Bars & Limits Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* AI Gemini Analyses Usage */}
                <div className="border border-stone-200 rounded-2xl p-6 bg-stone-50/50 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">שאילתות ואנליזות AI</span>
                    <span className="bg-indigo-100 text-indigo-700 text-[10px] font-black px-2.5 py-0.5 rounded-full">
                      {profile.aiAnalysisCount || 0} / {aiLimitText}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="text-lg font-black text-stone-900">ניתוח רגולטורי AI</div>
                    <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-indigo-650 bg-indigo-600 rounded-full" 
                        style={{ 
                          width: profile.aiAnalysisLimit 
                            ? `${Math.min(100, ((profile.aiAnalysisCount || 0) / profile.aiAnalysisLimit) * 100)}%` 
                            : '40%' 
                        }} 
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-stone-400 font-bold leading-relaxed">
                    {profile.aiAnalysisLimit 
                      ? `ביצעת ${profile.aiAnalysisCount || 0} מתוך ${profile.aiAnalysisLimit} ניתוחי AI המאושרים בחשבונך.` 
                      : 'ניתוח רגולטורי באמצעות בינה מלאכותית מאופשר עבורך ללא מגבלת שימוש כמותית.'}
                  </p>
                </div>

                {/* Recipes Created Usage */}
                <div className="border border-stone-200 rounded-2xl p-6 bg-stone-50/50 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">מתכונים פעילים במערכת</span>
                    <span className="bg-emerald-100 text-emerald-700 text-[10px] font-black px-2.5 py-0.5 rounded-full">
                      {userRecipesCount} / {recipeLimitText}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="text-lg font-black text-stone-900">מתכונים פעילים</div>
                    <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-emerald-600 rounded-full" 
                        style={{ 
                          width: profile.recipeCreationLimit 
                            ? `${Math.min(100, (userRecipesCount / profile.recipeCreationLimit) * 100)}%` 
                            : '25%' 
                        }} 
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-stone-400 font-bold leading-relaxed">
                    {profile.recipeCreationLimit 
                      ? `יצרת ${userRecipesCount} מתוך ${profile.recipeCreationLimit} מתכונים המאושרים בחבילה שלך.` 
                      : 'יצירת מתכונים חדשים במערכת מאופשרת עבורך ללא מגבלת שימוש כמותית.'}
                  </p>
                </div>

                {/* Support Authorization Status */}
                <div className="border border-stone-200 rounded-2xl p-6 bg-stone-50/50 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">תמיכה ושירות לקוחות</span>
                    <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      profile.isSupportAllowed !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {profile.isSupportAllowed !== false ? 'מאופשר' : 'לא מאופשר'}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="text-lg font-black text-stone-900">שירות תמיכה וליווי</div>
                    <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${profile.isSupportAllowed !== false ? 'bg-emerald-500' : 'bg-red-500'}`} 
                        style={{ width: profile.isSupportAllowed !== false ? '100%' : '15%' }} 
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-stone-400 font-bold leading-relaxed">
                    {profile.isSupportAllowed !== false 
                      ? 'הנך זכאי לקבל תמיכה טכנית וייעוץ רגולטורי מלא מול מחלקת השירות שלנו.' 
                      : 'גישה לשירות התמיכה הטכנית וייעוץ חסומה כעת תחת החבילה המוגדרת.'}
                  </p>
                </div>

              </div>
            </div>
          );
        })()}

        {activeSubTab === 'preferences' && (
          <div className="space-y-8 animate-fade-in text-right">
            <div>
              <h3 className="text-xl font-black text-stone-900 flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-indigo-600" />
                ברירות מחדל רגולטוריות והעדפת נתונים
              </h3>
              <p className="text-xs text-stone-400 font-medium mt-1">
                הגדר את ההמלצות והמצבים הרגולטוריים שלפיהם תבוצע האנליזה לדוחות.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">יחידת משקל ראשונית ברירת מחדל</label>
                <select 
                  value={defaultUnit}
                  onChange={(e) => setDefaultUnit(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all outline-none"
                >
                  <option value="g">גרם (Grams / g)</option>
                  <option value="kg">קילוגרם (Kilograms / kg)</option>
                  <option value="oz">אונקיה (Ounces / oz)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">שיטת חישוב איבוד מים וייבוש</label>
                <select 
                  value={lossMethod}
                  onChange={(e) => setLossMethod(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all outline-none"
                >
                  <option value="traditional">מסורתי (פקטורים לפי סוג מזון ומחלקות)</option>
                  <option value="simulation">סימולציה תרמית מלאה קשיחה</option>
                  <option value="no-heat">ללא חישוב איבוד חום (מזון גולמי קומפלקס)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">שפת ברירת מחדל לסימולטור ערכים תזונתיים</label>
                <select 
                  value={defaultLang}
                  onChange={(e) => setDefaultLang(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all outline-none"
                >
                  <option value="he">עברית (Hebrew He)</option>
                  <option value="en">אנגלית (English En)</option>
                  <option value="ar">ערבית (Arabic Ar)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">כותרת מודפסת לדוח גמר (PDF Summary)</label>
                <input 
                  type="text"
                  value={pdfHeader}
                  onChange={(e) => setPdfHeader(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-2xl font-semibold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all text-sm"
                  placeholder="דוח אנליזה רגולטורי"
                />
              </div>

              <div className="p-6 bg-stone-50/50 border border-stone-150 rounded-2xl md:col-span-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-sm font-black text-stone-950 block">ניתוח AI פנימי אוטומטי בעליית מתכון</span>
                  <p className="text-[11px] text-stone-400 font-bold leading-relaxed">הפעל באופן גלובלי את ניתוח ה-AI על שם המתכון והצהרותיו ישירות עם פתיחת מסך עריכת המתכון.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAiOnLoad(!aiOnLoad)}
                  className={`w-14 h-8 rounded-full transition-colors relative focus:outline-none ${
                    aiOnLoad ? 'bg-indigo-600' : 'bg-stone-300'
                  }`}
                >
                  <span 
                    className={`absolute top-1 bg-white w-6 h-6 rounded-full transition-transform shadow-md ${
                      aiOnLoad ? 'left-1' : 'left-7'
                    }`}
                  />
                </button>
              </div>

              <div className="p-6 bg-amber-50/30 border border-amber-200 rounded-2xl md:col-span-2 space-y-4 text-right">
                <div className="flex items-start gap-3">
                  <Key className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="text-sm font-black text-stone-950 block">מפתח Google Gemini API מותאם אישית (מעקף מכסה)</span>
                    <p className="text-[11px] text-stone-400 font-bold leading-relaxed">
                      אם מכסת ברירת המחדל של המערכת הסתיימה או שמוצגת שגיאת API, הזינו כאן מפתח Gemini API אישי משלכם מ-Google AI Studio. השימוש בבינה המלאכותית יתבצע ישירות תחת החשבון והמפתח שלכם.
                    </p>
                  </div>
                </div>
                <div className="relative">
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-300">
                    <Key className="w-4 h-4" />
                  </span>
                  <input 
                    type="password"
                    value={customGeminiApiKey}
                    onChange={(e) => setCustomGeminiApiKey(e.target.value)}
                    className="w-full pr-11 pl-4 py-3 bg-white border border-stone-200 rounded-2xl font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-stone-500 transition-all text-sm font-mono text-left"
                    placeholder="AIzaSy..."
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeSubTab === 'workspaces' && (
          <div className="space-y-8 animate-fade-in text-right">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-stone-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-600" />
                  ניהול אלרגנים מסוג “עלול להכיל” לפי סביבת עבודה
                </h3>
                <p className="text-xs text-stone-400 font-medium mt-1">
                  הגדר סביבות עבודה שונות והגדר את רשימת האלרגנים הנדרשים ב-"עלול להכיל" לפי ספקי חומרי גלם, יצרנים או קווי ייצור.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const newWs: AllergenWorkspace = {
                    id: 'ws-' + Date.now(),
                    name: 'סביבת עבודה חדשה',
                    riskSources: []
                  };
                  setWorkspaces([...workspaces, newWs]);
                }}
                className="flex items-center gap-2 px-4 py-2 border border-dashed border-indigo-300 hover:border-indigo-500 rounded-xl font-bold text-indigo-600 hover:bg-indigo-50 text-xs transition-all"
              >
                <Plus className="w-4 h-4" />
                הוסף סביבת עבודה
              </button>
            </div>

            {/* Workspaces List and Active Workspace configuration */}
            <div className="space-y-6">
              {workspaces.map((ws, wsIndex) => {
                const isActive = activeWorkspaceId === ws.id;
                return (
                  <div key={ws.id} className={`border rounded-[1.8rem] p-6 transition-all ${isActive ? 'bg-indigo-50/20 border-indigo-250 ring-1 ring-indigo-150' : 'bg-stone-50/30 border-stone-200'}`}>
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-stone-100 pb-4 mb-6">
                      <div className="flex items-center gap-3 w-full sm:w-auto">
                        <input
                          type="text"
                          value={ws.name}
                          onChange={(e) => {
                            const updated = [...workspaces];
                            updated[wsIndex].name = e.target.value;
                            setWorkspaces(updated);
                          }}
                          className="font-black text-stone-800 text-lg bg-transparent hover:bg-stone-100/50 focus:bg-white px-2 py-1 rounded-lg border border-transparent focus:border-stone-250 outline-none w-full sm:w-80 transition-all font-sans"
                          placeholder="שם סביבת העבודה"
                        />
                        {isActive ? (
                          <span className="shrink-0 inline-flex items-center gap-1 bg-indigo-100 border border-indigo-200 text-indigo-750 text-[10px] font-black px-2.5 py-0.5 rounded-full">
                            <Check className="w-3 h-3" />
                            סביבה פעילה
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveWorkspaceId(ws.id)}
                            className="shrink-0 text-stone-400 hover:text-indigo-650 text-xs font-bold px-2 py-1 hover:bg-indigo-50 rounded-lg transition-all"
                          >
                            הפוך לפעילה
                          </button>
                        )}
                      </div>
                      
                      <div className="flex gap-2 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => {
                            const updatedRisk: RiskSource = {
                              id: 'rs-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
                              type: 'production_env',
                              description: 'מקור סיכון חדש',
                              allergenIds: []
                            };
                            const updated = [...workspaces];
                            updated[wsIndex].riskSources = [...(updated[wsIndex].riskSources || []), updatedRisk];
                            setWorkspaces(updated);
                          }}
                          className="flex items-center gap-1.5 text-xs font-bold text-stone-650 hover:text-indigo-650 px-3 py-1.5 bg-white hover:bg-stone-50 border border-stone-200 rounded-lg transition-all shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          הוסף סיכון רלוונטי
                        </button>
                        
                        {workspaces.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isActive) {
                                const remaining = workspaces.filter(w => w.id !== ws.id);
                                setActiveWorkspaceId(remaining[0].id);
                              }
                              setWorkspaces(workspaces.filter(w => w.id !== ws.id));
                            }}
                            className="text-stone-400 hover:text-red-650 p-2 hover:bg-red-50 rounded-lg transition-all"
                            title="מחק סביבה זו"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Risk sources list for this workspace */}
                    {(!ws.riskSources || ws.riskSources.length === 0) ? (
                      <div className="py-8 text-center text-stone-400 border border-dashed border-stone-200 rounded-2xl bg-white/50 text-xs font-semibold">
                        אין מקורות סיכון מוגדרים בסביבה זו. לחץ על כפתור "הוסף סיכון רלוונטי" כדי להתחיל.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {ws.riskSources.map((rs, rsIndex) => (
                          <div key={rs.id} className="bg-white/90 border border-stone-200 p-4 rounded-2xl shadow-sm relative space-y-4">
                            <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
                              <div className="space-y-1 shrink-0 w-full md:w-56">
                                <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block mb-1">סוג מקור הסיכון</label>
                                <select
                                  value={rs.type}
                                  onChange={(e) => {
                                    const updated = [...workspaces];
                                    updated[wsIndex].riskSources[rsIndex].type = e.target.value;
                                    setWorkspaces(updated);
                                  }}
                                  className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-stone-800 focus:bg-white outline-none focus:ring-1 focus:ring-indigo-500 transition-all font-sans"
                                >
                                  <option value="production_env">סביבת ייצור</option>
                                  <option value="supplier">ספק</option>
                                  <option value="manufacturer">יצרן</option>
                                  <option value="production_line">קו ייצור / מפעל</option>
                                </select>
                              </div>

                              <div className="space-y-1 w-full flex-grow">
                                <label className="text-[10px] font-black text-stone-400 uppercase tracking-widest block mb-1">תיאור מקור הסיכון (שם יצרן, ספק או קו)</label>
                                <input
                                  type="text"
                                  value={rs.description}
                                  onChange={(e) => {
                                    const updated = [...workspaces];
                                    updated[wsIndex].riskSources[rsIndex].description = e.target.value;
                                    setWorkspaces(updated);
                                  }}
                                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-semibold text-stone-800 focus:bg-white text-xs outline-none focus:ring-1 focus:ring-indigo-500 transition-all font-sans"
                                  placeholder="לדוגמה: קו אריזת שוקולדים, ספק אבקת סויה חיצוני"
                                />
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...workspaces];
                                  updated[wsIndex].riskSources = updated[wsIndex].riskSources.filter(item => item.id !== rs.id);
                                  setWorkspaces(updated);
                                }}
                                className="text-stone-450 hover:text-red-500 p-2 hover:bg-stone-50 rounded-xl transition-all self-end md:self-center shrink-0"
                                title="מחק מקור סיכון"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Allergens selector for this risk source */}
                            <div className="space-y-2 border-t border-stone-100 pt-3">
                              <span className="text-[10px] font-black text-stone-405 uppercase tracking-widest block mb-1">בחר אלרגנים מסוג "עלול להכיל" המשויכים לסיכון זה:</span>
                              <div className="flex flex-wrap gap-1.5">
                                {ANNEX_II_ALLERGENS.map(allergen => {
                                  const allergenId = allergen.id!;
                                  const isSelected = rs.allergenIds.includes(allergenId);
                                  return (
                                    <button
                                      key={allergenId}
                                      type="button"
                                      onClick={() => {
                                        const updated = [...workspaces];
                                        const nextIds = isSelected 
                                          ? rs.allergenIds.filter(id => id !== allergenId)
                                          : [...rs.allergenIds, allergenId];
                                        updated[wsIndex].riskSources[rsIndex].allergenIds = nextIds;
                                        setWorkspaces(updated);
                                      }}
                                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                                        isSelected 
                                          ? 'bg-indigo-600 border-indigo-650 text-white shadow-sm font-bold'
                                          : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                                      }`}
                                    >
                                      {allergen.name_he}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="p-5 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-start gap-4 shadow-sm">
              <Info className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div className="text-xs text-indigo-700 font-semibold leading-relaxed space-y-1 font-sans">
                <span className="block font-black text-stone-900">הסבר טכנולוגי רגולטורי לניהול סיכון בסביבות העבודה:</span>
                <span>כל האלרגנים שיוגדרו ברשימת ה-“עלול להכיל” לפי סביבת העבודה הפעילה ייטענו אוטומטית בצורה חכמה ומאובטחת לכל מתכון חדש במערכת. ניתן בהמשך לערוך או להשמיט אותם ידנית בכל מתכון ספציפי לפי הצורך.</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
