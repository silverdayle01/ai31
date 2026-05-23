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
  Code
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SaaSSettingsProps {
  isAdmin: boolean;
}

export const SaaSSettings: React.FC<SaaSSettingsProps> = ({ isAdmin }) => {
  // Tabs for the settings panel
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'subscription' | 'preferences' | 'api'>('profile');
  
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
      
      localStorage.setItem('saas_api_key', apiKey);
      localStorage.setItem('saas_webhook_url', webhookUrl);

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
            נהל את המותג של העסק שלך, פרטי המינוי, ברירות המחדל הרגולטוריות של המעבדה ואינטגרציות ה-API של המערכת.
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
          { id: 'api', label: 'אינטגרציות ומפתחות API', icon: Key, adminOnly: true },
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
            {sub.adminOnly && (
              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${
                activeSubTab === sub.id ? 'bg-amber-400 text-stone-900' : 'bg-amber-100 text-amber-800'
              }`}>
                מנהל בלבד
              </span>
            )}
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

        {activeSubTab === 'subscription' && (
          <div className="space-y-8 animate-fade-in text-right">
            <div>
              <h3 className="text-xl font-black text-stone-900 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-indigo-600" />
                פרטי מינוי SaaS ומדדי שימוש
              </h3>
              <p className="text-xs text-stone-400 font-medium mt-1">
                נהל את סוג החשבון שלך, צפה במותרות הצריכה והורד חשבוניות קודמות.
              </p>
            </div>

            {/* Current Plan Overview Banner */}
            <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-[2rem] p-6 sm:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-emerald-550 to-teal-500 rounded-full text-[10px] font-extrabold uppercase tracking-widest bg-emerald-600">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  חשבון פעיל (ACTIVE)
                </div>
                <h4 className="text-2xl sm:text-3xl font-black">NutriCalc Business Enterprise</h4>
                <p className="text-xs font-semibold text-indigo-200">
                  תוקף המינוי עד ל-<strong>15 ביוני 2026</strong> (חידוש אוטומטי במחיר ₪249 לחודש)
                </p>
              </div>
              <div className="bg-white/10 backdrop-blur-md border border-white/15 px-6 py-4 rounded-2xl shrink-0 w-full md:w-auto text-center md:text-right">
                <p className="text-[10px] font-black text-indigo-200 uppercase tracking-widest">אמצעי תשלום משויך</p>
                <div className="flex items-center justify-center md:justify-start gap-2.5 mt-1.5 font-mono text-base font-extrabold">
                  <div className="w-8 h-5 bg-white/20 rounded-md flex items-center justify-center">
                    <span className="text-[8px] tracking-tight uppercase">VISA</span>
                  </div>
                  <span>•••• 8492</span>
                </div>
              </div>
            </div>

            {/* SaaS Metrics Bars & Limits */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* AI Gemini Analyses */}
              <div className="border border-stone-200 rounded-2xl p-6 bg-stone-50/50 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">שאילתות AI ואנליזות</span>
                  <span className="bg-indigo-100 text-indigo-700 text-[10px] font-black px-2 py-0.5 rounded-full">142 / 500</span>
                </div>
                <div className="space-y-1">
                  <div className="text-lg font-black text-stone-900">מדד ניתוח רגולטורי AI</div>
                  <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-650 bg-indigo-600 rounded-full" style={{ width: '28.4%' }} />
                  </div>
                </div>
                <p className="text-[10px] text-stone-400 font-bold leading-relaxed">הסימנים ומילות המפתח למתכון מנוהלים עצמאית, ללא תוספת תשלום.</p>
              </div>

              {/* Private Recipes Limit */}
              <div className="border border-stone-200 rounded-2xl p-6 bg-stone-50/50 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">רשימות ומתכונים</span>
                  <span className="bg-emerald-100 text-emerald-700 text-[10px] font-black px-2 py-0.5 rounded-full">87 / ללא הגבלה</span>
                </div>
                <div className="space-y-1">
                  <div className="text-lg font-black text-stone-900">סניף מתכונים רשומים</div>
                  <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full" style={{ width: '45%' }} />
                  </div>
                </div>
                <p className="text-[10px] text-stone-400 font-bold leading-relaxed">החשבון הארגוני שלך תומך במספר בלתי מוגבל של מתכונים בשרת.</p>
              </div>

              {/* Team Members */}
              <div className="border border-stone-200 rounded-2xl p-6 bg-stone-50/50 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">מושבים ומשתמשים</span>
                  <span className="bg-amber-100 text-amber-700 text-[10px] font-black px-2 py-0.5 rounded-full">3 / 5 חברים</span>
                </div>
                <div className="space-y-1">
                  <div className="text-lg font-black text-stone-900">משתמשי צוות NutriCalc</div>
                  <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: '60%' }} />
                  </div>
                </div>
                <p className="text-[10px] text-stone-400 font-bold leading-relaxed">ניתן לרכוש מושבים משלימים נוספים תחת ניהול המשתמשים הראשי.</p>
              </div>
            </div>

            {/* Invoices segment */}
            <div className="border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="bg-stone-50 border-b border-stone-200 px-6 py-4 flex justify-between items-center">
                <span className="text-sm font-black text-stone-900">היסטוריית חיובים וקבלות</span>
                <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">PDF Downloads</span>
              </div>
              <table className="w-full text-right text-xs border-collapse">
                <tbody>
                  {[
                    { id: 'FC-94821', date: '15/05/2026', amount: '₪249.00', desc: 'Enterprise SaaS Monthly subscription' },
                    { id: 'FC-93108', date: '15/04/2026', amount: '₪249.00', desc: 'Enterprise SaaS Monthly subscription' },
                    { id: 'FC-91902', date: '15/03/2026', amount: '₪249.00', desc: 'Enterprise SaaS Monthly subscription' },
                  ].map((inv, i) => (
                    <tr key={i} className="border-b border-stone-150 hover:bg-stone-50/50 transition-colors">
                      <td className="p-4 font-bold text-stone-900 font-mono">{inv.id}</td>
                      <td className="p-4 text-stone-500">{inv.date}</td>
                      <td className="p-4 font-extrabold text-stone-900 font-mono">{inv.amount}</td>
                      <td className="p-4 text-stone-400 text-[10px] hidden sm:table-cell">{inv.desc}</td>
                      <td className="p-4 text-left">
                        <button className="text-indigo-650 hover:underline font-bold flex items-center gap-1 inline-flex cursor-pointer">
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>הורד דוח קבלה</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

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
            </div>
          </div>
        )}

        {activeSubTab === 'api' && (
          !isAdmin ? (
            <div className="py-16 flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-6 animate-fade-in text-right">
              <div className="w-20 h-20 bg-amber-50 rounded-[2rem] flex items-center justify-center text-amber-600 border border-amber-200/50 shadow-md">
                <Key className="w-10 h-10" />
              </div>
              <div className="space-y-3">
                <h3 className="text-2xl sm:text-3xl font-black text-stone-900">גישה מוגבלת למנהלי מערכת בלבד</h3>
                <p className="text-sm sm:text-base font-semibold text-stone-500 leading-relaxed">
                  הצגה ועריכה של מפתחות API של המעבדה, קישור Webhooks וניהול אינטגרציה סימולטנית פתוחה ל-ERP הארגוני מוגבלים לחברי צוות בדרגת <strong>מנהל (Admin)</strong> בלבד.
                </p>
              </div>
              <div className="p-5 bg-amber-50/45 border border-amber-100 rounded-2xl text-xs sm:text-sm font-bold text-amber-800 leading-relaxed w-full">
                אנא פנה לבעל החשבון המקורי של המעבדה או למפתחי המערכת של הארגון שלך לצורך הפעלת מפתחות חיבור אלו.
              </div>
            </div>
          ) : (
            <div className="space-y-8 animate-fade-in text-right">
              <div>
                <h3 className="text-xl font-black text-stone-900 flex items-center gap-2">
                  <Key className="w-5 h-5 text-indigo-600" />
                  אינטגרציות ומערכת ממשקי קצה (Developer API)
                </h3>
                <p className="text-xs text-stone-400 font-medium mt-1">
                  חבר את מערכת ה-SaaS של NutriCalc Pro ל-ERP הארגוני שלך (כמו SAP, Priority או Shopify) ללא תקלות.
                </p>
              </div>

              {/* API Key Box */}
              <div className="border border-stone-200 rounded-2xl p-6 bg-stone-50/50 space-y-4">
                <div className="flex justify-between items-center sm:items-end">
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest block">מפתח גישה API מאובטח (Bearer API Token)</span>
                    <div className="text-sm font-black text-stone-950">מפתח לפיתוח ואינטגרציה חיה</div>
                  </div>
                  <div className="flex gap-2.5">
                    <button 
                      onClick={() => setShowApiKey(!showApiKey)}
                      className="px-3.5 py-1.5 border border-stone-200 text-stone-600 hover:bg-stone-100 rounded-xl text-xs font-black transition-all cursor-pointer"
                    >
                      {showApiKey ? 'הסתר מפתח' : 'הצג מפתח'}
                    </button>
                    <button 
                      onClick={generateNewApiKey}
                      className="px-3.5 py-1.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-xl text-xs font-black transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>חולל מפתח חדש</span>
                    </button>
                  </div>
                </div>

                {/* Token value and Copy Button */}
                <div className="flex items-center gap-3 bg-white p-4 rounded-xl border border-stone-200">
                  <code className="flex-1 text-xs font-mono select-all text-left truncate tracking-wider text-stone-700">
                    {showApiKey ? apiKey : '•••••••••••••••••••••••••••••••••••••'}
                  </code>
                  <button
                    type="button"
                    onClick={copyApiKeyToClipboard}
                    className="px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-bold transition-all hover:bg-stone-850 flex items-center gap-1.5 cursor-pointer"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopied ? 'הועתק!' : 'העתק מפתח'}</span>
                  </button>
                </div>
                <p className="text-[10px] text-stone-400 font-bold leading-relaxed">
                  מפתח API זה מעניק גישה לקריאה וכתיבה של רכיבי מתכונים וערכים תזונתיים. שמור עליו מאובטח.
                </p>
              </div>

              {/* Webhooks configuration block */}
              <div className="border border-stone-200 rounded-2xl p-6 bg-stone-50/50 space-y-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest block">קשרי רשת (Incoming Webhook URL)</span>
                  <div className="text-sm font-black text-stone-950">כתובת Webhook לסנכרון שינויים</div>
                </div>

                <div className="space-y-2">
                  <div className="relative">
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-300">
                      <Code className="w-4 h-4" />
                    </span>
                    <input 
                      type="text"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      className="w-full pr-11 pl-4 py-3 bg-white border border-stone-250 rounded-2xl font-semibold text-stone-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-sm font-mono text-left"
                      placeholder="https://your-domain.com/webhooks/nutri"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-stone-400 font-semibold px-2">
                    <span>הודעות ייקראו אוטומטית בעת אישור מתכון או רישום בדיקה רשמית במפעל</span>
                    <span className="text-emerald-600 flex items-center gap-1 font-bold">● שרת ה-Webhook מחובר ויציב</span>
                  </div>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
