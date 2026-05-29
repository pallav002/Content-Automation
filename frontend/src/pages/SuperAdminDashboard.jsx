import { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  FiLogOut, FiGrid, FiUser, FiRefreshCw, FiUsers,
  FiPlus, FiCpu, FiX, FiZap, FiChevronRight, FiMenu,
  FiEye, FiEyeOff, FiToggleLeft, FiToggleRight, FiKey, FiCheck, FiLink,
  FiPhone, FiMapPin, FiGlobe, FiBriefcase, FiHash, FiMail, FiCalendar, FiTrash2,
  FiChevronDown, FiSearch, FiBarChart2, FiDollarSign, FiSliders, FiSave,
  FiActivity, FiLinkedin, FiAtSign, FiSettings
} from 'react-icons/fi';

// api instance (from services/api.js) handles auth token + base URL automatically

const MODEL_META = {
  GEMINI:    { grad: 'from-violet-500 to-blue-500',    bg: 'bg-violet-50',    border: 'border-violet-200',    text: 'text-violet-600',    logo: 'G', placeholder: 'AIzaSyâ€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢' },
  OPENAI:    { grad: 'from-emerald-500 to-teal-500',   bg: 'bg-emerald-50',   border: 'border-emerald-200',   text: 'text-emerald-600',   logo: 'O', placeholder: 'sk-proj-â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢' },
  ANTHROPIC: { grad: 'from-orange-500 to-amber-500',   bg: 'bg-orange-50',    border: 'border-orange-200',    text: 'text-orange-600',    logo: 'A', placeholder: 'sk-ant-api03-â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢' },
};
const KEY_DOCS = {
  GEMINI:    'aistudio.google.com â†’ Get API Key',
  OPENAI:    'platform.openai.com/api-keys â†’ Create new secret key',
  ANTHROPIC: 'console.anthropic.com/settings/keys â†’ Create Key',
};
const getMeta = (key) => MODEL_META[key] || MODEL_META.GEMINI;

const CARD_COLORS = [
  'from-violet-500 to-purple-600',
  'from-blue-500 to-cyan-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500',
  'from-amber-500 to-orange-500',
  'from-indigo-500 to-blue-600',
  'from-fuchsia-500 to-purple-500',
  'from-teal-500 to-emerald-600',
];
const getCardColor = (id) => CARD_COLORS[(id || 'a').charCodeAt(0) % CARD_COLORS.length];
const getInitials = (name) => (name || '?').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

const INDUSTRIES = [
  'Technology', 'Healthcare', 'Finance & Banking', 'Retail & E-Commerce',
  'Education', 'Manufacturing', 'Media & Marketing', 'Real Estate', 'Legal',
  'Logistics', 'Hospitality', 'Agriculture', 'Other',
];

const COUNTRY_CODES = [
  { code: '+93',  iso: 'AF', name: 'Afghanistan',          maxLen: 9  },
  { code: '+355', iso: 'AL', name: 'Albania',              maxLen: 9  },
  { code: '+213', iso: 'DZ', name: 'Algeria',              maxLen: 9  },
  { code: '+54',  iso: 'AR', name: 'Argentina',            maxLen: 10 },
  { code: '+61',  iso: 'AU', name: 'Australia',            maxLen: 9  },
  { code: '+43',  iso: 'AT', name: 'Austria',              maxLen: 10 },
  { code: '+973', iso: 'BH', name: 'Bahrain',              maxLen: 8  },
  { code: '+880', iso: 'BD', name: 'Bangladesh',           maxLen: 10 },
  { code: '+32',  iso: 'BE', name: 'Belgium',              maxLen: 9  },
  { code: '+975', iso: 'BT', name: 'Bhutan',               maxLen: 8  },
  { code: '+55',  iso: 'BR', name: 'Brazil',               maxLen: 11 },
  { code: '+855', iso: 'KH', name: 'Cambodia',             maxLen: 9  },
  { code: '+1',   iso: 'CA', name: 'Canada',               maxLen: 10 },
  { code: '+56',  iso: 'CL', name: 'Chile',                maxLen: 9  },
  { code: '+86',  iso: 'CN', name: 'China',                maxLen: 11 },
  { code: '+57',  iso: 'CO', name: 'Colombia',             maxLen: 10 },
  { code: '+385', iso: 'HR', name: 'Croatia',              maxLen: 9  },
  { code: '+420', iso: 'CZ', name: 'Czech Republic',       maxLen: 9  },
  { code: '+45',  iso: 'DK', name: 'Denmark',              maxLen: 8  },
  { code: '+20',  iso: 'EG', name: 'Egypt',                maxLen: 10 },
  { code: '+251', iso: 'ET', name: 'Ethiopia',             maxLen: 9  },
  { code: '+358', iso: 'FI', name: 'Finland',              maxLen: 9  },
  { code: '+33',  iso: 'FR', name: 'France',               maxLen: 9  },
  { code: '+49',  iso: 'DE', name: 'Germany',              maxLen: 11 },
  { code: '+233', iso: 'GH', name: 'Ghana',                maxLen: 9  },
  { code: '+30',  iso: 'GR', name: 'Greece',               maxLen: 10 },
  { code: '+852', iso: 'HK', name: 'Hong Kong',            maxLen: 8  },
  { code: '+36',  iso: 'HU', name: 'Hungary',              maxLen: 9  },
  { code: '+91',  iso: 'IN', name: 'India',                maxLen: 10 },
  { code: '+62',  iso: 'ID', name: 'Indonesia',            maxLen: 12 },
  { code: '+98',  iso: 'IR', name: 'Iran',                 maxLen: 10 },
  { code: '+964', iso: 'IQ', name: 'Iraq',                 maxLen: 10 },
  { code: '+353', iso: 'IE', name: 'Ireland',              maxLen: 9  },
  { code: '+972', iso: 'IL', name: 'Israel',               maxLen: 9  },
  { code: '+39',  iso: 'IT', name: 'Italy',                maxLen: 10 },
  { code: '+81',  iso: 'JP', name: 'Japan',                maxLen: 10 },
  { code: '+962', iso: 'JO', name: 'Jordan',               maxLen: 9  },
  { code: '+254', iso: 'KE', name: 'Kenya',                maxLen: 9  },
  { code: '+965', iso: 'KW', name: 'Kuwait',               maxLen: 8  },
  { code: '+961', iso: 'LB', name: 'Lebanon',              maxLen: 8  },
  { code: '+60',  iso: 'MY', name: 'Malaysia',             maxLen: 10 },
  { code: '+960', iso: 'MV', name: 'Maldives',             maxLen: 7  },
  { code: '+52',  iso: 'MX', name: 'Mexico',               maxLen: 10 },
  { code: '+212', iso: 'MA', name: 'Morocco',              maxLen: 9  },
  { code: '+95',  iso: 'MM', name: 'Myanmar',              maxLen: 9  },
  { code: '+977', iso: 'NP', name: 'Nepal',                maxLen: 10 },
  { code: '+31',  iso: 'NL', name: 'Netherlands',          maxLen: 9  },
  { code: '+64',  iso: 'NZ', name: 'New Zealand',          maxLen: 9  },
  { code: '+234', iso: 'NG', name: 'Nigeria',              maxLen: 10 },
  { code: '+47',  iso: 'NO', name: 'Norway',               maxLen: 8  },
  { code: '+968', iso: 'OM', name: 'Oman',                 maxLen: 8  },
  { code: '+92',  iso: 'PK', name: 'Pakistan',             maxLen: 10 },
  { code: '+51',  iso: 'PE', name: 'Peru',                 maxLen: 9  },
  { code: '+63',  iso: 'PH', name: 'Philippines',          maxLen: 10 },
  { code: '+48',  iso: 'PL', name: 'Poland',               maxLen: 9  },
  { code: '+351', iso: 'PT', name: 'Portugal',             maxLen: 9  },
  { code: '+974', iso: 'QA', name: 'Qatar',                maxLen: 8  },
  { code: '+40',  iso: 'RO', name: 'Romania',              maxLen: 9  },
  { code: '+7',   iso: 'RU', name: 'Russia',               maxLen: 10 },
  { code: '+966', iso: 'SA', name: 'Saudi Arabia',         maxLen: 9  },
  { code: '+65',  iso: 'SG', name: 'Singapore',            maxLen: 8  },
  { code: '+27',  iso: 'ZA', name: 'South Africa',         maxLen: 9  },
  { code: '+82',  iso: 'KR', name: 'South Korea',          maxLen: 10 },
  { code: '+34',  iso: 'ES', name: 'Spain',                maxLen: 9  },
  { code: '+94',  iso: 'LK', name: 'Sri Lanka',            maxLen: 9  },
  { code: '+46',  iso: 'SE', name: 'Sweden',               maxLen: 9  },
  { code: '+41',  iso: 'CH', name: 'Switzerland',          maxLen: 9  },
  { code: '+886', iso: 'TW', name: 'Taiwan',               maxLen: 9  },
  { code: '+255', iso: 'TZ', name: 'Tanzania',             maxLen: 9  },
  { code: '+66',  iso: 'TH', name: 'Thailand',             maxLen: 9  },
  { code: '+90',  iso: 'TR', name: 'Turkey',               maxLen: 10 },
  { code: '+256', iso: 'UG', name: 'Uganda',               maxLen: 9  },
  { code: '+380', iso: 'UA', name: 'Ukraine',              maxLen: 9  },
  { code: '+971', iso: 'AE', name: 'United Arab Emirates', maxLen: 9  },
  { code: '+44',  iso: 'GB', name: 'United Kingdom',       maxLen: 10 },
  { code: '+1',   iso: 'US', name: 'United States',        maxLen: 10 },
  { code: '+84',  iso: 'VN', name: 'Vietnam',              maxLen: 10 },
];

const flagUrl = (iso) => `https://flagcdn.com/w20/${iso.toLowerCase()}.png`;

const SuperAdminDashboard = () => {
  const { user, logout } = useAuth();
  const [activeSection, setActiveSection] = useState('enterprises');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alert, setAlert] = useState(null);

  // Enterprise list
  const [enterprises, setEnterprises] = useState([]);
  const [fetchingEnterprises, setFetchingEnterprises] = useState(true);

  // Modals
  const [showAddModal, setShowAddModal]       = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedEnterprise, setSelectedEnterprise] = useState(null);
  const [confirmDeleteEnt, setConfirmDeleteEnt] = useState(null);

  // Registration form
  const [tenantId, setTenantId]           = useState('');
  const [name, setName]                   = useState('');
  const [domain, setDomain]               = useState('');
  const [industry, setIndustry]           = useState('');
  const [phone, setPhone]                 = useState('');
  const [selectedCountry, setSelectedCountry] = useState(() => COUNTRY_CODES.find(c => c.iso === 'IN'));
  const [showCountryDD, setShowCountryDD]     = useState(false);
  const [countrySearch, setCountrySearch]     = useState('');
  const countryDDRef = useRef(null);
  const [gstNo, setGstNo]                 = useState('');
  const [address, setAddress]             = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminEmail, setAdminEmail]       = useState('');
  const [initMaxEmployees, setInitMaxEmployees]     = useState('10');
  const [initDailyGenLimit, setInitDailyGenLimit]   = useState('100');
  const [creatingEnterprise, setCreatingEnterprise] = useState(false);

  const [usersModal, setUsersModal]         = useState(null);
  const [fetchingUsers, setFetchingUsers]   = useState(false);

  // AI Models
  const [aiModels, setAiModels]         = useState([]);
  const [expandedCard, setExpandedCard] = useState(null);
  const [keyInput, setKeyInput]         = useState('');
  const [savingModel, setSavingModel]   = useState(false);
  const [showKeyInput, setShowKeyInput]   = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);

  // Usage & Limits
  const [usageData, setUsageData]           = useState([]);
  const [fetchingUsage, setFetchingUsage]   = useState(false);
  const [editingLimits, setEditingLimits]   = useState(null);
  const [limitEmployees, setLimitEmployees] = useState('');
  const [limitDailyGen, setLimitDailyGen]   = useState('');
  const [savingLimits, setSavingLimits]     = useState(false);
  const [usageDetailEnt, setUsageDetailEnt] = useState(null);

  const showAlert = (type, message) => { setAlert({ type, message }); setTimeout(() => setAlert(null), 6000); };

  const fetchEnterprises = async () => {
    setFetchingEnterprises(true);
    try {
      const res = await api.get(`/api/superadmin/enterprises`);
      setEnterprises(res.data);
    } catch (err) {
      showAlert('error', !err.response ? 'Cannot connect to backend.' : 'Failed to load enterprises.');
    } finally { setFetchingEnterprises(false); }
  };

  const resetForm = () => {
    setTenantId(''); setName(''); setDomain(''); setIndustry(''); setPhone('');
    setSelectedCountry(COUNTRY_CODES.find(c => c.iso === 'IN')); setShowCountryDD(false); setCountrySearch('');
    setGstNo(''); setAddress('');
    setAdminUsername(''); setAdminPassword(''); setAdminEmail('');
    setInitMaxEmployees('10'); setInitDailyGenLimit('100');
  };

  const handleCreateEnterprise = async (e) => {
    e.preventDefault(); setCreatingEnterprise(true);
    try {
      await api.post(`/api/auth/register-tenant`, {
        tenantId, name, domain, industry,
        phone: phone ? `${selectedCountry.code} ${phone}` : '',
        gstNo, address,
        username: adminUsername, password: adminPassword, email: adminEmail,
        maxEmployees: initMaxEmployees || '10',
        dailyGenerationLimit: initDailyGenLimit || '100',
      });
      showAlert('success', `Enterprise "${name}" registered successfully!`);
      resetForm();
      setShowAddModal(false);
      fetchEnterprises();
    } catch (err) {
      showAlert('error', err.response?.data?.message || 'Failed to register enterprise.');
    } finally { setCreatingEnterprise(false); }
  };

  const deleteEnterprise = async (ent) => {
    try {
      await api.delete(`/api/superadmin/enterprises/${encodeURIComponent(ent.id)}`);
      showAlert('success', `Enterprise "${ent.name}" deleted.`);
      setConfirmDeleteEnt(null);
      setShowDetailModal(false);
      fetchEnterprises();
    } catch (err) {
      showAlert('error', err.response?.data?.message || 'Failed to delete enterprise.');
      setConfirmDeleteEnt(null);
    }
  };

  const toggleEnterprise = async (ent) => {
    const action = ent.isActive ? 'deactivate' : 'activate';
    try { await api.patch(`/api/superadmin/enterprises/${encodeURIComponent(ent.id)}/${action}`); fetchEnterprises(); }
    catch { showAlert('error', `Failed to ${action} enterprise.`); }
  };

  const viewEnterpriseUsers = async (ent) => {
    setFetchingUsers(true); setUsersModal({ tenantName: ent.name, users: [] });
    try { const res = await api.get(`/api/superadmin/enterprises/${encodeURIComponent(ent.id)}/users`); setUsersModal({ tenantName: ent.name, users: res.data }); }
    catch { showAlert('error', 'Failed to load users.'); setUsersModal(null); }
    finally { setFetchingUsers(false); }
  };

  const fetchAiModels = async () => {
    try { const res = await api.get(`/api/superadmin/ai-models`); setAiModels(res.data); }
    catch (err) { console.error('Failed to load AI models:', err); }
  };

  const openKeyInput = (model) => { setExpandedCard(model.modelKey); setKeyInput(''); };
  const closeKeyInput = () => { setExpandedCard(null); setKeyInput(''); };

  const handleSaveKey = async (model) => {
    if (!keyInput.trim()) return; setSavingModel(true);
    try {
      await api.post(`/api/superadmin/ai-models/${model.modelKey}/connect`, { apiKey: keyInput.trim() });
      showAlert('success', `${model.displayName} connected!`); closeKeyInput(); fetchAiModels();
    } catch (err) { showAlert('error', err.response?.data?.message || 'Failed to save API key.'); }
    finally { setSavingModel(false); }
  };

  const activateModel = async (modelKey) => {
    try { await api.patch(`/api/superadmin/ai-models/${modelKey}/activate`); showAlert('success', 'Active model updated.'); fetchAiModels(); }
    catch (err) { showAlert('error', err.response?.data?.message || 'Failed to activate model.'); }
  };

  const deactivateModel = async (modelKey) => {
    try { await api.patch(`/api/superadmin/ai-models/${modelKey}/deactivate`); showAlert('success', 'Model deactivated â€” no model is currently active.'); fetchAiModels(); }
    catch (err) { showAlert('error', err.response?.data?.message || 'Failed to deactivate model.'); }
  };

  const disconnectModel = async (modelKey, displayName) => {
    try { await api.delete(`/api/superadmin/ai-models/${modelKey}/disconnect`); showAlert('success', `${displayName} disconnected.`); closeKeyInput(); fetchAiModels(); }
    catch { showAlert('error', 'Failed to disconnect model.'); }
  };

  const fetchUsageData = async () => {
    setFetchingUsage(true);
    try {
      const res = await api.get(`/api/superadmin/usage`);
      setUsageData(res.data);
    } catch (err) {
      showAlert('error', !err.response ? 'Cannot connect to backend.' : 'Failed to load usage data.');
    } finally { setFetchingUsage(false); }
  };

  const openLimitEdit = (ent) => {
    setEditingLimits(ent.tenantId);
    setLimitEmployees(String(ent.maxEmployees));
    setLimitDailyGen(String(ent.dailyGenerationLimit));
  };

  const saveEnterpriseLimits = async (tenantId) => {
    const maxEmp = parseInt(limitEmployees, 10);
    const dailyGen = parseInt(limitDailyGen, 10);
    if (isNaN(maxEmp) || isNaN(dailyGen) || maxEmp < 1 || dailyGen < 1) {
      showAlert('error', 'Please enter valid positive numbers for both limits.');
      return;
    }
    setSavingLimits(true);
    try {
      await api.patch(`/api/superadmin/enterprises/${encodeURIComponent(tenantId)}/limits`, {
        maxEmployees: maxEmp,
        dailyGenerationLimit: dailyGen,
      });
      showAlert('success', 'Limits updated successfully.');
      setEditingLimits(null);
      fetchUsageData();
    } catch (err) {
      showAlert('error', err.response?.data?.message || 'Failed to update limits.');
    } finally { setSavingLimits(false); }
  };

  useEffect(() => { fetchEnterprises(); fetchAiModels(); }, []);

  useEffect(() => {
    const handler = (e) => {
      if (countryDDRef.current && !countryDDRef.current.contains(e.target)) {
        setShowCountryDD(false);
        setCountrySearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (activeSection === 'usage-limits' || activeSection === 'settings') fetchUsageData();
  }, [activeSection]);

  const SIDEBAR = [
    { key: 'enterprises',  label: 'Enterprises',    icon: FiGrid       },
    { key: 'ai-models',    label: 'AI Models',      icon: FiCpu        },
    { key: 'usage-limits', label: 'Usage & Limits', icon: FiBarChart2  },
    { key: 'settings',     label: 'Settings',       icon: FiSettings   },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7FF] text-slate-800 flex flex-col">

      {/* â”€â”€ Header â”€â”€ */}
      <header className="bg-white border-b border-slate-200/80 px-4 lg:px-6 py-3.5 flex items-center justify-between z-20 flex-shrink-0 shadow-sm">
        <div className="flex items-center space-x-3">
          <button onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 text-slate-400 hover:text-slate-700 cursor-pointer rounded-lg hover:bg-slate-100">
            <FiMenu className="w-5 h-5" />
          </button>
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center font-black text-white text-xs shadow-lg shadow-violet-200">SA</div>
          <div>
            <h1 className="text-sm font-extrabold tracking-tight text-slate-900 leading-none">AutoContent.AI</h1>
            <span className="text-[9px] text-violet-600 font-bold tracking-widest uppercase">Super Admin Console</span>
          </div>
        </div>
        <div className="flex items-center space-x-2 lg:space-x-3">
          <div className="hidden sm:flex text-[11px] font-semibold text-slate-500 items-center space-x-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
            <FiUser className="w-3 h-3 text-violet-500" />
            <span>{user?.username}</span>
          </div>
          <button onClick={logout} title="Logout"
            className="p-2 hover:bg-rose-50 hover:text-rose-600 border border-transparent hover:border-rose-200 rounded-xl transition-all cursor-pointer text-slate-400">
            <FiLogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">

        {/* Mobile overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 bg-black/60 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* â”€â”€ Sidebar â”€â”€ */}
        <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-52 bg-[#0D0B1E] border-r border-white/5 flex flex-col py-5 px-3 flex-shrink-0 transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest px-3 mb-3">Platform</p>
          <nav className="space-y-0.5">
            {SIDEBAR.map(({ key, label, icon: Icon }) => (
              <button key={key} onClick={() => { setActiveSection(key); setSidebarOpen(false); }}
                className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer text-left ${
                  activeSection === key
                    ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30'
                    : 'text-white/40 hover:text-white/80 hover:bg-white/5'
                }`}>
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{label}</span>
                {activeSection === key && <FiChevronRight className="w-3 h-3 ml-auto text-violet-400" />}
              </button>
            ))}
          </nav>

          <div className="mt-auto pt-4 border-t border-white/5">
            {aiModels.filter(m => m.active).map(m => {
              const meta = getMeta(m.modelKey);
              return (
                <div key={m.modelKey} className="px-3 py-2 rounded-xl bg-violet-600/10 border border-violet-500/15">
                  <p className="text-[9px] font-bold text-white/20 uppercase mb-1">Active AI</p>
                  <div className="flex items-center space-x-2">
                    <div className={`w-5 h-5 rounded-md bg-gradient-to-br ${meta.grad} flex items-center justify-center text-white font-black text-[9px]`}>{meta.logo}</div>
                    <span className="text-[10px] font-bold text-violet-300 truncate">{m.displayName}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* â”€â”€ Main â”€â”€ */}
        <main className="flex-1 overflow-auto p-6 md:p-8 text-left">

          {alert && (
            <div className={`mb-6 p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
              alert.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}>
              <span>{alert.message}</span>
              <button onClick={() => setAlert(null)} className="cursor-pointer ml-4 flex-shrink-0"><FiX className="w-3.5 h-3.5" /></button>
            </div>
          )}

          {/* â•â•â•â• ENTERPRISES â•â•â•â• */}
          {activeSection === 'enterprises' && (
            <div className="space-y-6">
              {/* Section header */}
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                  <h2 className="text-xl md:text-2xl font-extrabold text-slate-900">Enterprise Management</h2>
                  <p className="text-xs text-slate-500 mt-1">Manage enterprise client workspaces on the platform.</p>
                </div>
                <div className="flex items-center space-x-2 flex-shrink-0">
                  <button onClick={fetchEnterprises} title="Refresh"
                    className="p-2.5 rounded-xl hover:bg-slate-100 transition-all text-slate-400 hover:text-violet-600 cursor-pointer border border-slate-200">
                    <FiRefreshCw className={`w-3.5 h-3.5 ${fetchingEnterprises ? 'animate-spin' : ''}`} />
                  </button>
                  <button onClick={() => setShowAddModal(true)}
                    className="flex items-center space-x-2 px-4 py-2.5 bg-gradient-to-r from-violet-600 to-purple-700 text-white rounded-xl text-xs font-bold hover:brightness-110 transition-all cursor-pointer shadow-lg shadow-violet-200">
                    <FiPlus className="w-3.5 h-3.5" />
                    <span>Add Enterprise</span>
                  </button>
                </div>
              </div>

              {/* Stats bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Total Enterprises', value: enterprises.length, color: 'text-violet-600' },
                  { label: 'Active', value: enterprises.filter(e => e.isActive).length, color: 'text-emerald-600' },
                  { label: 'Inactive', value: enterprises.filter(e => !e.isActive).length, color: 'text-rose-500' },
                ].map(s => (
                  <div key={s.label} className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm">
                    <div className={`text-xl font-black ${s.color}`}>{s.value}</div>
                    <div className="text-[10px] text-slate-400 font-semibold mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>

              {/* Cards grid */}
              {fetchingEnterprises ? (
                <div className="text-center py-20 text-slate-400 text-sm">Loading enterprises...</div>
              ) : enterprises.length === 0 ? (
                <div className="text-center py-20 space-y-3">
                  <div className="text-4xl">ðŸ¢</div>
                  <p className="text-slate-500 font-semibold text-sm">No enterprises registered yet.</p>
                  <button onClick={() => setShowAddModal(true)}
                    className="inline-flex items-center space-x-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-xs font-bold cursor-pointer hover:brightness-110 transition-all">
                    <FiPlus className="w-3.5 h-3.5" /><span>Add First Enterprise</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {enterprises.map((ent) => {
                    const color = getCardColor(ent.id);
                    const initials = getInitials(ent.name);
                    return (
                      <div key={ent.id}
                        className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 flex flex-col">
                        {/* Top accent bar */}
                        <div className={`h-1.5 bg-gradient-to-r ${color}`} />

                        <div className="p-5 flex flex-col flex-1 space-y-4">
                          {/* Card header */}
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-3">
                              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white font-black text-sm shadow-md flex-shrink-0`}>
                                {initials}
                              </div>
                              <div>
                                <div className="font-extrabold text-slate-900 text-sm leading-tight">{ent.name}</div>
                                <div className="text-[10px] font-mono text-slate-400 mt-0.5">#{ent.id}</div>
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold border ${
                                ent.isActive ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
                              }`}>
                                {ent.isActive ? 'Active' : 'Inactive'}
                              </span>
                              {ent.industry && (
                                <span className="px-2 py-0.5 bg-violet-50 border border-violet-100 text-violet-600 rounded-md text-[9px] font-semibold whitespace-nowrap">
                                  {ent.industry}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Info rows */}
                          <div className="space-y-1.5 text-[11px] text-slate-500 flex-1">
                            {ent.domain && (
                              <div className="flex items-center space-x-2">
                                <FiGlobe className="w-3 h-3 text-slate-300 flex-shrink-0" />
                                <span className="truncate">{ent.domain}</span>
                              </div>
                            )}
                            {ent.phone && (
                              <div className="flex items-center space-x-2">
                                <FiPhone className="w-3 h-3 text-slate-300 flex-shrink-0" />
                                <span>{ent.phone}</span>
                              </div>
                            )}
                            {ent.gstNo && (
                              <div className="flex items-center space-x-2">
                                <FiHash className="w-3 h-3 text-slate-300 flex-shrink-0" />
                                <span className="font-mono tracking-wide">{ent.gstNo}</span>
                              </div>
                            )}
                            {ent.address && (
                              <div className="flex items-start space-x-2">
                                <FiMapPin className="w-3 h-3 text-slate-300 flex-shrink-0 mt-0.5" />
                                <span className="line-clamp-2 leading-relaxed">{ent.address}</span>
                              </div>
                            )}
                            {ent.adminEmail && (
                              <div className="flex items-center space-x-2">
                                <FiMail className="w-3 h-3 text-slate-300 flex-shrink-0" />
                                <span className="truncate">{ent.adminEmail}</span>
                              </div>
                            )}
                          </div>

                          {/* Card footer */}
                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                            <div className="flex items-center space-x-1.5 text-[11px] text-slate-400 font-semibold">
                              <FiUsers className="w-3 h-3" />
                              <span>{ent.employeeCount ?? 0} employees</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <button onClick={() => { setSelectedEnterprise(ent); setShowDetailModal(true); }}
                                className="flex items-center space-x-1 px-3 py-1.5 bg-violet-50 border border-violet-200 text-violet-700 rounded-lg text-[10px] font-bold hover:bg-violet-100 transition-all cursor-pointer">
                                <FiEye className="w-3 h-3" />
                                <span>View</span>
                              </button>
                              <button onClick={() => toggleEnterprise(ent)} title={ent.isActive ? 'Deactivate' : 'Activate'}
                                className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                                  ent.isActive
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600'
                                    : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-600'
                                }`}>
                                {ent.isActive ? <FiToggleRight className="w-3.5 h-3.5" /> : <FiToggleLeft className="w-3.5 h-3.5" />}
                              </button>
                              <button onClick={() => setConfirmDeleteEnt(ent)} title="Delete enterprise"
                                className="p-1.5 rounded-lg transition-all cursor-pointer border bg-rose-50 border-rose-200 text-rose-500 hover:bg-rose-100">
                                <FiTrash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* â•â•â•â• AI MODELS â•â•â•â• */}
          {activeSection === 'ai-models' && (
            <div className="space-y-8">
              <div>
                <h2 className="text-xl md:text-2xl font-extrabold text-slate-900">AI Model Management</h2>
                <p className="text-xs text-slate-500 mt-1">Connect AI providers and select the active model for all enterprises.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {aiModels.map((model) => {
                  const meta = getMeta(model.modelKey);
                  const isExpanded = expandedCard === model.modelKey;
                  return (
                    <div key={model.modelKey}
                      className={`bg-white rounded-2xl overflow-hidden transition-all duration-200 border ${
                        model.connected ? `${meta.border} shadow-md` : 'border-slate-200 shadow-sm'
                      }`}>
                      <div className="p-5 space-y-4">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center space-x-3">
                            <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${meta.grad} flex items-center justify-center text-white font-black text-base shadow-lg flex-shrink-0`}>
                              {meta.logo}
                            </div>
                            <div>
                              <div className="text-sm font-extrabold text-slate-900 leading-tight">{model.displayName}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5">{model.provider} Â· {model.modelId}</div>
                            </div>
                          </div>
                          {model.active && (
                            <span className="flex items-center space-x-1 px-2 py-0.5 bg-violet-100 border border-violet-200 text-violet-700 text-[9px] font-bold rounded-full flex-shrink-0">
                              <FiZap className="w-2.5 h-2.5" />
                              <span>ACTIVE</span>
                            </span>
                          )}
                        </div>

                        <div className={`flex items-center space-x-2 px-3 py-2 rounded-xl ${
                          model.connected ? `${meta.bg} border ${meta.border}` : 'bg-slate-50 border border-slate-200'
                        }`}>
                          <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${model.connected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                          <span className={`text-[11px] font-semibold ${model.connected ? 'text-emerald-700' : 'text-slate-400'}`}>
                            {model.connected
                              ? `Connected${model.connectedAt ? ` Â· ${new Date(model.connectedAt).toLocaleDateString('en-IN')}` : ''}`
                              : 'Not Connected â€” API key required'}
                          </span>
                        </div>

                        <div className="flex flex-col gap-2">
                          {model.connected ? (
                            <>
                              {model.active ? (
                                <button onClick={() => deactivateModel(model.modelKey)}
                                  className="w-full py-2.5 bg-gradient-to-r from-rose-500 to-rose-600 text-white rounded-xl text-[11px] font-bold hover:brightness-110 transition-all cursor-pointer flex items-center justify-center space-x-1.5 shadow-md shadow-rose-200">
                                  <FiToggleRight className="w-3.5 h-3.5" />
                                  <span>Deactivate Model</span>
                                </button>
                              ) : (
                                <button onClick={() => activateModel(model.modelKey)}
                                  className="w-full py-2.5 bg-gradient-to-r from-violet-600 to-purple-700 text-white rounded-xl text-[11px] font-bold hover:brightness-110 transition-all cursor-pointer flex items-center justify-center space-x-1.5 shadow-md shadow-violet-200">
                                  <FiZap className="w-3 h-3" />
                                  <span>Set Active for All Enterprises</span>
                                </button>
                              )}
                              <div className="flex gap-2">
                                <button onClick={() => isExpanded ? closeKeyInput() : openKeyInput(model)}
                                  className="flex-1 py-2 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl text-[11px] font-bold hover:bg-slate-100 transition-all cursor-pointer flex items-center justify-center space-x-1">
                                  <FiKey className="w-3 h-3" />
                                  <span>{isExpanded ? 'Cancel' : 'Update Key'}</span>
                                </button>
                                {!model.active && (
                                  <button onClick={() => disconnectModel(model.modelKey, model.displayName)} title="Disconnect"
                                    className="py-2 px-2.5 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl hover:bg-rose-100 transition-all cursor-pointer">
                                    <FiX className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </>
                          ) : (
                            <button onClick={() => isExpanded ? closeKeyInput() : openKeyInput(model)}
                              className={`w-full py-2.5 bg-gradient-to-r ${meta.grad} text-white rounded-xl text-[11px] font-bold hover:brightness-110 transition-all cursor-pointer flex items-center justify-center space-x-1.5 shadow-md`}>
                              <FiLink className="w-3 h-3" />
                              <span>{isExpanded ? 'Cancel' : 'Connect â€” Enter API Key'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className={`border-t ${meta.border} ${meta.bg} p-4 space-y-3`}>
                          <div className="flex items-center space-x-2 mb-1">
                            <FiKey className={`w-3.5 h-3.5 ${meta.text}`} />
                            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                              {model.connected ? 'Replace API Key' : 'Enter API Key'}
                            </span>
                          </div>
                          <div className="relative">
                            <input type={showKeyInput ? 'text' : 'password'} value={keyInput} onChange={(e) => setKeyInput(e.target.value)}
                              placeholder={meta.placeholder} autoFocus className="premium-input px-3 py-2.5 pr-10 text-xs font-mono" />
                            <button type="button" onClick={() => setShowKeyInput(v => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-violet-600 transition-colors cursor-pointer">
                              {showKeyInput ? <FiEyeOff className="w-3.5 h-3.5" /> : <FiEye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center space-x-1">
                            <span>ðŸ“</span><span>{KEY_DOCS[model.modelKey]}</span>
                          </div>
                          <button onClick={() => handleSaveKey(model)} disabled={savingModel || !keyInput.trim()}
                            className={`w-full py-2.5 bg-gradient-to-r ${meta.grad} text-white rounded-xl text-xs font-bold hover:brightness-110 transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center space-x-2 shadow-md`}>
                            {savingModel
                              ? <><FiRefreshCw className="w-3.5 h-3.5 animate-spin" /><span>Saving...</span></>
                              : <><FiCheck className="w-3.5 h-3.5" /><span>Save & Connect</span></>
                            }
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="bg-violet-50 border border-violet-100 rounded-xl p-4 text-[11px] text-slate-500 leading-relaxed">
                <span className="font-bold text-slate-700">How it works: </span>
                The <span className="text-violet-600 font-semibold">Active</span> model is used for all AI content generation across enterprises.
                Keys are stored securely â€” never exposed in responses.
              </div>
            </div>
          )}

          {/* â•â•â•â• USAGE & LIMITS â•â•â•â• */}
          {activeSection === 'usage-limits' && (() => {
            const totalGenerations = usageData.reduce((s, e) => s + (e.totalGenerations  || 0), 0);
            const totalBlogs       = usageData.reduce((s, e) => s + (e.totalBlogArticles || 0), 0);
            const totalEmails      = usageData.reduce((s, e) => s + (e.emailsSent        || 0), 0);
            const totalLinkedIn    = usageData.reduce((s, e) => s + (e.linkedInPublished || 0), 0);
            const totalCost        = usageData.reduce((s, e) => s + (e.estimatedCostUsd  || 0), 0);
            return (
              <div className="space-y-5">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl md:text-2xl font-extrabold text-slate-900">Usage & Limits</h2>
                    <p className="text-xs text-slate-500 mt-1">Click on any enterprise card to view detailed usage breakdown.</p>
                  </div>
                  <button onClick={fetchUsageData} title="Refresh"
                    className="p-2.5 rounded-xl hover:bg-slate-100 transition-all text-slate-400 hover:text-violet-600 cursor-pointer border border-slate-200">
                    <FiRefreshCw className={`w-3.5 h-3.5 ${fetchingUsage ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Platform-wide KPI strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {[
                    { label: 'Total AI Runs',  value: totalGenerations,            sub: 'all enterprises', color: 'text-violet-700', bg: 'bg-violet-50',  border: 'border-violet-200', bar: 'bg-violet-500' },
                    { label: 'Blog Articles',  value: totalBlogs,                  sub: `${totalGenerations} runs Ã— 3`, color: 'text-indigo-700', bg: 'bg-indigo-50',  border: 'border-indigo-200', bar: 'bg-indigo-500' },
                    { label: 'LinkedIn Posts', value: totalLinkedIn,               sub: 'published',       color: 'text-blue-700',   bg: 'bg-blue-50',    border: 'border-blue-200',   bar: 'bg-blue-500'   },
                    { label: 'Emails Sent',    value: totalEmails,                 sub: 'via SMTP',        color: 'text-emerald-700',bg: 'bg-emerald-50', border: 'border-emerald-200',bar: 'bg-emerald-500'},
                    { label: 'Total Est. Cost',value: `$${totalCost.toFixed(2)}`,  sub: '$0.01 / run',     color: 'text-amber-700',  bg: 'bg-amber-50',   border: 'border-amber-200',  bar: 'bg-amber-500'  },
                  ].map(({ label, value, sub, color, bg, border, bar }) => (
                    <div key={label} className={`${bg} border ${border} rounded-xl px-4 py-3 flex items-center space-x-3`}>
                      <div className={`w-1.5 h-10 rounded-full ${bar} flex-shrink-0`} />
                      <div>
                        <div className={`text-xl font-black ${color} leading-none`}>{value}</div>
                        <div className="text-[10px] font-bold text-slate-600 mt-1">{label}</div>
                        <div className="text-[9px] text-slate-400 mt-0.5">{sub}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Enterprise cards */}
                {fetchingUsage ? (
                  <div className="text-center py-16 text-slate-400 text-sm">Loading...</div>
                ) : usageData.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-sm">No enterprises found.</div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {usageData.map((ent) => {
                      const color  = getCardColor(ent.tenantId);
                      const empPct = ent.maxEmployees > 0 ? Math.min(100, Math.round((ent.employeeCount / ent.maxEmployees) * 100)) : 0;
                      return (
                        <button key={ent.tenantId} type="button"
                          onClick={() => setUsageDetailEnt(ent)}
                          className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 text-left w-full cursor-pointer">
                          {/* Accent bar */}
                          <div className={`h-1.5 bg-gradient-to-r ${color}`} />

                          <div className="p-5 space-y-4">
                            {/* Header */}
                            <div className="flex items-start justify-between">
                              <div className="flex items-center space-x-3">
                                <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white font-black text-sm shadow-md flex-shrink-0`}>
                                  {getInitials(ent.name)}
                                </div>
                                <div>
                                  <div className="font-extrabold text-slate-900 text-sm leading-tight">{ent.name}</div>
                                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">#{ent.tenantId}</div>
                                </div>
                              </div>
                              <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold border flex-shrink-0 ${
                                ent.isActive ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
                              }`}>{ent.isActive ? 'Active' : 'Inactive'}</span>
                            </div>

                            {/* Employees progress */}
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide flex items-center space-x-1">
                                  <FiUsers className="w-3 h-3" /><span>Employees</span>
                                </span>
                                <span className="text-xs font-black text-slate-800">
                                  {ent.employeeCount}<span className="text-slate-400 font-semibold">/{ent.maxEmployees}</span>
                                </span>
                              </div>
                              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full transition-all ${empPct >= 90 ? 'bg-rose-500' : empPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                  style={{ width: `${empPct}%` }} />
                              </div>
                              <div className="text-[9px] text-slate-400 mt-1">{empPct}% capacity used Â· limit: {ent.maxEmployees}</div>
                            </div>

                            {/* Stats grid 2Ã—2 */}
                            <div className="grid grid-cols-2 gap-2">
                              <div className="bg-indigo-50 rounded-xl px-3 py-2.5 border border-indigo-100">
                                <div className="text-base font-black text-indigo-700">{ent.totalGenerations}</div>
                                <div className="text-[9px] text-indigo-500 font-semibold mt-0.5">AI Runs Â· {ent.totalBlogArticles || 0} blogs</div>
                              </div>
                              <div className="bg-blue-50 rounded-xl px-3 py-2.5 border border-blue-100">
                                <div className="text-base font-black text-blue-700">{ent.linkedInPublished}</div>
                                <div className="text-[9px] text-blue-500 font-semibold mt-0.5">LinkedIn Published</div>
                              </div>
                              <div className="bg-emerald-50 rounded-xl px-3 py-2.5 border border-emerald-100">
                                <div className="text-base font-black text-emerald-700">{ent.emailsSent}</div>
                                <div className="text-[9px] text-emerald-500 font-semibold mt-0.5">Emails Sent</div>
                              </div>
                              <div className="bg-amber-50 rounded-xl px-3 py-2.5 border border-amber-100">
                                <div className="text-base font-black text-amber-700">${ent.estimatedCostUsd.toFixed(2)}</div>
                                <div className="text-[9px] text-amber-500 font-semibold mt-0.5">Est. Cost Â· $0.01/run</div>
                              </div>
                            </div>

                            {/* Footer hint */}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                              <span className="text-[9px] text-slate-400">Daily limit: <span className="font-bold text-violet-600">{ent.dailyGenerationLimit}</span> runs/user</span>
                              <span className="text-[9px] font-bold text-violet-500 flex items-center space-x-1">
                                <FiEye className="w-3 h-3" /><span>Click to view details</span>
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Cost formula note */}
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 text-[11px] text-slate-500 leading-relaxed">
                  <span className="font-bold text-slate-700">Cost formula: </span>
                  <span className="text-amber-700 font-semibold">Enterprise Cost = (sum of all employees' AI runs) Ã— $0.01</span>
                  {' '}â€” 1 run = 3 blogs + 1 email. Average: Gemini ~$0.001 Â· Claude ~$0.015 Â· GPT-4o ~$0.05.
                </div>
              </div>
            );
          })()}

          {/* â•â•â•â• SETTINGS â•â•â•â• */}
          {activeSection === 'settings' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl md:text-2xl font-extrabold text-slate-900">Platform Settings</h2>
                  <p className="text-xs text-slate-500 mt-1">Set resource limits per enterprise. Changes apply instantly.</p>
                </div>
                <button onClick={fetchUsageData} title="Refresh"
                  className="p-2.5 rounded-xl hover:bg-slate-100 transition-all text-slate-400 hover:text-violet-600 cursor-pointer border border-slate-200">
                  <FiRefreshCw className={`w-3.5 h-3.5 ${fetchingUsage ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {fetchingUsage ? (
                <div className="text-center py-16 text-slate-400 text-sm">Loading...</div>
              ) : usageData.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-sm">No enterprises registered.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {usageData.map((ent) => {
                    const color    = getCardColor(ent.tenantId);
                    const isEditing = editingLimits === ent.tenantId;
                    const empPct   = ent.maxEmployees > 0 ? Math.min(100, Math.round((ent.employeeCount / ent.maxEmployees) * 100)) : 0;
                    return (
                      <div key={ent.tenantId}
                        className={`bg-white border rounded-2xl overflow-hidden shadow-sm transition-all duration-200 ${isEditing ? 'border-violet-300 shadow-violet-100 shadow-md' : 'border-slate-200 hover:shadow-md'}`}>
                        {/* Accent */}
                        <div className={`h-1.5 bg-gradient-to-r ${color}`} />

                        {/* Card header â€” always visible */}
                        <div className="p-4 flex items-center justify-between border-b border-slate-100">
                          <div className="flex items-center space-x-3">
                            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white font-black text-sm shadow-md flex-shrink-0`}>
                              {getInitials(ent.name)}
                            </div>
                            <div>
                              <div className="font-extrabold text-slate-900 text-sm leading-tight">{ent.name}</div>
                              <div className="flex items-center space-x-1.5 mt-0.5">
                                <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded border ${
                                  ent.isActive ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
                                }`}>{ent.isActive ? 'Active' : 'Inactive'}</span>
                                <span className="text-[9px] font-mono text-slate-400">#{ent.tenantId}</span>
                              </div>
                            </div>
                          </div>
                          {/* Edit Limits button â€” top right of card */}
                          <button onClick={() => isEditing ? setEditingLimits(null) : openLimitEdit(ent)}
                            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all cursor-pointer border flex-shrink-0 ${
                              isEditing
                                ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                                : 'bg-violet-600 border-violet-600 text-white hover:bg-violet-700 shadow-sm shadow-violet-200'
                            }`}>
                            <FiSliders className="w-3 h-3" />
                            <span>{isEditing ? 'Cancel' : 'Edit Limits'}</span>
                          </button>
                        </div>

                        {/* Current limits display */}
                        {!isEditing && (
                          <div className="p-4 space-y-3">
                            {/* Max Employees */}
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide flex items-center space-x-1">
                                  <FiUsers className="w-3 h-3" /><span>Max Employees</span>
                                </span>
                                <span className="text-xs font-black text-slate-800">
                                  {ent.employeeCount}<span className="text-slate-400 font-semibold text-[10px]">/{ent.maxEmployees}</span>
                                </span>
                              </div>
                              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full ${empPct >= 90 ? 'bg-rose-500' : empPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                  style={{ width: `${empPct}%` }} />
                              </div>
                              <div className="flex justify-between mt-1">
                                <span className="text-[9px] text-slate-400">{ent.employeeCount} active Â· {empPct}% used</span>
                                <span className="text-[9px] font-bold text-slate-600">Limit: {ent.maxEmployees}</span>
                              </div>
                            </div>
                            {/* Daily AI Gen Limit */}
                            <div className="bg-violet-50 border border-violet-100 rounded-xl px-3 py-2.5 flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <FiSliders className="w-3.5 h-3.5 text-violet-500" />
                                <span className="text-[10px] font-bold text-violet-700 uppercase tracking-wide">Daily AI Gen Limit</span>
                              </div>
                              <div className="text-right">
                                <div className="text-base font-black text-violet-700 leading-none">{ent.dailyGenerationLimit}</div>
                                <div className="text-[9px] text-violet-400 mt-0.5">runs / user / day</div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Edit form â€” shown when isEditing */}
                        {isEditing && (
                          <div className="p-4 space-y-3 bg-violet-50/50">
                            <div className="grid grid-cols-2 gap-3">
                              <div className="flex flex-col">
                                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">Max Employees</label>
                                <input type="number" min="1" max="9999" value={limitEmployees}
                                  onChange={(e) => setLimitEmployees(e.target.value)}
                                  className="premium-input px-3 py-2 text-sm font-bold" />
                                <p className="text-[9px] text-slate-400 mt-1">Now: {ent.employeeCount} active</p>
                              </div>
                              <div className="flex flex-col">
                                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">Daily AI Limit</label>
                                <input type="number" min="1" max="99999" value={limitDailyGen}
                                  onChange={(e) => setLimitDailyGen(e.target.value)}
                                  className="premium-input px-3 py-2 text-sm font-bold" />
                                <p className="text-[9px] text-slate-400 mt-1">Per user per day</p>
                              </div>
                            </div>
                            <button onClick={() => saveEnterpriseLimits(ent.tenantId)} disabled={savingLimits}
                              className="w-full py-2.5 bg-gradient-to-r from-violet-600 to-purple-700 text-white rounded-xl text-xs font-bold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2 shadow-md shadow-violet-200">
                              {savingLimits
                                ? <><FiRefreshCw className="w-3.5 h-3.5 animate-spin" /><span>Saving...</span></>
                                : <><FiSave className="w-3.5 h-3.5" /><span>Save Limits</span></>
                              }
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-[11px] text-slate-500">
                <span className="font-bold text-slate-700">Data isolation: </span>
                All limits enforced per <span className="text-violet-600 font-semibold">tenantId</span>. No data crosses between workspaces. Limits checked on every API request server-side.
              </div>
            </div>
          )}
        </main>
      </div>

      {/* â”€â”€ Users Modal â”€â”€ */}
      {usersModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{usersModal.tenantName}</h3>
                <p className="text-[10px] text-slate-400">{usersModal.users.length} member{usersModal.users.length !== 1 ? 's' : ''}</p>
              </div>
              <button onClick={() => setUsersModal(null)} className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer rounded-lg hover:bg-slate-100">
                <FiX className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6">
              {fetchingUsers ? (
                <div className="py-8 text-center text-slate-400 text-xs">Loading users...</div>
              ) : usersModal.users.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">No users in this enterprise yet.</div>
              ) : (
                <div className="overflow-y-auto max-h-72">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[9px]">
                        <th className="pb-2 pr-4">Username</th>
                        <th className="pb-2 pr-4">Email</th>
                        <th className="pb-2 text-right">Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {usersModal.users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-4 font-semibold text-slate-800">{u.username}</td>
                          <td className="py-2.5 pr-4 text-slate-400 truncate max-w-[140px]">{u.email}</td>
                          <td className="py-2.5 text-right">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                              u.role === 'ROLE_ENTERPRISE_ADMIN'
                                ? 'bg-violet-100 border-violet-200 text-violet-700'
                                : 'bg-blue-100 border-blue-200 text-blue-700'
                            }`}>
                              {u.role === 'ROLE_ENTERPRISE_ADMIN' ? 'Admin' : 'Employee'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* â”€â”€ Add Enterprise Modal â”€â”€ */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl flex flex-col max-h-[88vh]">
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 flex-shrink-0">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Register New Enterprise</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Fill company details to create a new workspace</p>
              </div>
              <button onClick={() => { setShowAddModal(false); resetForm(); }}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer rounded-lg hover:bg-slate-100">
                <FiX className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateEnterprise} className="overflow-y-auto flex-1">
              <div className="p-5 space-y-4">

                {/* Company Information */}
                <div>
                  <p className="text-[10px] font-bold text-violet-600 uppercase tracking-widest mb-2.5 flex items-center space-x-2 pb-1.5 border-b border-violet-50">
                    <FiBriefcase className="w-3.5 h-3.5" />
                    <span>Company Information</span>
                  </p>
                  <div className="space-y-3 text-xs">
                    <div className="flex flex-col">
                      <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Company Name *</label>
                      <input type="text" required value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setTenantId(e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''));
                        }}
                        placeholder="e.g. Google LLC" className="premium-input px-3 py-1.5" />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Industry</label>
                        <select value={industry} onChange={(e) => setIndustry(e.target.value)}
                          className="premium-input px-3 py-1.5">
                          <option value="">Select Industry</option>
                          {INDUSTRIES.map(i => <option key={i}>{i}</option>)}
                        </select>
                      </div>
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Website / Domain</label>
                        <input type="text" value={domain} onChange={(e) => setDomain(e.target.value)}
                          placeholder="e.g. google.com" className="premium-input px-3 py-1.5" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Phone Number</label>
                        <div className="flex rounded-[10px] border-[1.5px] border-[#E4E0FF] bg-[#FAFAFF] transition-all focus-within:border-violet-600 focus-within:shadow-[0_0_0_3px_rgba(124,58,237,0.12)] focus-within:bg-white">
                          {/* Custom country picker */}
                          <div className="relative flex-shrink-0" ref={countryDDRef}>
                            <button
                              type="button"
                              onClick={() => { setShowCountryDD(v => !v); setCountrySearch(''); }}
                              className="flex items-center space-x-1.5 pl-2.5 pr-1.5 h-full border-r border-[#E4E0FF] text-[13px] text-slate-700 cursor-pointer hover:bg-violet-50/50 transition-colors rounded-l-[8px]"
                            >
                              <img src={flagUrl(selectedCountry.iso)} width="20" height="13" alt={selectedCountry.name} className="rounded-sm object-cover flex-shrink-0" />
                              <span className="font-medium text-[11px]">{selectedCountry.code}</span>
                              <FiChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${showCountryDD ? 'rotate-180' : ''}`} />
                            </button>

                            {showCountryDD && (
                              <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-xl w-56 overflow-hidden">
                                {/* Search */}
                                <div className="flex items-center space-x-2 px-3 py-2 border-b border-slate-100">
                                  <FiSearch className="w-3 h-3 text-slate-400 flex-shrink-0" />
                                  <input
                                    type="text"
                                    value={countrySearch}
                                    onChange={(e) => setCountrySearch(e.target.value)}
                                    placeholder="Search country..."
                                    autoFocus
                                    className="text-[11px] text-slate-700 outline-none flex-1 placeholder-slate-400 bg-transparent"
                                  />
                                </div>
                                {/* List */}
                                <div className="overflow-y-auto max-h-48">
                                  {COUNTRY_CODES.filter(c =>
                                    c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
                                    c.code.includes(countrySearch)
                                  ).map((c, i) => (
                                    <button
                                      key={`${c.code}-${i}`}
                                      type="button"
                                      onClick={() => { setSelectedCountry(c); setShowCountryDD(false); setCountrySearch(''); setPhone(''); }}
                                      className={`w-full flex items-center space-x-2.5 px-3 py-2 text-left hover:bg-violet-50 transition-colors cursor-pointer ${
                                        selectedCountry.iso === c.iso ? 'bg-violet-50' : ''
                                      }`}
                                    >
                                      <img src={flagUrl(c.iso)} width="20" height="13" alt={c.name} className="rounded-sm object-cover flex-shrink-0" />
                                      <span className="text-[11px] font-semibold text-slate-700 flex-1 truncate">{c.name}</span>
                                      <span className="text-[10px] text-slate-400 font-mono flex-shrink-0">{c.code}</span>
                                    </button>
                                  ))}
                                  {COUNTRY_CODES.filter(c =>
                                    c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
                                    c.code.includes(countrySearch)
                                  ).length === 0 && (
                                    <div className="px-3 py-4 text-center text-[11px] text-slate-400">No results</div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Phone input */}
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/[^0-9]/g, '');
                              if (digits.length <= selectedCountry.maxLen) setPhone(digits);
                            }}
                            placeholder={`e.g. ${'â€¢'.repeat(Math.floor(selectedCountry.maxLen / 2))} ${'â€¢'.repeat(selectedCountry.maxLen - Math.floor(selectedCountry.maxLen / 2))}`}
                            maxLength={selectedCountry.maxLen}
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-[13px] bg-transparent outline-none text-slate-800 placeholder-[#A0AEC0] rounded-r-[8px]"
                          />
                          <span className={`self-center pr-2.5 text-[10px] font-mono tabular-nums flex-shrink-0 ${phone.length === selectedCountry.maxLen ? 'text-emerald-500' : 'text-slate-300'}`}>
                            {phone.length}/{selectedCountry.maxLen}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">GST Number</label>
                        <input type="text" value={gstNo} onChange={(e) => setGstNo(e.target.value)}
                          placeholder="27AAACG1234C1ZX" className="premium-input px-3 py-1.5 font-mono" />
                      </div>
                    </div>

                    <div className="flex flex-col">
                      <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Company Address</label>
                      <textarea value={address} onChange={(e) => setAddress(e.target.value)}
                        placeholder="Full registered office address..."
                        rows={1} className="premium-input px-3 py-1.5 resize-none" />
                    </div>
                  </div>
                </div>

                {/* Admin Account */}
                <div>
                  <p className="text-[10px] font-bold text-violet-600 uppercase tracking-widest mb-2.5 flex items-center space-x-2 pb-1.5 border-b border-violet-50">
                    <FiUser className="w-3.5 h-3.5" />
                    <span>Admin Account</span>
                  </p>
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Admin Username *</label>
                        <input type="text" required value={adminUsername} onChange={(e) => setAdminUsername(e.target.value)}
                          placeholder="e.g. google_admin" className="premium-input px-3 py-1.5" />
                      </div>
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Admin Email *</label>
                        <input type="email" required value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)}
                          placeholder="admin@company.com" className="premium-input px-3 py-1.5" />
                      </div>
                    </div>
                    <div className="flex flex-col">
                      <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Password *</label>
                      <div className="relative">
                        <input type={showAdminPass ? 'text' : 'password'} required value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢" className="premium-input px-3 py-1.5 pr-9" />
                        <button type="button" onClick={() => setShowAdminPass(v => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-violet-600 transition-colors cursor-pointer">
                          {showAdminPass ? <FiEyeOff className="w-3.5 h-3.5" /> : <FiEye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Resource Limits */}
                <div>
                  <p className="text-[10px] font-bold text-violet-600 uppercase tracking-widest mb-2.5 flex items-center space-x-2 pb-1.5 border-b border-violet-50">
                    <FiSliders className="w-3.5 h-3.5" />
                    <span>Resource Limits</span>
                  </p>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="flex flex-col">
                      <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Max Employees</label>
                      <input type="number" min="1" max="9999" value={initMaxEmployees}
                        onChange={(e) => setInitMaxEmployees(e.target.value)}
                        className="premium-input px-3 py-1.5 font-bold" />
                      <p className="text-[10px] text-slate-400 mt-0.5">Total team members allowed</p>
                    </div>
                    <div className="flex flex-col">
                      <label className="text-[10px] font-bold text-slate-400 uppercase mb-1">Daily AI Gen Limit</label>
                      <input type="number" min="1" max="99999" value={initDailyGenLimit}
                        onChange={(e) => setInitDailyGenLimit(e.target.value)}
                        className="premium-input px-3 py-1.5 font-bold" />
                      <p className="text-[10px] text-slate-400 mt-0.5">Per employee per day</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 flex-shrink-0">
                <button type="submit" disabled={creatingEnterprise}
                  className="w-full py-2.5 bg-gradient-to-r from-violet-600 to-purple-700 text-white rounded-xl font-bold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2 text-xs shadow-lg shadow-violet-200">
                  <FiPlus className="w-3.5 h-3.5" />
                  <span>{creatingEnterprise ? 'Registering Enterprise...' : 'Register Enterprise'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* â”€â”€ Enterprise Detail Modal â”€â”€ */}
      {showDetailModal && selectedEnterprise && (() => {
        const ent = selectedEnterprise;
        const color = getCardColor(ent.id);
        const initials = getInitials(ent.name);
        return (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
              {/* Detail header */}
              <div className={`h-2 bg-gradient-to-r ${color} rounded-t-2xl flex-shrink-0`} />
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0">
                <div className="flex items-center space-x-3">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white font-black text-sm shadow-md`}>
                    {initials}
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">{ent.name}</h3>
                    <div className="flex items-center space-x-2 mt-0.5">
                      <span className="text-[10px] font-mono text-slate-400">#{ent.id}</span>
                      {ent.industry && (
                        <span className="px-1.5 py-0.5 bg-violet-50 border border-violet-100 text-violet-600 rounded text-[9px] font-semibold">{ent.industry}</span>
                      )}
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                        ent.isActive ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}>
                        {ent.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                </div>
                <button onClick={() => setShowDetailModal(false)}
                  className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer rounded-lg hover:bg-slate-100">
                  <FiX className="w-4 h-4" />
                </button>
              </div>

              {/* Detail body */}
              <div className="overflow-y-auto flex-1 p-6 space-y-5">
                {/* Company info section */}
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3">Company Details</p>
                  <div className="space-y-2.5">
                    {[
                      { icon: FiGlobe,    label: 'Website / Domain', value: ent.domain },
                      { icon: FiPhone,    label: 'Phone Number',     value: ent.phone },
                      { icon: FiHash,     label: 'GST Number',       value: ent.gstNo, mono: true },
                      { icon: FiMapPin,   label: 'Address',          value: ent.address },
                    ].map(({ icon: Icon, label, value, mono }) => value ? (
                      <div key={label} className="flex items-start space-x-3 py-2 border-b border-slate-50">
                        <div className="w-6 h-6 rounded-lg bg-slate-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Icon className="w-3 h-3 text-slate-400" />
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-400 font-bold uppercase">{label}</div>
                          <div className={`text-xs text-slate-700 font-semibold mt-0.5 ${mono ? 'font-mono tracking-wide' : ''}`}>{value}</div>
                        </div>
                      </div>
                    ) : null)}
                    <div className="flex items-start space-x-3 py-2 border-b border-slate-50">
                      <div className="w-6 h-6 rounded-lg bg-slate-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <FiUsers className="w-3 h-3 text-slate-400" />
                      </div>
                      <div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase">Total Employees</div>
                        <div className="text-xs text-slate-700 font-semibold mt-0.5">{ent.employeeCount ?? 0} members</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Admin info section */}
                {(ent.adminUsername || ent.adminEmail) && (
                  <div>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3">Admin Account</p>
                    <div className="space-y-2.5">
                      {ent.adminUsername && (
                        <div className="flex items-start space-x-3 py-2 border-b border-slate-50">
                          <div className="w-6 h-6 rounded-lg bg-violet-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <FiUser className="w-3 h-3 text-violet-400" />
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400 font-bold uppercase">Admin Username</div>
                            <div className="text-xs text-slate-700 font-semibold mt-0.5">{ent.adminUsername}</div>
                          </div>
                        </div>
                      )}
                      {ent.adminEmail && (
                        <div className="flex items-start space-x-3 py-2 border-b border-slate-50">
                          <div className="w-6 h-6 rounded-lg bg-violet-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <FiMail className="w-3 h-3 text-violet-400" />
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400 font-bold uppercase">Admin Email</div>
                            <div className="text-xs text-slate-700 font-semibold mt-0.5">{ent.adminEmail}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Registration date */}
                {ent.createdAt && (
                  <div>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3">Timeline</p>
                    <div className="flex items-start space-x-3 py-2">
                      <div className="w-6 h-6 rounded-lg bg-slate-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <FiCalendar className="w-3 h-3 text-slate-400" />
                      </div>
                      <div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase">Registered On</div>
                        <div className="text-xs text-slate-700 font-semibold mt-0.5">
                          {new Date(ent.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Detail footer actions */}
              <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between flex-shrink-0">
                <button onClick={() => { viewEnterpriseUsers(ent); setShowDetailModal(false); }}
                  className="flex items-center space-x-1.5 px-4 py-2 bg-violet-50 border border-violet-200 text-violet-700 rounded-xl text-xs font-bold hover:bg-violet-100 transition-all cursor-pointer">
                  <FiUsers className="w-3.5 h-3.5" />
                  <span>View Members</span>
                </button>
                <div className="flex items-center space-x-2">
                  <button onClick={() => { toggleEnterprise(ent); setShowDetailModal(false); }}
                    className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      ent.isActive
                        ? 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100'
                        : 'bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100'
                    }`}>
                    {ent.isActive ? <FiToggleRight className="w-3.5 h-3.5" /> : <FiToggleLeft className="w-3.5 h-3.5" />}
                    <span>{ent.isActive ? 'Deactivate' : 'Activate'}</span>
                  </button>
                  <button onClick={() => { setShowDetailModal(false); setConfirmDeleteEnt(ent); }}
                    className="flex items-center space-x-1.5 px-4 py-2 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-xs font-bold hover:bg-rose-100 transition-all cursor-pointer">
                    <FiTrash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
      {/* â”€â”€ Usage Detail Modal â”€â”€ */}
      {usageDetailEnt && (() => {
        const ent   = usageDetailEnt;
        const color = getCardColor(ent.tenantId);
        const empPct = ent.maxEmployees > 0 ? Math.min(100, Math.round((ent.employeeCount / ent.maxEmployees) * 100)) : 0;
        const statRows = [
          { label: 'AI Generation Runs',   value: ent.totalGenerations,         sub: 'Total times "Generate" was clicked',   color: 'text-violet-700', bg: 'bg-violet-50',  border: 'border-violet-100' },
          { label: 'Blog Articles Created', value: ent.totalBlogArticles || 0,   sub: `${ent.totalGenerations} runs Ã— 3 blogs per run`, color: 'text-indigo-700', bg: 'bg-indigo-50',  border: 'border-indigo-100' },
          { label: 'LinkedIn Published',    value: ent.linkedInPublished,        sub: 'Blogs auto-posted to LinkedIn',        color: 'text-blue-700',   bg: 'bg-blue-50',    border: 'border-blue-100'   },
          { label: 'Emails Sent',           value: ent.emailsSent,               sub: 'Marketing emails dispatched via SMTP', color: 'text-emerald-700',bg: 'bg-emerald-50', border: 'border-emerald-100'},
        ];
        return (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
              {/* Color accent */}
              <div className={`h-1.5 bg-gradient-to-r ${color} rounded-t-2xl flex-shrink-0`} />

              {/* Modal header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 flex-shrink-0">
                <div className="flex items-center space-x-3">
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center text-white font-black text-sm shadow-md flex-shrink-0`}>
                    {getInitials(ent.name)}
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">{ent.name}</h3>
                    <div className="flex items-center space-x-2 mt-0.5">
                      <span className="text-[9px] font-mono text-slate-400">#{ent.tenantId}</span>
                      <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded border ${
                        ent.isActive ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}>{ent.isActive ? 'Active' : 'Inactive'}</span>
                    </div>
                  </div>
                </div>
                <button onClick={() => setUsageDetailEnt(null)} className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer rounded-lg hover:bg-slate-100">
                  <FiX className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 p-6 space-y-5">
                {/* Employee capacity */}
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center space-x-1.5">
                    <FiUsers className="w-3 h-3" /><span>Employee Capacity</span>
                  </p>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                    <div className="flex items-end justify-between mb-2">
                      <div>
                        <span className="text-2xl font-black text-slate-900">{ent.employeeCount}</span>
                        <span className="text-slate-400 font-semibold text-sm ml-1">/ {ent.maxEmployees} max</span>
                      </div>
                      <span className={`text-xs font-bold px-2 py-1 rounded-lg ${empPct >= 90 ? 'bg-rose-100 text-rose-700' : empPct >= 70 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {empPct}% used
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${empPct >= 90 ? 'bg-rose-500' : empPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                        style={{ width: `${empPct}%` }} />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-2">Daily AI generation limit: <span className="font-bold text-violet-700">{ent.dailyGenerationLimit} runs/user/day</span></p>
                  </div>
                </div>

                {/* Usage breakdown */}
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center space-x-1.5">
                    <FiActivity className="w-3 h-3" /><span>Content Usage Breakdown</span>
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {statRows.map(({ label, value, sub, color: tc, bg, border }) => (
                      <div key={label} className={`${bg} border ${border} rounded-xl p-3.5`}>
                        <div className={`text-2xl font-black ${tc} leading-none`}>{value}</div>
                        <div className={`text-[10px] font-bold ${tc} mt-1.5`}>{label}</div>
                        <div className="text-[9px] text-slate-400 mt-0.5 leading-relaxed">{sub}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Cost breakdown */}
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center space-x-1.5">
                    <FiDollarSign className="w-3 h-3" /><span>Cost Breakdown</span>
                  </p>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">Total AI runs</span>
                      <span className="text-xs font-black text-slate-800">{ent.totalGenerations} runs</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">Cost per run (est.)</span>
                      <span className="text-xs font-black text-slate-800">Ã— $0.01</span>
                    </div>
                    <div className="border-t border-amber-200 pt-2 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-slate-900">Estimated Total Cost</span>
                      <span className="text-xl font-black text-amber-700">${ent.estimatedCostUsd.toFixed(2)}</span>
                    </div>
                    <p className="text-[9px] text-amber-600 leading-relaxed">
                      1 run generates 3 blog articles + 1 marketing email. Actual cost varies by model: Gemini ~$0.001 Â· Claude ~$0.015 Â· GPT-4o ~$0.05.
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 flex-shrink-0">
                <button onClick={() => setUsageDetailEnt(null)}
                  className="w-full py-2.5 bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition-all cursor-pointer">
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* â”€â”€ Delete Confirmation Modal â”€â”€ */}
      {confirmDeleteEnt && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="h-1.5 bg-gradient-to-r from-rose-500 to-red-600" />
            <div className="p-6 space-y-4">
              <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center mx-auto">
                <FiTrash2 className="w-5 h-5 text-rose-500" />
              </div>
              <div className="text-center space-y-1.5">
                <h3 className="text-sm font-extrabold text-slate-900">Delete Enterprise?</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  You are about to permanently delete <span className="font-bold text-slate-800">{confirmDeleteEnt.name}</span>.
                  This will remove all associated users and data. This action cannot be undone.
                </p>
              </div>
              <div className="bg-rose-50 border border-rose-100 rounded-xl px-4 py-2.5 text-center">
                <span className="text-[10px] font-mono font-bold text-rose-600">#{confirmDeleteEnt.id}</span>
                <span className="text-[10px] text-rose-400 ml-2">Â· {confirmDeleteEnt.employeeCount ?? 0} users will be deleted</span>
              </div>
              <div className="flex gap-3 pt-1">
                <button onClick={() => setConfirmDeleteEnt(null)}
                  className="flex-1 py-2.5 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-100 transition-all cursor-pointer">
                  Cancel
                </button>
                <button onClick={() => deleteEnterprise(confirmDeleteEnt)}
                  className="flex-1 py-2.5 bg-gradient-to-r from-rose-500 to-red-600 text-white rounded-xl text-xs font-bold hover:brightness-110 transition-all cursor-pointer shadow-md shadow-rose-200">
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminDashboard;
