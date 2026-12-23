import React, { useState, useEffect } from 'react';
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
  Info,
  ChevronDown,
  ChevronUp,
  Users,
  Star,
  Edit3,
  CheckCircle2,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { BusinessProfile } from '../types';
import { ANNEX_II_ALLERGENS, ALLERGEN_SUB_ITEMS } from '../constants/allergens';
import { safeLocalStorageSet, safeLocalStorageSetJSON } from '../utils/safeStorage';
import { 
  getAllowManualRuleChecks, 
  setAllowManualRuleChecks,
  setRegulatoryStandard,
  RegulatoryStandard 
} from '../utils/regulatoryStandard';
import { notify } from '../utils/notification';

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
  isSuperAdmin?: boolean;
  currentUserProfile: any;
  userRecipesCount: number;
  groups?: { id: string; name: string; description?: string; isDefault?: boolean }[];
  onNavigateToUsers?: () => void;
}

export const SaaSSettings: React.FC<SaaSSettingsProps> = ({ 
  isAdmin,
  isSuperAdmin = false,
  currentUserProfile,
  userRecipesCount,
  groups = [],
  onNavigateToUsers
}) => {
  // Tabs for the settings panel
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'subscription' | 'preferences' | 'workspaces'>('profile');
  
  // Group is strictly determined per user by their assignment in User Management (ניהול משתמשים)
  const userGroupName = currentUserProfile?.group || 'יזמים';

  const userOwnGroup = (groups && groups.length > 0)
    ? (groups.find(g => g.name === userGroupName || g.id === currentUserProfile?.groupId) || { id: currentUserProfile?.groupId || 'group-entrepreneurs', name: userGroupName, isDefault: userGroupName === 'יזמים' })
    : { id: currentUserProfile?.groupId || 'group-entrepreneurs', name: userGroupName, isDefault: true };

  // Global Admin can filter/select any group to inspect and edit its settings
  const [selectedAdminGroupId, setSelectedAdminGroupId] = useState<string>(userOwnGroup.id);

  useEffect(() => {
    if (!isSuperAdmin) {
      setSelectedAdminGroupId(userOwnGroup.id);
    } else if (groups.length > 0 && !groups.some(g => g.id === selectedAdminGroupId)) {
      const matched = groups.find(g => g.name === userGroupName || g.id === currentUserProfile?.groupId) || groups[0];
      if (matched) setSelectedAdminGroupId(matched.id);
    }
  }, [isSuperAdmin, groups, userOwnGroup.id, userGroupName, currentUserProfile?.groupId]);

  const activeGroup = isSuperAdmin && groups.length > 0
    ? (groups.find(g => g.id === selectedAdminGroupId) || userOwnGroup)
    : userOwnGroup;

  const isViewingOwnGroup = !isSuperAdmin || activeGroup.id === userOwnGroup.id || activeGroup.name === userOwnGroup.name;

  const effectiveGroupId = activeGroup.id || `group-${encodeURIComponent(activeGroup.name || 'entrepreneurs')}`;

  const [groupLastUpdatedBy, setGroupLastUpdatedBy] = useState<string | null>(null);

  // Organization settings states (persisted to Firestore group_settings + cached to localStorage)
  const [orgName, setOrgName] = useState(() => localStorage.getItem('saas_org_name') || 'מעבדת פיתוח מזון NutriLabs');
  const [orgEmail, setOrgEmail] = useState(() => localStorage.getItem('saas_org_email') || 'qa-team@nutrilabs.co.il');
  const [orgPhone, setOrgPhone] = useState(() => localStorage.getItem('saas_org_phone') || '03-7654321');
  const [orgId, setOrgId] = useState(() => localStorage.getItem('saas_org_id') || '516328409');
  const [orgAddress, setOrgAddress] = useState(() => localStorage.getItem('saas_org_address') || 'דרך מנחם בגין 121, תל אביב');

  // Businesses list state (support multiple businesses with user-chosen default)
  const [businesses, setBusinesses] = useState<BusinessProfile[]>(() => {
    const saved = localStorage.getItem('saas_businesses');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.error('Failed to parse saas_businesses', e);
      }
    }
    const initName = localStorage.getItem('saas_org_name') || 'מעבדת פיתוח מזון NutriLabs';
    const initEmail = localStorage.getItem('saas_org_email') || 'qa-team@nutrilabs.co.il';
    const initPhone = localStorage.getItem('saas_org_phone') || '03-7654321';
    const initId = localStorage.getItem('saas_org_id') || '516328409';
    const initAddress = localStorage.getItem('saas_org_address') || 'דרך מנחם בגין 121, תל אביב';
    return [{
      id: 'biz-default',
      name: initName,
      orgId: initId,
      email: initEmail,
      phone: initPhone,
      address: initAddress,
      isDefault: true,
      createdAt: new Date().toISOString()
    }];
  });

  const [defaultBusinessId, setDefaultBusinessId] = useState<string>(() => {
    return localStorage.getItem('saas_default_business_id') || 'biz-default';
  });

  const [isBusinessModalOpen, setIsBusinessModalOpen] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState<BusinessProfile | null>(null);
  const [isNewBusiness, setIsNewBusiness] = useState(false);

  const [companyNames, setCompanyNames] = useState<string[]>(() => {
    const saved = localStorage.getItem('saas_company_names');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse saas_company_names', e);
      }
    }
    return [];
  });
  const [newCompanyName, setNewCompanyName] = useState('');
  
  // Preference states
  const [regulatoryStandard, setRegulatoryStandardState] = useState(() => localStorage.getItem('saas_regulatory_standard') || '1145');
  const [allowManualRuleChecks, setAllowManualRuleChecksState] = useState(() => getAllowManualRuleChecks());

  const handleRegulatoryStandardChange = (val: RegulatoryStandard) => {
    setRegulatoryStandardState(val);
    setRegulatoryStandard(val);
  };
  const [defaultUnit, setDefaultUnit] = useState(() => localStorage.getItem('saas_default_unit') || 'g');
  const [lossMethod, setLossMethod] = useState(() => localStorage.getItem('saas_loss_method') || 'traditional');
  const [defaultLang, setDefaultLang] = useState(() => localStorage.getItem('saas_default_lang') || 'he');
  const [aiOnLoad, setAiOnLoad] = useState(() => localStorage.getItem('saas_ai_onload') === 'false' ? false : true);
  const [pdfHeader, setPdfHeader] = useState(() => localStorage.getItem('saas_pdf_header') || 'חוות דעת טכנולוגית רגולטורית מוסמכת');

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

  // Ensure any legacy placeholder key is cleared from browser storage
  useEffect(() => {
    try {
      localStorage.removeItem('saas_api_key');
    } catch {}
  }, []);

  // UI States
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [openSubPicker, setOpenSubPicker] = useState<Record<string, boolean>>({});

  // Real-time listener for group settings from Firestore
  useEffect(() => {
    if (!effectiveGroupId) return;

    const syncLocal = (fn: () => void) => {
      if (isViewingOwnGroup) fn();
    };

    const docRef = doc(db, 'group_settings', effectiveGroupId);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.businesses !== undefined && Array.isArray(data.businesses) && data.businesses.length > 0) {
          setBusinesses(data.businesses);
          syncLocal(() => safeLocalStorageSetJSON('saas_businesses', data.businesses));
          const def = data.businesses.find((b: any) => b.isDefault) || data.businesses[0];
          if (def) {
            setDefaultBusinessId(def.id);
            syncLocal(() => safeLocalStorageSet('saas_default_business_id', def.id));
            setOrgName(def.name);
            setOrgId(def.orgId || '');
            setOrgEmail(def.email || '');
            setOrgPhone(def.phone || '');
            setOrgAddress(def.address || '');
            syncLocal(() => {
              safeLocalStorageSet('saas_org_name', def.name);
              safeLocalStorageSet('saas_org_id', def.orgId || '');
              safeLocalStorageSet('saas_org_email', def.email || '');
              safeLocalStorageSet('saas_org_phone', def.phone || '');
              safeLocalStorageSet('saas_org_address', def.address || '');
            });
          }
        } else if (data.orgName !== undefined) {
          setOrgName(data.orgName);
          syncLocal(() => safeLocalStorageSet('saas_org_name', data.orgName));
        }
        if (data.defaultBusinessId !== undefined) {
          setDefaultBusinessId(data.defaultBusinessId);
          syncLocal(() => safeLocalStorageSet('saas_default_business_id', data.defaultBusinessId));
        }
        if (data.orgEmail !== undefined && (!data.businesses || data.businesses.length === 0)) {
          setOrgEmail(data.orgEmail);
          syncLocal(() => safeLocalStorageSet('saas_org_email', data.orgEmail));
        }
        if (data.orgPhone !== undefined && (!data.businesses || data.businesses.length === 0)) {
          setOrgPhone(data.orgPhone);
          syncLocal(() => safeLocalStorageSet('saas_org_phone', data.orgPhone));
        }
        if (data.orgId !== undefined && (!data.businesses || data.businesses.length === 0)) {
          setOrgId(data.orgId);
          syncLocal(() => safeLocalStorageSet('saas_org_id', data.orgId));
        }
        if (data.orgAddress !== undefined && (!data.businesses || data.businesses.length === 0)) {
          setOrgAddress(data.orgAddress);
          syncLocal(() => safeLocalStorageSet('saas_org_address', data.orgAddress));
        }
        if (data.companyNames !== undefined && Array.isArray(data.companyNames)) {
          setCompanyNames(data.companyNames);
          syncLocal(() => safeLocalStorageSetJSON('saas_company_names', data.companyNames));
        }
        if (data.regulatoryStandard !== undefined) {
          setRegulatoryStandardState(data.regulatoryStandard);
          syncLocal(() => setRegulatoryStandard(data.regulatoryStandard as RegulatoryStandard));
        }
        if (data.allowManualRuleChecks !== undefined) {
          setAllowManualRuleChecksState(data.allowManualRuleChecks);
          syncLocal(() => setAllowManualRuleChecks(data.allowManualRuleChecks));
        }
        if (data.defaultUnit !== undefined) {
          setDefaultUnit(data.defaultUnit);
          syncLocal(() => safeLocalStorageSet('saas_default_unit', data.defaultUnit));
        }
        if (data.lossMethod !== undefined) {
          setLossMethod(data.lossMethod);
          syncLocal(() => safeLocalStorageSet('saas_loss_method', data.lossMethod));
        }
        if (data.defaultLang !== undefined) {
          setDefaultLang(data.defaultLang);
          syncLocal(() => safeLocalStorageSet('saas_default_lang', data.defaultLang));
        }
        if (data.aiOnLoad !== undefined) {
          setAiOnLoad(data.aiOnLoad);
          syncLocal(() => safeLocalStorageSet('saas_ai_onload', data.aiOnLoad.toString()));
        }
        if (data.pdfHeader !== undefined) {
          setPdfHeader(data.pdfHeader);
          syncLocal(() => safeLocalStorageSet('saas_pdf_header', data.pdfHeader));
        }
        if (data.workspaces !== undefined && Array.isArray(data.workspaces) && data.workspaces.length > 0) {
          setWorkspaces(data.workspaces);
          syncLocal(() => safeLocalStorageSetJSON('saas_workspaces', data.workspaces));
        }
        if (data.activeWorkspaceId !== undefined) {
          setActiveWorkspaceId(data.activeWorkspaceId);
          syncLocal(() => safeLocalStorageSet('saas_active_workspace_id', data.activeWorkspaceId));
        }
        setGroupLastUpdatedBy(data.updatedByName || null);

        if (isViewingOwnGroup) {
          window.dispatchEvent(new Event('storage'));
        }
      } else {
        // Group has no saved settings yet — reset to clean group-scoped defaults
        const defaultBiz: BusinessProfile = {
          id: 'biz-default',
          name: activeGroup.name || 'העסק שלי',
          orgId: '',
          email: '',
          phone: '',
          address: '',
          isDefault: true,
          createdAt: new Date().toISOString()
        };
        setBusinesses([defaultBiz]);
        setDefaultBusinessId('biz-default');
        setOrgName(defaultBiz.name);
        setOrgId('');
        setOrgEmail('');
        setOrgPhone('');
        setOrgAddress('');
        setCompanyNames([]);
        setRegulatoryStandardState('1145');
        setAllowManualRuleChecksState(false);
        setDefaultUnit('g');
        setLossMethod('traditional');
        setDefaultLang('he');
        setAiOnLoad(true);
        setPdfHeader('חוות דעת טכנולוגית רגולטורית מוסמכת');
        setWorkspaces(DEFAULT_WORKSPACES);
        setActiveWorkspaceId('ws-1');
        setGroupLastUpdatedBy(null);
      }
    }, (err) => {
      console.warn('Error listening to group settings:', err);
    });

    return () => unsubscribe();
  }, [effectiveGroupId, isViewingOwnGroup, activeGroup.name]);

  // Load and sync function - updates Firestore for the whole group
  const handleSave = async () => {
    setIsSaving(true);
    try {
      const activeDef = businesses.find(b => b.isDefault || b.id === defaultBusinessId) || businesses[0];
      // Save to Firestore group_settings for the active group
      const docRef = doc(db, 'group_settings', effectiveGroupId);
      await setDoc(docRef, {
        groupId: activeGroup.id,
        groupName: activeGroup.name,
        businesses,
        defaultBusinessId: activeDef ? activeDef.id : defaultBusinessId,
        orgName: activeDef ? activeDef.name : orgName,
        orgEmail: activeDef ? (activeDef.email || '') : orgEmail,
        orgPhone: activeDef ? (activeDef.phone || '') : orgPhone,
        orgId: activeDef ? (activeDef.orgId || '') : orgId,
        orgAddress: activeDef ? (activeDef.address || '') : orgAddress,
        companyNames,
        regulatoryStandard,
        allowManualRuleChecks,
        defaultUnit,
        lossMethod,
        defaultLang,
        aiOnLoad,
        pdfHeader,
        workspaces,
        activeWorkspaceId,
        updatedBy: auth.currentUser?.uid || '',
        updatedByName: currentUserProfile?.displayName || auth.currentUser?.email || 'משתמש מערכת',
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Local storage fallback and event dispatch (only when saving own group so Admin doesn't overwrite own local cache)
      if (isViewingOwnGroup) {
        safeLocalStorageSetJSON('saas_businesses', businesses);
        safeLocalStorageSet('saas_default_business_id', activeDef ? activeDef.id : defaultBusinessId);
        if (activeDef) {
          safeLocalStorageSet('saas_org_name', activeDef.name);
          safeLocalStorageSet('saas_org_email', activeDef.email || '');
          safeLocalStorageSet('saas_org_phone', activeDef.phone || '');
          safeLocalStorageSet('saas_org_id', activeDef.orgId || '');
          safeLocalStorageSet('saas_org_address', activeDef.address || '');
        }
        safeLocalStorageSetJSON('saas_company_names', companyNames);
        safeLocalStorageSet('saas_regulatory_standard', regulatoryStandard);
        setAllowManualRuleChecks(allowManualRuleChecks);
        safeLocalStorageSet('saas_default_unit', defaultUnit);
        safeLocalStorageSet('saas_loss_method', lossMethod);
        safeLocalStorageSet('saas_default_lang', defaultLang);
        safeLocalStorageSet('saas_ai_onload', aiOnLoad.toString());
        safeLocalStorageSet('saas_pdf_header', pdfHeader);
        safeLocalStorageSetJSON('saas_workspaces', workspaces);
        safeLocalStorageSet('saas_active_workspace_id', activeWorkspaceId);

        window.dispatchEvent(new Event('storage'));
      }

      setIsSaving(false);
      setShowSuccessToast(true);
      setTimeout(() => setShowSuccessToast(false), 3000);
    } catch (e) {
      console.error('Failed to save group settings:', e);
      notify.error('שגיאה בשמירת הגדרות הקבוצה בשרת. אנא נסה שוב.');
      setIsSaving(false);
    }
  };

  const persistCompanyNames = async (updatedList: string[]) => {
    setCompanyNames(updatedList);
    safeLocalStorageSetJSON('saas_company_names', updatedList);
    window.dispatchEvent(new Event('storage'));
    if (effectiveGroupId) {
      try {
        const docRef = doc(db, 'group_settings', effectiveGroupId);
        await setDoc(docRef, {
          companyNames: updatedList,
          updatedBy: auth.currentUser?.uid || '',
          updatedByName: currentUserProfile?.displayName || auth.currentUser?.email || 'משתמש מערכת',
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (e) {
        console.warn('Error persisting companyNames to Firestore:', e);
      }
    }
  };

  const handleAddCompanyName = () => {
    const trimmed = newCompanyName.trim();
    if (!trimmed) return;
    if (companyNames.includes(trimmed)) {
      setNewCompanyName('');
      return;
    }
    const updated = [...companyNames, trimmed];
    setNewCompanyName('');
    persistCompanyNames(updated);
  };

  const handleRemoveCompanyName = (nameToRemove: string) => {
    const updated = companyNames.filter(c => c !== nameToRemove);
    persistCompanyNames(updated);
  };

  const handleSetDefaultBusiness = (bizId: string) => {
    const updated = businesses.map(b => ({
      ...b,
      isDefault: b.id === bizId
    }));
    setBusinesses(updated);
    setDefaultBusinessId(bizId);

    const defBiz = updated.find(b => b.id === bizId);
    if (defBiz) {
      setOrgName(defBiz.name);
      setOrgId(defBiz.orgId || '');
      setOrgEmail(defBiz.email || '');
      setOrgPhone(defBiz.phone || '');
      setOrgAddress(defBiz.address || '');

      safeLocalStorageSet('saas_org_name', defBiz.name);
      safeLocalStorageSet('saas_org_id', defBiz.orgId || '');
      safeLocalStorageSet('saas_org_email', defBiz.email || '');
      safeLocalStorageSet('saas_org_phone', defBiz.phone || '');
      safeLocalStorageSet('saas_org_address', defBiz.address || '');
    }

    safeLocalStorageSetJSON('saas_businesses', updated);
    safeLocalStorageSet('saas_default_business_id', bizId);
    window.dispatchEvent(new Event('storage'));

    if (effectiveGroupId) {
      const docRef = doc(db, 'group_settings', effectiveGroupId);
      setDoc(docRef, {
        businesses: updated,
        defaultBusinessId: bizId,
        orgName: defBiz?.name || orgName,
        orgId: defBiz?.orgId || orgId,
        orgEmail: defBiz?.email || orgEmail,
        orgPhone: defBiz?.phone || orgPhone,
        orgAddress: defBiz?.address || orgAddress,
        updatedBy: auth.currentUser?.uid || '',
        updatedByName: currentUserProfile?.displayName || auth.currentUser?.email || 'משתמש מערכת',
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(err => console.warn('Failed auto-syncing default business:', err));
    }
  };

  const handleOpenAddBusiness = () => {
    setEditingBusiness({
      id: `biz-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: '',
      orgId: '',
      email: '',
      phone: '',
      address: '',
      isDefault: businesses.length === 0,
      notes: ''
    });
    setIsNewBusiness(true);
    setIsBusinessModalOpen(true);
  };

  const handleOpenEditBusiness = (biz: BusinessProfile) => {
    setEditingBusiness({ ...biz });
    setIsNewBusiness(false);
    setIsBusinessModalOpen(true);
  };

  const handleSaveBusinessModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBusiness || !editingBusiness.name.trim()) {
      alert('נא להזין שם עסק / חברה');
      return;
    }

    const trimmedName = editingBusiness.name.trim();
    const shouldBeDefault = Boolean(editingBusiness.isDefault) || businesses.length === 0;

    let updated: BusinessProfile[];
    if (isNewBusiness || !businesses.some(b => b.id === editingBusiness.id)) {
      const newEntry: BusinessProfile = {
        ...editingBusiness,
        name: trimmedName,
        isDefault: shouldBeDefault,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      if (shouldBeDefault) {
        updated = [...businesses.map(b => ({ ...b, isDefault: false })), newEntry];
        setDefaultBusinessId(newEntry.id);
      } else {
        updated = [...businesses, newEntry];
      }
    } else {
      updated = businesses.map(b => {
        if (b.id === editingBusiness.id) {
          return {
            ...editingBusiness,
            name: trimmedName,
            isDefault: shouldBeDefault ? true : (businesses.length === 1 ? true : b.isDefault),
            updatedAt: new Date().toISOString()
          };
        }
        return shouldBeDefault ? { ...b, isDefault: false } : b;
      });
      if (shouldBeDefault) {
        setDefaultBusinessId(editingBusiness.id);
      }
    }

    setBusinesses(updated);
    safeLocalStorageSetJSON('saas_businesses', updated);

    const activeDef = updated.find(b => b.isDefault) || updated[0];
    if (activeDef) {
      setDefaultBusinessId(activeDef.id);
      setOrgName(activeDef.name);
      setOrgId(activeDef.orgId || '');
      setOrgEmail(activeDef.email || '');
      setOrgPhone(activeDef.phone || '');
      setOrgAddress(activeDef.address || '');

      safeLocalStorageSet('saas_org_name', activeDef.name);
      safeLocalStorageSet('saas_org_id', activeDef.orgId || '');
      safeLocalStorageSet('saas_org_email', activeDef.email || '');
      safeLocalStorageSet('saas_org_phone', activeDef.phone || '');
      safeLocalStorageSet('saas_org_address', activeDef.address || '');
      safeLocalStorageSet('saas_default_business_id', activeDef.id);
    }

    if (trimmedName && !companyNames.includes(trimmedName)) {
      persistCompanyNames([...companyNames, trimmedName]);
    }

    window.dispatchEvent(new Event('storage'));

    if (effectiveGroupId) {
      const docRef = doc(db, 'group_settings', effectiveGroupId);
      setDoc(docRef, {
        businesses: updated,
        defaultBusinessId: activeDef ? activeDef.id : defaultBusinessId,
        orgName: activeDef?.name || orgName,
        orgId: activeDef?.orgId || orgId,
        orgEmail: activeDef?.email || orgEmail,
        orgPhone: activeDef?.phone || orgPhone,
        orgAddress: activeDef?.address || orgAddress,
        updatedBy: auth.currentUser?.uid || '',
        updatedByName: currentUserProfile?.displayName || auth.currentUser?.email || 'משתמש מערכת',
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(err => console.warn('Failed auto-syncing business:', err));
    }

    setIsBusinessModalOpen(false);
    setEditingBusiness(null);
  };

  const handleDeleteBusiness = (bizId: string) => {
    if (businesses.length <= 1) {
      alert('חייב להישאר לפחות עסק אחד מוגדר במערכת.');
      return;
    }
    const bizToDelete = businesses.find(b => b.id === bizId);
    if (!bizToDelete) return;

    if (!window.confirm(`האם אתה בטוח שברצונך למחוק את העסק "${bizToDelete.name}"?`)) {
      return;
    }

    const filtered = businesses.filter(b => b.id !== bizId);
    let nextDefId = defaultBusinessId;
    if (bizToDelete.isDefault) {
      filtered[0].isDefault = true;
      nextDefId = filtered[0].id;
    }

    setBusinesses(filtered);
    setDefaultBusinessId(nextDefId);
    safeLocalStorageSetJSON('saas_businesses', filtered);
    safeLocalStorageSet('saas_default_business_id', nextDefId);

    const defBiz = filtered.find(b => b.id === nextDefId) || filtered[0];
    if (defBiz) {
      setOrgName(defBiz.name);
      setOrgId(defBiz.orgId || '');
      setOrgEmail(defBiz.email || '');
      setOrgPhone(defBiz.phone || '');
      setOrgAddress(defBiz.address || '');

      safeLocalStorageSet('saas_org_name', defBiz.name);
      safeLocalStorageSet('saas_org_id', defBiz.orgId || '');
      safeLocalStorageSet('saas_org_email', defBiz.email || '');
      safeLocalStorageSet('saas_org_phone', defBiz.phone || '');
      safeLocalStorageSet('saas_org_address', defBiz.address || '');
    }

    window.dispatchEvent(new Event('storage'));

    if (effectiveGroupId) {
      const docRef = doc(db, 'group_settings', effectiveGroupId);
      setDoc(docRef, {
        businesses: filtered,
        defaultBusinessId: nextDefId,
        orgName: defBiz?.name || orgName,
        orgId: defBiz?.orgId || orgId,
        orgEmail: defBiz?.email || orgEmail,
        orgPhone: defBiz?.phone || orgPhone,
        orgAddress: defBiz?.address || orgAddress,
        updatedBy: auth.currentUser?.uid || '',
        updatedByName: currentUserProfile?.displayName || auth.currentUser?.email || 'משתמש מערכת',
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(err => console.warn('Failed auto-syncing deleted business:', err));
    }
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
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] bg-emerald-600 text-white font-extrabold px-6 py-4 rounded-2xl shadow-xl shadow-emerald-700/10 border border-emerald-500/20 flex items-center gap-3"
          >
            <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center">
              <Check className="w-4 h-4" />
            </div>
            <span>ההגדרות נשמרו וסונכרנו בהצלחה עבור קבוצת {activeGroup.name} וכל חבריה!</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Admin Group Filter Bar */}
      {isSuperAdmin && groups.length > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-900">
            <div className="w-9 h-9 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0">
              <Users className="w-4.5 h-4.5 text-amber-700" />
            </div>
            <div>
              <div className="text-xs font-black text-amber-900">מצב מנהל מערכת (ADMIN) — פילטור ובחירת קבוצה</div>
              <div className="text-[11px] font-medium text-amber-700">
                בחר קבוצה כדי לצפות ולערוך את הגדרות הקבוצה שלה. משתמשי קבוצה רואים רק את הקבוצה שלהם.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="saas-admin-group-select" className="text-xs font-black text-amber-900 whitespace-nowrap">
              קבוצה פעילה:
            </label>
            <select
              id="saas-admin-group-select"
              value={activeGroup.id}
              onChange={(e) => setSelectedAdminGroupId(e.target.value)}
              className="px-3.5 py-2 bg-white border border-amber-300 rounded-xl text-sm font-black text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer min-w-[180px]"
            >
              {groups.map(g => (
                <option key={g.id} value={g.id}>
                  {g.name}{g.id === userOwnGroup.id ? ' (הקבוצה שלי)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Settings Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 border-b border-stone-200 pb-8">
        <div className="space-y-4 max-w-2xl text-right">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-bold uppercase tracking-wider">
              <Settings2 className="w-3.5 h-3.5" />
              הגדרות מערכת מתקדמות
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-full text-xs font-black">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isSuperAdmin ? 'מציג הגדרות קבוצה:' : 'קבוצת העבודה המשויכת למשתמש:'} <strong>{activeGroup.name}</strong></span>
            </div>
            {isAdmin && onNavigateToUsers && (
              <button
                type="button"
                onClick={onNavigateToUsers}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 rounded-full text-xs font-black transition-all cursor-pointer"
                title="מעבר לניהול משתמשים ושיוך משתמשים לקבוצות (ADMIN בלבד)"
              >
                <Users className="w-3.5 h-3.5 text-amber-600" />
                <span>ניהול קבוצות ושיוך משתמשים (ADMIN) ➜</span>
              </button>
            )}
          </div>
          <h2 className="text-4xl sm:text-5xl font-black text-stone-900 leading-tight">ניהול חשבון והגדרות SaaS</h2>
          <p className="text-base sm:text-xl text-stone-500 font-medium leading-relaxed font-rubik">
            הגדרות אלרגנים, ברירות מחדל רגולטוריות ופרופיל עסק ומותג משותפים לחברי קבוצת העבודה ({activeGroup.name}). פרטי המנוי והשימוש הינם אישיים.
          </p>
        </div>
        
        {/* Action Buttons */}
        <div className="w-full lg:w-auto flex flex-wrap sm:flex-nowrap shrink-0 justify-end gap-3">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={`w-full sm:w-60 flex items-center justify-center gap-3 px-8 py-4 rounded-[1.5rem] font-bold shadow-lg transition-all text-white cursor-pointer ${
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
            <span>שמור הגדרות קבוצה</span>
          </button>
        </div>
      </div>

      {/* Sub tabs Navigation */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide border-b border-stone-100">
        {[
          { id: 'profile', label: 'פרופיל עסק ומותג', icon: Building, badge: 'משותף לקבוצה', badgeType: 'group' },
          { id: 'preferences', label: 'ברירות מחדל רגולטוריות', icon: Settings2, badge: 'משותף לקבוצה', badgeType: 'group' },
          { id: 'workspaces', label: 'אלרגנים לפי סביבת עבודה', icon: Layers, badge: 'משותף לקבוצה', badgeType: 'group' },
          { id: 'subscription', label: 'פרטי מינוי ושימוש', icon: CreditCard, badge: 'אישי למשתמש', badgeType: 'personal' },
        ].map(sub => (
          <button
            key={sub.id}
            onClick={() => setActiveSubTab(sub.id as any)}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl font-bold transition-all whitespace-nowrap text-xs sm:text-sm cursor-pointer ${
              activeSubTab === sub.id 
                ? 'bg-stone-900 text-white shadow-md' 
                : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
            }`}
          >
            <sub.icon className="w-4 h-4" />
            <span>{sub.label}</span>
            {sub.badgeType === 'group' ? (
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                activeSubTab === sub.id ? 'bg-indigo-500 text-white' : 'bg-indigo-50 text-indigo-700 border border-indigo-200/50'
              }`}>
                {sub.badge}
              </span>
            ) : (
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                activeSubTab === sub.id ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-800 border border-amber-200/50'
              }`}>
                {sub.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Main Settings Body */}
      <div className="bg-white rounded-[2.5rem] border border-stone-200 shadow-sm p-6 sm:p-10">
        {/* Banner for Group Shared tabs */}
        {activeSubTab !== 'subscription' && (
          <div className="p-4 bg-gradient-to-r from-indigo-50/90 to-blue-50/70 border border-indigo-150 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-indigo-950 font-bold mb-8 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <span className="block font-black text-sm text-indigo-950">
                  הגדרות משותפות לקבוצת: <u>{activeGroup.name}</u>
                </span>
                <span className="text-[11px] text-indigo-700/80 font-medium">
                  הגדרות אלו משותפות לכל חברי הקבוצה. כל עדכון ישפיע באופן ישיר ומיידי על כל משתמשי הקבוצה.
                </span>
              </div>
            </div>
            {groupLastUpdatedBy && (
              <div className="text-[11px] bg-white/90 px-3 py-1.5 rounded-xl border border-indigo-200 text-indigo-800 font-semibold shrink-0">
                עודכן לאחרונה ע"י: <strong className="font-black">{groupLastUpdatedBy}</strong>
              </div>
            )}
          </div>
        )}

        {/* Banner for Personal Subscription tab */}
        {activeSubTab === 'subscription' && (
          <div className="p-4 bg-gradient-to-r from-amber-50/90 to-orange-50/70 border border-amber-150 rounded-2xl flex items-center gap-3 text-xs text-amber-950 font-bold mb-8 shadow-sm">
            <div className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <span className="block font-black text-sm text-amber-950">
                פרטי מינוי ושימוש אישיים
              </span>
              <span className="text-[11px] text-amber-700/80 font-medium">
                פרטי המינוי והשימוש מוצגים ומנוהלים על פי המשתמש שלך ({currentUserProfile?.email || 'משתמש נוכחי'}) בלבד, ואינם משותפים עם שאר חברי הקבוצה.
              </span>
            </div>
          </div>
        )}
        {activeSubTab === 'profile' && (
          <div className="space-y-8 animate-fade-in text-right">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-100">
              <div>
                <h3 className="text-xl font-black text-stone-900 flex items-center gap-2">
                  <Building className="w-5 h-5 text-indigo-600" />
                  פרופילי עסק ומותג
                </h3>
                <p className="text-xs text-stone-400 font-medium mt-1">
                  ניהול עסקים ומותגים בארגון. באפשרותך להגדיר מספר עסקים ולבחור מי מהם ישמש כברירת המחדל האוטומטית בתוויות, מתכונים ודוחות.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddBusiness}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>הוסף עסק חדש</span>
              </button>
            </div>

            {/* רשימת כרטיסי עסקים */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-stone-600 uppercase tracking-wider">
                  רשימת העסקים המוגדרים ({businesses.length})
                </span>
                <span className="text-[11px] text-stone-400">
                  לחץ על "קבע כברירת מחדל" כדי לשנות את העסק הראשי
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {businesses.map((biz) => {
                  const isDef = biz.isDefault || biz.id === defaultBusinessId;
                  return (
                    <div
                      key={biz.id}
                      className={`relative rounded-2xl p-5 border transition-all text-right ${
                        isDef
                          ? 'border-indigo-400 bg-gradient-to-br from-indigo-50/50 to-white shadow-sm ring-2 ring-indigo-500/10'
                          : 'border-stone-200 bg-white hover:border-stone-300 hover:shadow-xs'
                      }`}
                    >
                      {/* כותרת כרטיס וסטטוס ברירת מחדל */}
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isDef ? 'bg-indigo-600 text-white' : 'bg-stone-100 text-stone-600'
                          }`}>
                            <Building className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-black text-stone-900 text-sm truncate" title={biz.name}>
                              {biz.name}
                            </h4>
                            {biz.orgId && (
                              <span className="text-[11px] font-mono text-stone-400 block">
                                ח.פ / רישום: {biz.orgId}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* תגית / כפתור ברירת מחדל */}
                        <div>
                          {isDef ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 border border-amber-300 shadow-xs">
                              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                              עסק ברירת מחדל
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetDefaultBusiness(biz.id)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold text-stone-600 hover:text-amber-700 hover:bg-amber-50 border border-stone-200 transition-all cursor-pointer"
                              title="קבע עסק זה כברירת מחדל במערכת"
                            >
                              <Star className="w-3.5 h-3.5 text-stone-400 hover:text-amber-500" />
                              קבע כברירת מחדל
                            </button>
                          )}
                        </div>
                      </div>

                      {/* פרטי קשר וכתובת */}
                      <div className="space-y-1.5 text-xs text-stone-600 pt-2 border-t border-stone-100 font-medium">
                        {biz.address ? (
                          <div className="flex items-center gap-2 truncate">
                            <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span className="truncate">{biz.address}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-stone-350 italic">
                            <MapPin className="w-3.5 h-3.5 text-stone-300 shrink-0" />
                            <span>כתובת לא צוינה</span>
                          </div>
                        )}

                        <div className="flex items-center gap-4 flex-wrap text-[11px]">
                          {biz.phone && (
                            <div className="flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span className="font-mono">{biz.phone}</span>
                            </div>
                          )}
                          {biz.email && (
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span className="font-mono">{biz.email}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* כפתורי פעולה */}
                      <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-stone-100">
                        <button
                          type="button"
                          onClick={() => handleOpenEditBusiness(biz)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>ערוך פרטים</span>
                        </button>

                        {businesses.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteBusiness(biz.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-stone-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="מחק עסק"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>מחק</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* מודאל הוספה / עריכת עסק */}
            {isBusinessModalOpen && editingBusiness && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
                <div 
                  className="bg-white rounded-3xl border border-stone-200 shadow-2xl w-full max-w-lg p-6 sm:p-8 space-y-6 text-right animate-scale-up"
                  role="dialog"
                  aria-modal="true"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                    <button
                      type="button"
                      onClick={() => {
                        setIsBusinessModalOpen(false);
                        setEditingBusiness(null);
                      }}
                      className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                    <div className="text-right">
                      <h3 className="text-lg font-black text-stone-900 flex items-center gap-2 justify-end">
                        <Building className="w-5 h-5 text-indigo-600" />
                        <span>{isNewBusiness ? 'הוספת עסק / מותג חדש' : 'עריכת פרטי עסק'}</span>
                      </h3>
                      <p className="text-xs text-stone-400 font-medium">
                        פרטים אלו ישמשו במתכונים, תוויות ודוחות איכות
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveBusinessModal} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-stone-700 block">
                        שם העסק / חברה מסחרית <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={editingBusiness.name}
                        onChange={(e) => setEditingBusiness({ ...editingBusiness, name: e.target.value })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
                        placeholder="לדוגמה: מעבדת פיתוח מזון NutriLabs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-black text-stone-700 block">ח.פ / מספר רישום</label>
                        <input
                          type="text"
                          value={editingBusiness.orgId || ''}
                          onChange={(e) => setEditingBusiness({ ...editingBusiness, orgId: e.target.value })}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm font-mono"
                          placeholder="516328409"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-black text-stone-700 block">טלפון ליצירת קשר</label>
                        <input
                          type="text"
                          value={editingBusiness.phone || ''}
                          onChange={(e) => setEditingBusiness({ ...editingBusiness, phone: e.target.value })}
                          className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm font-mono text-left"
                          placeholder="03-XXXXXXX"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-stone-700 block">כתובת אימייל רגולטורית</label>
                      <input
                        type="email"
                        value={editingBusiness.email || ''}
                        onChange={(e) => setEditingBusiness({ ...editingBusiness, email: e.target.value })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm font-mono text-left"
                        placeholder="qa@yourbusiness.co.il"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-stone-700 block">כתובת פיזית של המעבדה / מפעל</label>
                      <input
                        type="text"
                        value={editingBusiness.address || ''}
                        onChange={(e) => setEditingBusiness({ ...editingBusiness, address: e.target.value })}
                        className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
                        placeholder="רחוב, מספר, עיר"
                      />
                    </div>

                    <div className="pt-2">
                      <label className="flex items-center gap-3 p-3 bg-amber-50/70 border border-amber-200 rounded-xl cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingBusiness.isDefault)}
                          onChange={(e) => setEditingBusiness({ ...editingBusiness, isDefault: e.target.checked })}
                          className="w-4 h-4 text-indigo-600 rounded-md focus:ring-indigo-500"
                        />
                        <div className="text-right">
                          <span className="text-xs font-black text-amber-950 block">
                            קבע עסק זה כברירת מחדל במערכת
                          </span>
                          <span className="text-[11px] text-amber-800 font-medium">
                            עסק זה ייבחר אוטומטית כברירת מחדל ביצירת מתכונים, תוויות ודוחות.
                          </span>
                        </div>
                      </label>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsBusinessModalOpen(false);
                          setEditingBusiness(null);
                        }}
                        className="px-5 py-2.5 rounded-xl border border-stone-200 text-stone-600 font-bold text-xs hover:bg-stone-50 transition-colors cursor-pointer"
                      >
                        ביטול
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>שמור עסק</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ניהול שמות חברה לבחירה במתכון */}
            <div className="pt-6 border-t border-stone-200 space-y-4">
              <div>
                <h4 className="text-base font-black text-stone-900 flex items-center gap-2">
                  <Building className="w-4 h-4 text-indigo-600" />
                  שמות חברה לבחירה במתכון
                </h4>
                <p className="text-xs text-stone-500 font-medium mt-1">
                  הגדר רשימת שמות חברה (למשל: דקל שוקולד) שיופיעו לבחירה בשדה "שם חברה" במתכון. ברירת המחדל במתכון תהיה ריקה.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-xl">
                <div className="relative flex-1">
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-300">
                    <Building className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCompanyName();
                      }
                    }}
                    className="w-full pr-11 pl-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-semibold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all text-sm"
                    placeholder="הקלד שם חברה (למשל: דקל שוקולד)..."
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCompanyName}
                  disabled={!newCompanyName.trim()}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-stone-200 disabled:text-stone-400 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  הוסף שם חברה
                </button>
              </div>

              {companyNames.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {companyNames.map((comp) => (
                    <div
                      key={comp}
                      className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-indigo-50/70 border border-indigo-200/80 text-indigo-950 rounded-xl text-xs font-bold shadow-xs"
                    >
                      <Building className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>{comp}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCompanyName(comp)}
                        className="text-stone-400 hover:text-rose-600 transition-colors p-0.5 cursor-pointer"
                        title={`הסר את "${comp}"`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-stone-400 bg-stone-50 border border-dashed border-stone-200 rounded-xl px-4 py-3 max-w-xl">
                  טרם הוגדרו שמות חברה. הוסף שם חברה למעלה כדי לאפשר בחירה מהירה במתכון.
                </div>
              )}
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

            {/* Regulatory Standard Selection 1145 vs 1169 */}
            <div className="p-6 sm:p-7 bg-stone-50/80 border border-stone-200 rounded-[2rem] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200/70 pb-4">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-sm shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-base sm:text-lg font-black text-stone-900 leading-tight">
                      בחירת תקן בדיקה וסימון תזונתי מחייב
                    </h4>
                    <p className="text-xs text-stone-500 font-medium mt-1">
                      בחר בין בדיקה לפי תקן ישראלי ת"י 1145 לבין תקן אירופאי EU 1169. הבחירה קובעת את סדר הסימון התזונתי, בדיקות ה-QUID, אלרגנים ודוחות האנליזה.
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-black self-start sm:self-auto shrink-0 bg-white border border-stone-200 shadow-xs">
                  <span className="text-stone-400 font-bold">תקן נבחר:</span>
                  <span className={`px-2.5 py-0.5 rounded-lg text-xs font-black ${
                    regulatoryStandard === '1169'
                      ? 'bg-blue-100 text-blue-800 border border-blue-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}>
                    {regulatoryStandard === '1169' ? 'אירופאי EU 1169' : 'ישראלי ת"י 1145'}
                  </span>
                </div>
              </div>

              {/* Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1145 Option */}
                <button
                  type="button"
                  onClick={() => handleRegulatoryStandardChange('1145')}
                  className={`p-5 rounded-2xl border-2 text-right transition-all flex flex-col justify-between relative cursor-pointer group ${
                    regulatoryStandard === '1145'
                      ? 'bg-emerald-50/50 border-emerald-500 shadow-sm ring-2 ring-emerald-500/15'
                      : 'bg-white border-stone-200 hover:border-stone-300 hover:bg-stone-50/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs transition-colors ${
                          regulatoryStandard === '1145'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-stone-100 text-stone-600 group-hover:bg-stone-200'
                        }`}>
                          1145
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-stone-900">תקן ישראלי ת"י 1145</span>
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-black rounded-md">
                              ישראל
                            </span>
                          </div>
                          <span className="text-[11px] text-stone-400 font-bold block mt-0.5">סימון מזון ארוז מראש</span>
                        </div>
                      </div>

                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                        regulatoryStandard === '1145'
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-stone-300 bg-white'
                      }`}>
                        {regulatoryStandard === '1145' && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>

                    <p className="text-xs text-stone-600 font-medium leading-relaxed mb-3">
                      התקן הישראלי הרשמי של משרד הבריאות ומכון התקנים. סדר סימון תזונתי ישראלי, בדיקת עוסקים, סעיף 8.2 ל-QUID וכללי "בטעם" מול "עם".
                    </p>

                    <ul className="text-[11px] text-stone-600 space-y-1.5 border-t border-stone-200/60 pt-3 font-medium">
                      <li className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        <span><strong>סדר סימון:</strong> אנרגיה ← שומנים ← נתרן ← פחמימות ← סוכרים ← סיבים ← חלבונים</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        <span><strong>רגולציה:</strong> משרד הבריאות, חוק הגנת הצרכן וכללי סימון כמותי ישראלי</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        <span><strong>אימות AI:</strong> פטור רכיבי טעם מ-QUID ואנליזה לשוק המקומי</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-4 pt-2.5 border-t border-stone-100 flex items-center justify-between text-xs font-bold">
                    <span className={regulatoryStandard === '1145' ? 'text-emerald-700 font-black' : 'text-stone-400'}>
                      {regulatoryStandard === '1145' ? '✓ תקן פעיל כעת' : 'לחץ להגדרה כתקן פעיל'}
                    </span>
                  </div>
                </button>

                {/* 1169 Option */}
                <button
                  type="button"
                  onClick={() => handleRegulatoryStandardChange('1169')}
                  className={`p-5 rounded-2xl border-2 text-right transition-all flex flex-col justify-between relative cursor-pointer group ${
                    regulatoryStandard === '1169'
                      ? 'bg-blue-50/50 border-blue-500 shadow-sm ring-2 ring-blue-500/15'
                      : 'bg-white border-stone-200 hover:border-stone-300 hover:bg-stone-50/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs transition-colors ${
                          regulatoryStandard === '1169'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-stone-100 text-stone-600 group-hover:bg-stone-200'
                        }`}>
                          1169
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-stone-900">תקן אירופאי EU 1169</span>
                            <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-black rounded-md">
                              איחוד אירופי / יצוא
                            </span>
                          </div>
                          <span className="text-[11px] text-stone-400 font-bold block mt-0.5">Regulation (EU) No 1169/2011</span>
                        </div>
                      </div>

                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                        regulatoryStandard === '1169'
                          ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                          : 'border-stone-300 bg-white'
                      }`}>
                        {regulatoryStandard === '1169' && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>

                    <p className="text-xs text-stone-600 font-medium leading-relaxed mb-3">
                      תקנת המידע למזון לצרכנים של האיחוד האירופי (FIC). מיועד לשוק האירופי וליצוא, סימון מלח במקום נתרן ועיגול אירופי.
                    </p>

                    <ul className="text-[11px] text-stone-600 space-y-1.5 border-t border-stone-200/60 pt-3 font-medium">
                      <li className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                        <span><strong>סדר סימון:</strong> אנרגיה (kJ/kcal) ← שומנים ← שומן רווי ← פחמימות ← סוכרים ← חלבונים ← מלח</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                        <span><strong>סימון מלח (Salt):</strong> חישוב אוטומטי של מלח לפי נתרן × 2.5</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                        <span><strong>אלרגנים:</strong> הדגשת 14 אלרגנים עיקריים ברשימת הרכיבים לפי נספח II</span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-4 pt-2.5 border-t border-stone-100 flex items-center justify-between text-xs font-bold">
                    <span className={regulatoryStandard === '1169' ? 'text-blue-700 font-black' : 'text-stone-400'}>
                      {regulatoryStandard === '1169' ? '✓ תקן פעיל כעת' : 'לחץ להגדרה כתקן פעיל'}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-stone-400 uppercase tracking-widest block">תקן סימון ובדיקה רגולטורי</label>
                <select 
                  value={regulatoryStandard}
                  onChange={(e) => handleRegulatoryStandardChange(e.target.value as RegulatoryStandard)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-4 py-3 text-sm font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-555/20 focus:border-indigo-500 transition-all outline-none"
                >
                  <option value="1145">תקן ישראלי ת"י 1145 (סימון מזון ארוז מראש)</option>
                  <option value="1169">תקן אירופאי EU 1169 (Regulation (EU) No 1169/2011)</option>
                </select>
              </div>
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
                            <div className="space-y-3 border-t border-stone-100 pt-3.5">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                  <span className="text-[11px] font-black text-stone-700 uppercase tracking-wider block">
                                    בחר אלרגנים מסוג "עלול להכיל" המשויכים למקור סיכון זה:
                                  </span>
                                  <span className="text-[10px] text-stone-400 font-bold block">
                                    עבור אגוזים ודגנים: ניתן לסמן את כל הקבוצה (כל סוגי האגוזים/דגנים) או לסמן תתי-אלרגנים פרטניים.
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 self-start sm:self-auto">
                                  <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-150">
                                    {rs.allergenIds.length} נבחרו
                                  </span>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {ANNEX_II_ALLERGENS.map(allergen => {
                                  const allergenId = allergen.id!;
                                  const subItems = ALLERGEN_SUB_ITEMS[allergenId];
                                  const hasSubs = !!subItems && subItems.length > 0;

                                  if (hasSubs) {
                                    const allSubIds = subItems.map(s => s.id);
                                    const hasLegacyParent = rs.allergenIds.includes(allergenId) && !allSubIds.some(sId => rs.allergenIds.includes(sId));
                                    const isSubItemChecked = (subId: string) => hasLegacyParent || rs.allergenIds.includes(subId);
                                    const selectedSubCount = allSubIds.filter(isSubItemChecked).length;
                                    const isAllSelected = selectedSubCount === allSubIds.length;
                                    const isPartiallySelected = selectedSubCount > 0 && selectedSubCount < allSubIds.length;
                                    const pickerKey = `${rs.id}_${allergenId}`;
                                    const isExpanded = openSubPicker[pickerKey] ?? (isPartiallySelected || isAllSelected);

                                    return (
                                      <div 
                                        key={allergenId}
                                        className={`rounded-2xl border transition-all p-3 ${
                                          isAllSelected
                                            ? 'bg-indigo-50/70 border-indigo-300 ring-1 ring-indigo-200 shadow-2xs'
                                            : isPartiallySelected
                                            ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-200 shadow-2xs'
                                            : 'bg-stone-50/60 border-stone-200 hover:border-stone-300'
                                        }`}
                                      >
                                        {/* Header with Group Toggle & Sub-allergens toggle button */}
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex items-center gap-2 min-w-0">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const updated = [...workspaces];
                                                let nextIds = [...rs.allergenIds];
                                                if (isAllSelected || isPartiallySelected) {
                                                  // Deselect all (parent + sub items)
                                                  nextIds = nextIds.filter(id => id !== allergenId && !allSubIds.includes(id));
                                                } else {
                                                  // Select all sub-allergens + parent ID
                                                  nextIds = Array.from(new Set([...nextIds, allergenId, ...allSubIds]));
                                                }
                                                updated[wsIndex].riskSources[rsIndex].allergenIds = nextIds;
                                                setWorkspaces(updated);
                                              }}
                                              className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 cursor-pointer ${
                                                isAllSelected
                                                  ? 'bg-indigo-600 border-indigo-700 text-white shadow-xs'
                                                  : isPartiallySelected
                                                  ? 'bg-amber-600 border-amber-700 text-white shadow-xs'
                                                  : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                                              }`}
                                            >
                                              <div className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                                isAllSelected || isPartiallySelected ? 'bg-white/20 border-white text-white' : 'border-stone-400 bg-white'
                                              }`}>
                                                {(isAllSelected || isPartiallySelected) && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                              </div>
                                              <span>
                                                {allergenId === '8' ? 'אגוזים (כל סוגי האגוזים)' : allergenId === '1' ? 'דגנים מכילים גלוטן (כל הסוגים)' : allergen.name_he}
                                              </span>
                                            </button>

                                            {isPartiallySelected && (
                                              <span className="text-[10px] font-black text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-md">
                                                {selectedSubCount} מתוך {subItems.length} נבחרו
                                              </span>
                                            )}
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenSubPicker(prev => ({ ...prev, [pickerKey]: !isExpanded }));
                                            }}
                                            className="flex items-center gap-1 text-[11px] font-bold text-stone-500 hover:text-stone-800 px-2 py-1 rounded-lg hover:bg-white/80 transition-colors cursor-pointer"
                                            title="הצג/הסתר בחירת תתי-אלרגנים"
                                          >
                                            <span>תתי-{allergenId === '8' ? 'אגוזים' : 'דגנים'} ({subItems.length})</span>
                                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                          </button>
                                        </div>

                                        {/* Expandable sub-allergens chips */}
                                        {isExpanded && (
                                          <div className="mt-3 pt-2.5 border-t border-stone-200/80 space-y-2">
                                            <div className="flex items-center justify-between text-[10px] font-bold text-stone-500 px-1">
                                              <span>סמן תתי-אלרגנים ספציפיים עבור {allergen.name_he}:</span>
                                              <div className="flex items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...workspaces];
                                                    const nextIds = Array.from(new Set([...rs.allergenIds, allergenId, ...allSubIds]));
                                                    updated[wsIndex].riskSources[rsIndex].allergenIds = nextIds;
                                                    setWorkspaces(updated);
                                                  }}
                                                  className="text-indigo-600 hover:underline cursor-pointer font-bold"
                                                >
                                                  סמן הכל
                                                </button>
                                                <span>•</span>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    const updated = [...workspaces];
                                                    const nextIds = rs.allergenIds.filter(id => id !== allergenId && !allSubIds.includes(id));
                                                    updated[wsIndex].riskSources[rsIndex].allergenIds = nextIds;
                                                    setWorkspaces(updated);
                                                  }}
                                                  className="text-stone-500 hover:text-red-600 hover:underline cursor-pointer font-bold"
                                                >
                                                  נקה הכל
                                                </button>
                                              </div>
                                            </div>

                                            <div className="flex flex-wrap gap-1.5">
                                              {subItems.map(sub => {
                                                const isSubSelected = isSubItemChecked(sub.id);
                                                return (
                                                  <button
                                                    key={sub.id}
                                                    type="button"
                                                    onClick={() => {
                                                      const updated = [...workspaces];
                                                      let nextIds: string[];

                                                      if (hasLegacyParent) {
                                                        // Legacy state where all sub-items were implied.
                                                        // User clicked one to deselect it: keep the other sub-items, remove this one and remove allergenId
                                                        nextIds = rs.allergenIds.filter(id => id !== allergenId && !allSubIds.includes(id));
                                                        allSubIds.forEach(sId => {
                                                          if (sId !== sub.id) {
                                                            nextIds.push(sId);
                                                          }
                                                        });
                                                      } else if (isSubSelected) {
                                                        // Currently selected -> remove sub.id AND remove parent allergenId (so parent doesn't remain when partially selected)
                                                        nextIds = rs.allergenIds.filter(id => id !== sub.id && id !== allergenId);
                                                      } else {
                                                        // Currently unselected -> add sub.id (and remove parent allergenId unless all are now selected)
                                                        const base = rs.allergenIds.filter(id => id !== allergenId);
                                                        nextIds = [...base, sub.id];
                                                        const willHaveAll = allSubIds.every(sId => sId === sub.id || nextIds.includes(sId));
                                                        if (willHaveAll) {
                                                          nextIds.push(allergenId);
                                                        }
                                                      }
                                                      updated[wsIndex].riskSources[rsIndex].allergenIds = Array.from(new Set(nextIds));
                                                      setWorkspaces(updated);
                                                    }}
                                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                                                      isSubSelected
                                                        ? 'bg-indigo-600 border-indigo-700 text-white shadow-2xs'
                                                        : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-100 hover:border-stone-300'
                                                    }`}
                                                  >
                                                    <div className={`w-3 h-3 rounded flex items-center justify-center border ${
                                                      isSubSelected ? 'bg-white/20 border-white text-white' : 'border-stone-300 bg-white'
                                                    }`}>
                                                      {isSubSelected && <Check className="w-2 h-2 stroke-[3]" />}
                                                    </div>
                                                    <span>{sub.name_he}</span>
                                                  </button>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  }

                                  // Regular allergen without sub-allergens
                                  const isSelected = rs.allergenIds.includes(allergenId);
                                  return (
                                    <div 
                                      key={allergenId}
                                      className={`rounded-2xl border transition-all p-3 flex items-center justify-between gap-2 ${
                                        isSelected
                                          ? 'bg-indigo-50/70 border-indigo-300 ring-1 ring-indigo-200 shadow-2xs'
                                          : 'bg-stone-50/60 border-stone-200 hover:border-stone-300'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const updated = [...workspaces];
                                            const nextIds = isSelected 
                                              ? rs.allergenIds.filter(id => id !== allergenId)
                                              : [...rs.allergenIds, allergenId];
                                            updated[wsIndex].riskSources[rsIndex].allergenIds = nextIds;
                                            setWorkspaces(updated);
                                          }}
                                          className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                                            isSelected 
                                              ? 'bg-indigo-600 border-indigo-700 text-white shadow-xs' 
                                              : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100'
                                          }`}
                                        >
                                          <div className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                            isSelected ? 'bg-white/20 border-white text-white' : 'border-stone-400 bg-white'
                                          }`}>
                                            {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                          </div>
                                          <span>{allergen.name_he}</span>
                                        </button>
                                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wide">
                                          {allergen.name_en}
                                        </span>
                                      </div>

                                      <span className="text-[10px] font-mono font-bold text-stone-500 bg-white px-2 py-0.5 rounded border border-stone-200">
                                        {allergen.eu_ref_code}
                                      </span>
                                    </div>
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
