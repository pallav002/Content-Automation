import { useState, useEffect, useMemo } from 'react';
import {
  fetchHealthStatus, triggerContentGeneration, getLinkedInLoginUrl, disconnectLinkedIn,
  linkLinkedInUser, publishLinkedInPost, sendApprovedEmail, regeneratePost,
  regenerateEmailContent, fetchMyGenerations, fetchOverviewStats,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import FileUpload from '../components/FileUpload';
import BlogCard from '../components/BlogCard';
import StatusCard from '../components/StatusCard';
import {
  FiSend, FiMail, FiCheck, FiCopy, FiInfo, FiLayers, FiFileText,
  FiLinkedin, FiLogOut, FiUser, FiZap, FiChevronRight, FiRefreshCw,
  FiActivity, FiCalendar, FiHash, FiClock, FiSliders,
} from 'react-icons/fi';

const NAV_ITEMS = [
  { key: 'generate', label: 'Generate Content', icon: FiZap },
  { key: 'overview', label: 'Overview', icon: FiActivity },
  { key: 'linkedin', label: 'LinkedIn Posts', icon: FiLinkedin },
  { key: 'email', label: 'Outreach Email', icon: FiMail },
];

const EMPTY_BLOG_STATE = { posting: false, posted: false, regenerating: false };

// ── Module-level helpers ──────────────────────────────────────────────────────

const getDateKey = (dateStr) => {
  if (!dateStr) return 'Unknown Date';
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86400000);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};

const formatTime = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

const formatShortDate = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

// ── LinkedIn history card (outside main component to avoid recreation) ────────

const LinkedInHistoryCard = ({ post }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(`${post.title}\n\n${post.content}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:shadow-md hover:border-blue-200 transition-all flex flex-col">
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-[9px] font-bold text-blue-700 bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-full flex items-center space-x-1">
            <FiLinkedin className="w-2.5 h-2.5" /><span>{post.postLabel}</span>
          </span>
          <span className="text-[9px] text-slate-400 font-medium truncate max-w-[120px]">{post.topic}</span>
        </div>
        <span className="text-[9px] text-slate-400">{formatShortDate(post.createdAt)}</span>
      </div>

      <div className="p-4 flex-1 space-y-2">
        <p className="text-xs font-bold text-slate-800 leading-snug">{post.title}</p>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          {post.content?.substring(0, 220)}{post.content?.length > 220 ? '…' : ''}
        </p>
      </div>

      <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-end">
        <button onClick={copy}
          className={`flex items-center space-x-1 px-2.5 py-1 text-[9px] font-bold border rounded-lg cursor-pointer transition-all ${
            copied ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-slate-200 text-slate-400 hover:text-violet-700 hover:border-violet-300'
          }`}>
          {copied ? <><FiCheck className="w-2.5 h-2.5" /><span>Copied</span></> : <><FiCopy className="w-2.5 h-2.5" /><span>Copy</span></>}
        </button>
      </div>
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────────────────

const EmployeeDashboard = () => {
  const { user, logout } = useAuth();
  const [activeNav, setActiveNav] = useState('generate');

  // Generate section
  const [topic, setTopic] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [contextText, setContextText] = useState('');
  const [apiHealth, setApiHealth] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [activeTab, setActiveTab] = useState('blogs');
  const [results, setResults] = useState(null);
  const [alert, setAlert] = useState(null);

  // Approval workflow
  const [generationId, setGenerationId] = useState(null);
  const [localBlogs, setLocalBlogs] = useState(null);
  const [localEmail, setLocalEmail] = useState(null);
  const [blogStates, setBlogStates] = useState([EMPTY_BLOG_STATE, EMPTY_BLOG_STATE, EMPTY_BLOG_STATE]);
  const [emailState, setEmailState] = useState({ sending: false, sent: false, regenerating: false });
  const [isCopiedEmail, setIsCopiedEmail] = useState(false);

  // History + Overview
  const [historyData, setHistoryData]     = useState(null);
  const [overviewData, setOverviewData]   = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedGenId, setExpandedGenId] = useState(null);
  const [expandedLinkedIn, setExpandedLinkedIn] = useState(null);
  const [expandedEmail, setExpandedEmail] = useState(null);
  const [overviewFilter, setOverviewFilter] = useState('all');
  const [customFrom, setCustomFrom]         = useState('');
  const [customTo, setCustomTo]             = useState('');

  useEffect(() => {
    fetchHealthStatus().then(setApiHealth).catch(() => {
      setAlert({ type: 'error', message: 'Unable to connect to backend. Start Spring Boot on port 8000.' });
    });
  }, []);

  useEffect(() => {
    if (activeNav === 'overview' || activeNav === 'linkedin' || activeNav === 'email') {
      loadHistory();
    }
  }, [activeNav]);

  // ── Computed values ──────────────────────────────────────────────────────

  const overviewStats = useMemo(() => {
    if (!historyData) return { total: 0, today: 0, week: 0 };
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return {
      total: historyData.length,
      today: historyData.filter(g => new Date(g.createdAt).toDateString() === now.toDateString()).length,
      week: historyData.filter(g => new Date(g.createdAt) >= weekAgo).length,
    };
  }, [historyData]);

  const groupedByDate = useMemo(() => {
    if (!historyData) return {};
    return historyData.reduce((acc, gen) => {
      const key = getDateKey(gen.createdAt);
      if (!acc[key]) acc[key] = [];
      acc[key].push(gen);
      return acc;
    }, {});
  }, [historyData]);

  const groupedByLinkedIn = useMemo(() => {
    if (!historyData) return {};
    return historyData.reduce((acc, gen) => {
      const key = (gen.linkedInName && gen.linkedInName !== 'Not connected') ? gen.linkedInName : 'Unknown Account';
      if (!acc[key]) {
        acc[key] = { name: key, campaigns: 0, totalGenerated: 0, totalPublished: 0, totalEmailsSent: 0, lastActivity: null, posts: [] };
      }
      acc[key].campaigns += 1;
      acc[key].totalGenerated += (gen.blogs || []).length;
      acc[key].totalPublished += gen.linkedInPostsPublished || 0;
      acc[key].totalEmailsSent += gen.emailSent ? 1 : 0;
      if (!acc[key].lastActivity || gen.createdAt > acc[key].lastActivity) acc[key].lastActivity = gen.createdAt;
      (gen.blogs || []).slice(0, 2).forEach((blog, i) => {
        acc[key].posts.push({ ...blog, genId: gen.id, topic: gen.topic, createdAt: gen.createdAt, postLabel: `LinkedIn ${i + 1}` });
      });
      return acc;
    }, {});
  }, [historyData]);

  const groupedByEmail = useMemo(() => {
    if (!historyData) return {};
    return historyData.reduce((acc, gen) => {
      const key = gen.recipientEmail || 'Unknown';
      if (!acc[key]) {
        acc[key] = { email: key, campaigns: 0, sent: 0, pending: 0, lastActivity: null, history: [] };
      }
      acc[key].campaigns += 1;
      if (gen.emailSent) acc[key].sent += 1;
      else acc[key].pending += 1;
      if (!acc[key].lastActivity || gen.createdAt > acc[key].lastActivity) acc[key].lastActivity = gen.createdAt;
      acc[key].history.push({
        genId: gen.id, topic: gen.topic,
        subject: gen.emailSubject, sent: gen.emailSent, createdAt: gen.createdAt,
      });
      return acc;
    }, {});
  }, [historyData]);

  const filteredGroupedByDate = useMemo(() => {
    if (!historyData) return {};
    const now = new Date();
    const filtered = historyData.filter(gen => {
      const d = new Date(gen.createdAt);
      if (overviewFilter === 'today')  return d.toDateString() === now.toDateString();
      if (overviewFilter === 'week')   return d >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      if (overviewFilter === 'month')  return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      if (overviewFilter === 'custom') {
        if (!customFrom && !customTo) return true;
        const from = customFrom ? new Date(customFrom + 'T00:00:00') : null;
        const to   = customTo   ? new Date(customTo   + 'T23:59:59') : null;
        if (from && d < from) return false;
        if (to   && d > to)   return false;
        return true;
      }
      return true;
    });
    return filtered.reduce((acc, gen) => {
      const key = getDateKey(gen.createdAt);
      if (!acc[key]) acc[key] = [];
      acc[key].push(gen);
      return acc;
    }, {});
  }, [historyData, overviewFilter, customFrom, customTo]);

  // ── Handlers ────────────────────────────────────────────────────────────

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const [data, stats] = await Promise.all([fetchMyGenerations(), fetchOverviewStats()]);
      setHistoryData(data);
      setOverviewData(stats);
    } catch {
      setAlert({ type: 'error', message: 'Failed to load history.' });
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleTextExtracted = (text, filename) => {
    setContextText(text);
    setAlert({ type: 'success', message: `Context extracted from '${filename}'!` });
  };

  const copyEmailToClipboard = async () => {
    if (!localEmail) return;
    await navigator.clipboard.writeText(`Subject: ${localEmail.subject}\n\n${localEmail.body}`).catch(() => {});
    setIsCopiedEmail(true);
    setTimeout(() => setIsCopiedEmail(false), 2000);
  };

  const handleConnectLinkedIn = () => {
    const w = 600, h = 650;
    const popup = window.open(getLinkedInLoginUrl(), 'linkedin-oauth-popup',
      `width=${w},height=${h},left=${window.screen.width / 2 - w / 2},top=${window.screen.height / 2 - h / 2},status=no,resizable=yes`);
    if (!popup) { setAlert({ type: 'error', message: 'Popup blocked. Enable popups and try again.' }); return; }
    const handler = async (event) => {
      if (event.data?.type === 'LINKEDIN_AUTH_SUCCESS') {
        window.removeEventListener('message', handler);
        try { await linkLinkedInUser(); } catch (e) { console.warn('LinkedIn session link failed:', e.message); }
        setAlert({ type: 'success', message: 'LinkedIn connected via OAuth 2.0!' });
        fetchHealthStatus().then(setApiHealth).catch(() => {});
      }
    };
    window.addEventListener('message', handler);
  };

  const handleDisconnectLinkedIn = async () => {
    try {
      await disconnectLinkedIn();
      window.open('https://www.linkedin.com/m/logout', 'linkedin-logout-popup', 'width=500,height=450,left=100,top=100');
      setAlert({ type: 'success', message: 'LinkedIn disconnected. Click "Sign out" in the popup window.' });
      fetchHealthStatus().then(setApiHealth).catch(() => {});
    } catch {
      setAlert({ type: 'error', message: 'Failed to disconnect LinkedIn.' });
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!topic.trim() || topic.trim().length < 3) { setAlert({ type: 'error', message: 'Topic must be at least 3 characters.' }); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())) { setAlert({ type: 'error', message: 'Enter a valid email address.' }); return; }
    setIsLoading(true); setResults(null); setGenerationId(null); setLocalBlogs(null); setLocalEmail(null);
    setLoadingStep('Phase 1/2: AI is crafting your LinkedIn posts and outreach email...');
    try {
      const timer = setTimeout(() => setLoadingStep('Phase 2/2: Finalising content and running webhook...'), 7000);
      const response = await triggerContentGeneration(topic, recipientEmail, contextText);
      clearTimeout(timer);
      setResults(response);
      setGenerationId(response.generationId);
      setLocalBlogs(response.blogs);
      setLocalEmail(response.email);
      setBlogStates([EMPTY_BLOG_STATE, EMPTY_BLOG_STATE, EMPTY_BLOG_STATE]);
      setEmailState({ sending: false, sent: false, regenerating: false });
      setAlert({ type: 'success', message: 'Content generated! Review below and approve to publish.' });
    } catch (err) {
      const status = err.response?.status;
      const msg = status === 401
        ? 'Session expired. Please log out and log in again.'
        : err.response?.data?.message || err.response?.data?.detail || err.message || 'Unknown error';
      setAlert({ type: 'error', message: `Pipeline failed: ${msg}` });
    } finally { setIsLoading(false); setLoadingStep(''); }
  };

  const handlePublishLinkedIn = async (blogIndex) => {
    setBlogStates(prev => prev.map((s, i) => i === blogIndex ? { ...s, posting: true } : s));
    try {
      await publishLinkedInPost(generationId, blogIndex);
      setBlogStates(prev => prev.map((s, i) => i === blogIndex ? { ...s, posting: false, posted: true } : s));
      setAlert({ type: 'success', message: `LinkedIn Post ${blogIndex + 1} published successfully!` });
    } catch (err) {
      setBlogStates(prev => prev.map((s, i) => i === blogIndex ? { ...s, posting: false } : s));
      setAlert({ type: 'error', message: err.response?.data?.message || err.message || 'LinkedIn post failed' });
    }
  };

  const handleRegeneratePost = async (blogIndex) => {
    setBlogStates(prev => prev.map((s, i) => i === blogIndex ? { ...s, regenerating: true } : s));
    try {
      const newPost = await regeneratePost(generationId, blogIndex, topic, contextText, localBlogs[blogIndex]?.content);
      setLocalBlogs(prev => prev.map((b, i) => i === blogIndex ? { title: newPost.title, content: newPost.content } : b));
      setBlogStates(prev => prev.map((s, i) => i === blogIndex ? { ...s, regenerating: false, posted: false } : s));
      setAlert({ type: 'success', message: `Post ${blogIndex + 1} regenerated with fresh content!` });
    } catch (err) {
      setBlogStates(prev => prev.map((s, i) => i === blogIndex ? { ...s, regenerating: false } : s));
      const msg = err.response?.data?.message || err.message || 'Post regeneration failed. Try again.';
      setAlert({ type: 'error', message: msg });
    }
  };

  const handleSendEmail = async () => {
    setEmailState(prev => ({ ...prev, sending: true }));
    try {
      const result = await sendApprovedEmail(generationId);
      if (result?.status === 'failed') throw new Error(result.message || 'Email delivery failed');
      setEmailState({ sending: false, sent: true, regenerating: false });
      const isSandbox = result?.message?.toLowerCase().includes('sandbox');
      setAlert({
        type: isSandbox ? 'error' : 'success',
        message: isSandbox
          ? 'Email not sent — SMTP is not configured. Configure it in SuperAdmin → Email Settings.'
          : 'Outreach email sent successfully!',
      });
    } catch (err) {
      setEmailState(prev => ({ ...prev, sending: false }));
      setAlert({ type: 'error', message: err.response?.data?.message || err.message || 'Email send failed' });
    }
  };

  const handleRegenerateEmail = async () => {
    setEmailState(prev => ({ ...prev, regenerating: true }));
    try {
      const newEmail = await regenerateEmailContent(generationId, topic, contextText, localEmail?.subject, localEmail?.body);
      setLocalEmail({ subject: newEmail.subject, body: newEmail.body });
      setEmailState({ sending: false, sent: false, regenerating: false });
    } catch (err) {
      setEmailState(prev => ({ ...prev, regenerating: false }));
      const msg = err.response?.data?.message || err.message || 'Email regeneration failed. Try again.';
      setAlert({ type: 'error', message: msg });
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#F8F7FF] flex flex-col text-slate-800">

      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between shadow-sm z-20 flex-shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center font-black text-white text-xs shadow-lg shadow-violet-200">AC</div>
          <div>
            <h1 className="text-sm font-extrabold text-slate-900 leading-none">AutoContent.AI</h1>
            <span className="text-[9px] text-violet-600 font-bold tracking-widest uppercase">Employee Suite</span>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <div className="text-[11px] font-semibold text-slate-500 flex items-center space-x-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
            <FiUser className="w-3 h-3 text-violet-500" />
            <span>{user?.tenantId} · {user?.username}</span>
          </div>
          <button onClick={logout} className="p-2 hover:bg-rose-50 hover:text-rose-600 border border-transparent hover:border-rose-200 rounded-xl transition-all cursor-pointer text-slate-400">
            <FiLogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">

        {/* Sidebar */}
        <aside className="w-52 bg-[#0D0B1E] border-r border-white/5 flex flex-col py-5 px-3 flex-shrink-0">
          <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest px-3 mb-3">Workspace</p>
          <nav className="space-y-0.5">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
              <button key={key} onClick={() => setActiveNav(key)}
                className={`w-full flex items-center space-x-2.5 px-3 py-2.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer text-left ${
                  activeNav === key ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30' : 'text-white/40 hover:text-white/80 hover:bg-white/5'
                }`}>
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{label}</span>
                {activeNav === key && <FiChevronRight className="w-3 h-3 ml-auto text-violet-400" />}
              </button>
            ))}
          </nav>

          <div className="mt-auto pt-4 border-t border-white/5 px-1 space-y-2">
            <p className="text-[9px] font-bold text-white/20 uppercase tracking-widest px-2 mb-2">Integrations</p>
            {[
              { label: 'LinkedIn', ok: apiHealth?.linkedin_connected },
              { label: 'Email SMTP', ok: apiHealth?.email_configured },
            ].map(({ label, ok }) => (
              <div key={label} className="flex items-center justify-between px-2">
                <span className="text-[10px] text-white/40 font-medium">{label}</span>
                <span className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-400 animate-pulse' : 'bg-white/20'}`} />
              </div>
            ))}
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto">

          {/* Alert */}
          {alert && (
            <div className={`mb-6 p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
              alert.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}>
              <span>{alert.message}</span>
              <button onClick={() => setAlert(null)} className="ml-4 cursor-pointer text-current opacity-60 hover:opacity-100">✕</button>
            </div>
          )}

          {/* ── Generate Content ── */}
          {activeNav === 'generate' && (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-extrabold text-slate-900">AI Content Studio</h2>
                <p className="text-sm text-slate-500 mt-1">Generate posts and email with AI — review each one before publishing.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                {/* Left: Input */}
                <section className="lg:col-span-4 space-y-5">
                  <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-2xl space-y-5">
                    <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider border-b border-slate-100 pb-3 flex items-center space-x-2">
                      <FiLayers className="text-violet-600 w-4 h-4" />
                      <span>Campaign Configuration</span>
                    </h3>

                    <form onSubmit={handleGenerate} className="space-y-5">
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Topic or Prompt</label>
                        <textarea value={topic} onChange={(e) => setTopic(e.target.value)}
                          placeholder="e.g. AI Agents in legal workflows, cybersecurity for 2026..."
                          rows={4} className="premium-input px-4 py-3 text-sm resize-none" />
                      </div>

                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Recipient Email</label>
                        <input type="email" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)}
                          placeholder="recipient@domain.com" className="premium-input px-4 py-3 text-sm" />
                      </div>

                      <FileUpload onTextExtracted={handleTextExtracted} onClear={() => setContextText('')} />

                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">LinkedIn</span>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                            apiHealth?.linkedin_connected
                              ? 'bg-emerald-100 border-emerald-200 text-emerald-700'
                              : 'bg-rose-100 border-rose-200 text-rose-700'
                          }`}>
                            {apiHealth?.linkedin_connected ? 'Connected' : 'Disconnected'}
                          </span>
                        </div>
                        {!apiHealth?.linkedin_connected ? (
                          <button type="button" onClick={handleConnectLinkedIn}
                            className="w-full py-2 bg-[#0A66C2] hover:bg-[#004182] text-white rounded-lg text-xs font-bold transition-all flex items-center justify-center space-x-1.5 cursor-pointer">
                            <FiLinkedin className="w-3.5 h-3.5" /><span>Connect LinkedIn Account</span>
                          </button>
                        ) : (
                          <div className="space-y-2">
                            <div className="text-[10px] text-emerald-700 font-medium flex items-center space-x-1.5">
                              <FiCheck className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>Connected. Ready to review and publish.</span>
                            </div>
                            <button type="button" onClick={handleDisconnectLinkedIn}
                              className="w-full py-1.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-[10px] font-semibold hover:bg-rose-100 transition-all flex items-center justify-center cursor-pointer">
                              Disconnect Account
                            </button>
                          </div>
                        )}
                      </div>

                      <button type="submit" disabled={isLoading}
                        className="glow-btn w-full py-3.5 rounded-xl text-sm font-bold text-white flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50">
                        <FiZap className="w-4 h-4" /><span>Generate Content</span>
                      </button>
                    </form>

                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center space-x-1">
                        <FiInfo className="w-3 h-3 text-violet-500" /><span>Quick Prompts</span>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {['Legal AI Moats', 'Zero-Trust Security'].map((label) => (
                          <button key={label} type="button"
                            onClick={() => { setTopic(label === 'Legal AI Moats' ? 'Generative AI Moats in Corporate Legal Workflows' : 'Cybersecurity Resilience with Zero-Trust Frameworks'); setRecipientEmail('recipient@example.com'); }}
                            className="px-2.5 py-1 text-[10px] bg-violet-50 border border-violet-200 text-violet-700 rounded-lg hover:bg-violet-100 transition-colors cursor-pointer font-semibold">
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Right: Results */}
                <section className="lg:col-span-8 space-y-5">
                  {isLoading && (
                    <div className="bg-white border border-slate-200 shadow-sm p-12 rounded-2xl flex flex-col items-center justify-center text-center space-y-6">
                      <div className="relative w-16 h-16">
                        <div className="absolute inset-0 rounded-full border-4 border-violet-100" />
                        <div className="absolute inset-0 rounded-full border-4 border-t-violet-600 animate-spin" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-800 mb-2">Generating Your Content</div>
                        <p className="text-xs text-slate-500 max-w-xs mx-auto">{loadingStep}</p>
                      </div>
                    </div>
                  )}

                  {!isLoading && !results && (
                    <div className="bg-white border border-slate-200 shadow-sm p-16 rounded-2xl flex flex-col items-center justify-center text-center space-y-4">
                      <div className="w-16 h-16 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center">
                        <FiLayers className="w-8 h-8 text-violet-300 animate-pulse" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-800 mb-1">Ready to Generate</h3>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                          Enter a topic and email above. The AI will write 3 LinkedIn posts and a marketing email — you approve each one before it goes live.
                        </p>
                      </div>
                    </div>
                  )}

                  {!isLoading && results && (
                    <div className="space-y-5">
                      <div className="space-y-2">
                        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Auto-dispatched</h3>
                        {results.automations?.external_api && (
                          <StatusCard title="External Webhook"
                            status={results.automations.external_api.status}
                            message={results.automations.external_api.message}
                            details={results.automations.external_api.details} />
                        )}
                      </div>

                      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden">
                        <div className="border-b border-slate-100 px-5 py-3 flex items-center space-x-2 bg-slate-50/50">
                          {[
                            { key: 'blogs', icon: FiFileText, label: 'LinkedIn Posts' },
                            { key: 'email', icon: FiMail, label: 'Outreach Email' },
                          ].map(({ key, icon: Icon, label }) => (
                            <button key={key} onClick={() => setActiveTab(key)}
                              className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                                activeTab === key
                                  ? 'bg-violet-600 border-violet-700 text-white shadow-md shadow-violet-200'
                                  : 'text-slate-500 border-transparent hover:text-slate-800 hover:bg-white hover:border-slate-200'
                              }`}>
                              <Icon className="w-3.5 h-3.5" /><span>{label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="p-5">
                          {activeTab === 'blogs' && localBlogs && (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                              {localBlogs.map((blog, idx) => (
                                <BlogCard key={idx} blog={blog} index={idx}
                                  approveState={blogStates[idx]}
                                  onApprove={idx < 2 ? () => handlePublishLinkedIn(idx) : undefined}
                                  onRegenerate={idx < 2 ? () => handleRegeneratePost(idx) : undefined}
                                />
                              ))}
                            </div>
                          )}

                          {activeTab === 'email' && localEmail && (
                            <div className="space-y-4">
                              <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-2">
                                {[
                                  { label: 'Subject', val: localEmail.subject, color: 'text-slate-900 font-extrabold' },
                                  { label: 'To', val: recipientEmail, color: 'text-violet-700 font-bold' },
                                  { label: 'Server', val: 'Workspace SMTP Server', color: 'text-slate-500' },
                                ].map(({ label, val, color }) => (
                                  <div key={label} className="flex items-start space-x-3 text-xs">
                                    <span className="text-slate-400 font-bold uppercase tracking-wide w-16 flex-shrink-0">{label}:</span>
                                    <span className={color}>{val}</span>
                                  </div>
                                ))}
                              </div>

                              {emailState.regenerating ? (
                                <div className="bg-slate-50 border border-slate-100 rounded-xl p-8 flex flex-col items-center justify-center space-y-3">
                                  <div className="w-5 h-5 rounded-full border-2 border-t-violet-600 border-violet-200 animate-spin" />
                                  <span className="text-xs text-slate-400 font-medium">AI is rewriting the email...</span>
                                </div>
                              ) : (
                                <div className="bg-slate-50 border border-slate-100 rounded-xl p-5 max-h-64 overflow-y-auto">
                                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">{localEmail.body}</p>
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-3">
                                <div className="flex gap-2">
                                  <button onClick={handleSendEmail} disabled={emailState.sending || emailState.sent || emailState.regenerating}
                                    className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                      emailState.sent ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-violet-600 border-violet-700 text-white hover:bg-violet-700'
                                    }`}>
                                    {emailState.sending
                                      ? <><div className="w-3.5 h-3.5 rounded-full border-2 border-t-white border-white/30 animate-spin" /><span>Sending...</span></>
                                      : emailState.sent
                                      ? <><FiCheck className="w-3.5 h-3.5" /><span>Email Sent!</span></>
                                      : <><FiSend className="w-3.5 h-3.5" /><span>Approve & Send</span></>}
                                  </button>
                                  <button onClick={handleRegenerateEmail} disabled={emailState.sending || emailState.regenerating}
                                    className="flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-500 hover:border-violet-300 hover:text-violet-700 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                                    <FiRefreshCw className={`w-3.5 h-3.5 ${emailState.regenerating ? 'animate-spin' : ''}`} />
                                    <span>Regenerate</span>
                                  </button>
                                </div>
                                <button onClick={copyEmailToClipboard}
                                  className={`flex items-center space-x-1.5 px-4 py-2 border rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                    isCopiedEmail ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-slate-200 text-slate-600 hover:border-violet-300 hover:text-violet-700'
                                  }`}>
                                  {isCopiedEmail ? <><FiCheck className="w-3.5 h-3.5" /><span>Copied!</span></> : <><FiCopy className="w-3.5 h-3.5" /><span>Copy Email</span></>}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {/* ── Overview ── */}
          {activeNav === 'overview' && (
            <div className="space-y-7">

              {/* ── Page header ── */}
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Analytics Overview</h2>
                  <p className="text-sm text-slate-400 mt-1">Track your content performance across all channels.</p>
                </div>
                <button onClick={loadHistory} disabled={historyLoading}
                  className="flex items-center space-x-2 px-4 py-2 text-xs font-bold bg-white border border-slate-200 text-slate-500 hover:border-violet-400 hover:text-violet-700 rounded-xl transition-all cursor-pointer disabled:opacity-50 shadow-sm">
                  <FiRefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* ── KPI stat cards ── */}
              <div className="grid grid-cols-3 gap-5">
                {[
                  {
                    label: 'Total Campaigns',
                    value: overviewData?.totalCampaigns ?? overviewStats.total,
                    sub: 'All time generations',
                    accent: 'from-violet-500 to-purple-600',
                    ring: 'ring-violet-100',
                    text: 'text-violet-700',
                    icon: FiActivity,
                  },
                  {
                    label: 'LinkedIn Posts',
                    value: overviewData?.totalLinkedInPosted ?? '—',
                    sub: 'Published to LinkedIn',
                    accent: 'from-[#0A66C2] to-blue-500',
                    ring: 'ring-blue-100',
                    text: 'text-[#0A66C2]',
                    icon: FiLinkedin,
                  },
                  {
                    label: 'Emails Sent',
                    value: overviewData?.totalEmailsSent ?? '—',
                    sub: 'Outreach delivered',
                    accent: 'from-emerald-500 to-teal-500',
                    ring: 'ring-emerald-100',
                    text: 'text-emerald-700',
                    icon: FiMail,
                  },
                ].map(({ label, value, sub, accent, ring, text, icon: Icon }) => (
                  <div key={label} className={`bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden ring-4 ${ring}`}>
                    <div className={`h-1.5 w-full bg-gradient-to-r ${accent}`} />
                    <div className="p-5 flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">{label}</p>
                        <p className={`text-4xl font-black ${text} leading-none`}>{historyLoading ? '—' : value}</p>
                        <p className="text-[10px] text-slate-400 mt-2">{sub}</p>
                      </div>
                      <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${accent} flex items-center justify-center shadow-lg flex-shrink-0`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* ── Secondary stats row ── */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: 'This Month', value: overviewData?.thisMonthCampaigns ?? '—', icon: FiCalendar, color: 'text-indigo-600', bg: 'bg-indigo-50 border-indigo-100' },
                  { label: 'This Week',  value: overviewData?.thisWeekCampaigns  ?? overviewStats.week, icon: FiCalendar, color: 'text-sky-600', bg: 'bg-sky-50 border-sky-100' },
                  { label: 'Today',      value: overviewStats.today,              icon: FiActivity, color: 'text-rose-600', bg: 'bg-rose-50 border-rose-100' },
                ].map(({ label, value, icon: Icon, color, bg }) => (
                  <div key={label} className={`rounded-xl border ${bg} px-5 py-4 flex items-center justify-between`}>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
                      <p className={`text-2xl font-extrabold ${color} mt-1`}>{historyLoading ? '—' : value}</p>
                    </div>
                    <Icon className={`w-6 h-6 ${color} opacity-30`} />
                  </div>
                ))}
              </div>

              {/* ── Period filter ── */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <FiSliders className="w-3.5 h-3.5 text-violet-500" />
                    <span className="text-xs font-bold text-slate-600">Time Period</span>
                  </div>
                  {!historyLoading && (
                    <span className="flex items-center space-x-1.5 text-[11px] font-semibold text-slate-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-500 inline-block" />
                      <span>{Object.values(filteredGroupedByDate).flat().length} campaign{Object.values(filteredGroupedByDate).flat().length !== 1 ? 's' : ''} found</span>
                    </span>
                  )}
                </div>

                {/* Tab group */}
                <div className="flex items-center bg-slate-100 rounded-xl p-1 gap-1">
                  {[
                    { key: 'all',    label: 'All Time',   icon: FiLayers   },
                    { key: 'month',  label: 'This Month', icon: FiCalendar },
                    { key: 'week',   label: 'This Week',  icon: FiCalendar },
                    { key: 'today',  label: 'Today',      icon: FiClock    },
                    { key: 'custom', label: 'Custom',     icon: FiSliders  },
                  ].map(({ key, label, icon: Icon }) => (
                    <button key={key} onClick={() => setOverviewFilter(key)}
                      className={`flex-1 flex items-center justify-center space-x-1.5 py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                        overviewFilter === key
                          ? 'bg-white text-violet-700 shadow-sm border border-violet-100'
                          : 'text-slate-400 hover:text-slate-700'
                      }`}>
                      <Icon className="w-3 h-3" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                {/* Custom date range — shown only when custom is selected */}
                {overviewFilter === 'custom' && (
                  <div className="flex items-center space-x-3 pt-1">
                    <div className="flex flex-col flex-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">From</label>
                      <input
                        type="date"
                        value={customFrom}
                        max={customTo || undefined}
                        onChange={e => setCustomFrom(e.target.value)}
                        className="premium-input px-3 py-2 text-xs text-slate-700 cursor-pointer"
                      />
                    </div>
                    <div className="text-slate-300 font-bold text-sm pt-5">→</div>
                    <div className="flex flex-col flex-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">To</label>
                      <input
                        type="date"
                        value={customTo}
                        min={customFrom || undefined}
                        onChange={e => setCustomTo(e.target.value)}
                        className="premium-input px-3 py-2 text-xs text-slate-700 cursor-pointer"
                      />
                    </div>
                    {(customFrom || customTo) && (
                      <button
                        onClick={() => { setCustomFrom(''); setCustomTo(''); }}
                        className="pt-5 text-[10px] font-bold text-rose-500 hover:text-rose-700 cursor-pointer whitespace-nowrap transition-colors">
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* ── Loading ── */}
              {historyLoading && (
                <div className="bg-white border border-slate-200 rounded-2xl p-20 flex flex-col items-center justify-center space-y-4">
                  <div className="w-10 h-10 rounded-full border-4 border-t-violet-600 border-violet-100 animate-spin" />
                  <p className="text-sm text-slate-400 font-medium">Loading your analytics...</p>
                </div>
              )}

              {/* ── Empty state ── */}
              {!historyLoading && Object.keys(filteredGroupedByDate).length === 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-20 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-100 to-purple-100 border border-violet-200 flex items-center justify-center">
                    <FiActivity className="w-8 h-8 text-violet-400" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-slate-700">
                      {overviewFilter === 'all' ? 'No campaigns yet' : `No campaigns ${overviewFilter === 'today' ? 'today' : overviewFilter === 'week' ? 'this week' : 'this month'}`}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">Generate content to see your activity here.</p>
                  </div>
                </div>
              )}

              {/* ── Date-grouped campaign timeline ── */}
              {!historyLoading && Object.entries(filteredGroupedByDate).map(([dateLabel, gens]) => (
                <div key={dateLabel} className="space-y-3">

                  {/* Section header */}
                  <div className="flex items-center space-x-3 py-1">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 rounded-lg bg-violet-100 flex items-center justify-center flex-shrink-0">
                        <FiCalendar className="w-3 h-3 text-violet-600" />
                      </div>
                      <span className="text-sm font-extrabold text-slate-700">{dateLabel}</span>
                    </div>
                    <span className="text-[10px] font-bold text-violet-600 bg-violet-50 border border-violet-100 px-2.5 py-1 rounded-full">
                      {gens.length} {gens.length === 1 ? 'campaign' : 'campaigns'}
                    </span>
                    <div className="flex-1 h-px bg-gradient-to-r from-slate-200 to-transparent" />
                  </div>

                  {/* Campaign cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {gens.map(gen => {
                      const liCount = gen.linkedInPostsPublished ?? 0;
                      const isExpanded = expandedGenId === gen.id;
                      return (
                        <div key={gen.id}
                          onClick={() => setExpandedGenId(isExpanded ? null : gen.id)}
                          className="bg-white border border-slate-200 rounded-2xl overflow-hidden hover:shadow-lg hover:border-violet-300 transition-all duration-200 cursor-pointer select-none group">

                          {/* Top colour stripe */}
                          <div className={`h-1 w-full ${liCount > 0 ? 'bg-gradient-to-r from-[#0A66C2] to-violet-500' : 'bg-gradient-to-r from-slate-200 to-slate-100'}`} />

                          <div className="p-4 space-y-3">
                            {/* Meta row */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <span className="text-[9px] font-black text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md font-mono">#{gen.id}</span>
                                <span className="text-[10px] text-slate-400">{formatTime(gen.createdAt)}</span>
                              </div>
                              <div className="flex items-center space-x-1.5">
                                <span className={`flex items-center space-x-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                                  liCount > 0 ? 'bg-blue-50 border-blue-200 text-[#0A66C2]' : 'bg-slate-50 border-slate-200 text-slate-300'
                                }`}>
                                  <FiLinkedin className="w-2.5 h-2.5" /><span>{liCount}/2</span>
                                </span>
                                <span className={`flex items-center space-x-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                                  gen.emailSent ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-300'
                                }`}>
                                  <FiMail className="w-2.5 h-2.5" /><span>{gen.emailSent ? 'Sent' : 'Pending'}</span>
                                </span>
                              </div>
                            </div>

                            {/* Topic */}
                            <p className="text-sm font-extrabold text-slate-900 leading-snug group-hover:text-violet-800 transition-colors">{gen.topic}</p>

                            {/* Account + email */}
                            <div className="space-y-1">
                              {gen.linkedInName && gen.linkedInName !== 'Not connected' && (
                                <div className="flex items-center space-x-1.5">
                                  <FiLinkedin className="w-3 h-3 text-[#0A66C2] flex-shrink-0" />
                                  <span className="text-[10px] text-[#0A66C2] font-semibold truncate">{gen.linkedInName}</span>
                                </div>
                              )}
                              <div className="flex items-center space-x-1.5">
                                <FiMail className="w-3 h-3 text-slate-300 flex-shrink-0" />
                                <span className="text-[10px] text-slate-400 truncate">{gen.recipientEmail}</span>
                              </div>
                            </div>

                            {/* Expanded detail */}
                            {isExpanded && (
                              <div className="border-t border-slate-100 pt-3 space-y-2 animate-in fade-in duration-200">
                                {(gen.blogs || []).slice(0, 2).map((blog, i) => (
                                  <div key={blog.id} className="flex items-start space-x-2 bg-blue-50/50 rounded-lg px-2.5 py-2">
                                    <span className="text-[8px] font-black text-white bg-[#0A66C2] px-1.5 py-0.5 rounded-md mt-0.5 flex-shrink-0">LI {i + 1}</span>
                                    <p className="text-[10px] text-slate-700 leading-snug font-medium">{blog.title}</p>
                                  </div>
                                ))}
                                {gen.emailSubject && (
                                  <div className="flex items-start space-x-2 bg-violet-50/50 rounded-lg px-2.5 py-2">
                                    <span className="text-[8px] font-black text-white bg-violet-600 px-1.5 py-0.5 rounded-md mt-0.5 flex-shrink-0">✉</span>
                                    <p className="text-[10px] text-slate-700 leading-snug">{gen.emailSubject}</p>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Expand hint */}
                            <div className="text-center pt-1">
                              <span className="text-[9px] text-slate-300 group-hover:text-violet-400 transition-colors font-medium">
                                {isExpanded ? '▲ collapse' : '▼ view posts & email'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Outreach Email ── */}
          {activeNav === 'email' && (
            <div className="space-y-6">

              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">Outreach Email</h2>
                  <p className="text-sm text-slate-500 mt-1">Emails grouped by recipient — track who received what.</p>
                </div>
                <button onClick={loadHistory} disabled={historyLoading}
                  className="flex items-center space-x-1.5 px-3 py-2 text-xs font-bold bg-white border border-slate-200 text-slate-500 hover:border-violet-300 hover:text-violet-700 rounded-xl transition-all cursor-pointer disabled:opacity-50">
                  <FiRefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Summary bar */}
              {overviewData && !historyLoading && (
                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: 'Total Recipients',  value: Object.keys(groupedByEmail).length, color: 'text-violet-700', bg: 'bg-violet-50', icon: FiMail },
                    { label: 'Emails Sent',        value: overviewData.totalEmailsSent ?? 0,  color: 'text-emerald-700', bg: 'bg-emerald-50', icon: FiCheck },
                    { label: 'Total Campaigns',    value: overviewData.totalCampaigns ?? 0,   color: 'text-blue-700', bg: 'bg-blue-50', icon: FiActivity },
                  ].map(({ label, value, color, bg, icon: Icon }) => (
                    <div key={label} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-center space-x-3">
                      <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center flex-shrink-0`}>
                        <Icon className={`w-4 h-4 ${color}`} />
                      </div>
                      <div>
                        <div className={`text-2xl font-extrabold ${color}`}>{value}</div>
                        <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide mt-0.5">{label}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Loading */}
              {historyLoading && (
                <div className="bg-white border border-slate-200 rounded-2xl p-16 flex flex-col items-center justify-center space-y-4">
                  <div className="w-8 h-8 rounded-full border-4 border-t-violet-600 border-violet-100 animate-spin" />
                  <span className="text-sm text-slate-400 font-medium">Loading email history...</span>
                </div>
              )}

              {/* Empty */}
              {!historyLoading && Object.keys(groupedByEmail).length === 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-16 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center">
                    <FiMail className="w-7 h-7 text-violet-300" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">No outreach emails yet</p>
                  <p className="text-xs text-slate-400">Generate a campaign and send emails to see them here.</p>
                </div>
              )}

              {/* Per-recipient cards */}
              {!historyLoading && Object.entries(groupedByEmail).map(([emailAddr, acct]) => (
                <div key={emailAddr} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">

                  {/* Recipient header */}
                  <div className="px-6 py-4 bg-gradient-to-r from-violet-50 to-transparent border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                        <FiMail className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">{emailAddr}</p>
                        <p className="text-[10px] text-slate-400 font-medium">Last activity: {formatShortDate(acct.lastActivity)}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setExpandedEmail(expandedEmail === emailAddr ? null : emailAddr)}
                      className="flex items-center space-x-1.5 px-4 py-2 text-xs font-bold bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition-all cursor-pointer">
                      <FiMail className="w-3.5 h-3.5" />
                      <span>{expandedEmail === emailAddr ? 'Hide Emails' : 'View Emails'}</span>
                    </button>
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100">
                    {[
                      { label: 'Campaigns',   value: acct.campaigns, color: 'text-violet-700' },
                      { label: 'Emails Sent',  value: acct.sent,      color: 'text-emerald-600' },
                      { label: 'Not Sent Yet', value: acct.pending,   color: 'text-amber-500' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="px-5 py-4 text-center">
                        <div className={`text-2xl font-extrabold ${color}`}>{value}</div>
                        <div className="text-[10px] text-slate-400 font-semibold mt-0.5 uppercase tracking-wide">{label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Expanded email history */}
                  {expandedEmail === emailAddr && (
                    <div className="p-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {acct.history.map(item => (
                          <div key={item.genId}
                            className={`rounded-xl border overflow-hidden hover:shadow-md transition-all ${
                              item.sent ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-200 bg-white'
                            }`}>
                            {/* Card top */}
                            <div className="px-4 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border flex items-center space-x-1 ${
                                  item.sent
                                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                    : 'text-amber-700 bg-amber-50 border-amber-200'
                                }`}>
                                  <FiMail className="w-2.5 h-2.5" />
                                  <span>{item.sent ? 'Sent' : 'Not Sent'}</span>
                                </span>
                                <span className="text-[9px] text-slate-400 font-medium">#{item.genId}</span>
                              </div>
                              <span className="text-[9px] text-slate-400">{formatShortDate(item.createdAt)}</span>
                            </div>

                            {/* Card body */}
                            <div className="p-4 space-y-1.5">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Topic</p>
                              <p className="text-xs font-bold text-slate-800 leading-snug">{item.topic}</p>
                              {item.subject && (
                                <>
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Subject</p>
                                  <p className="text-[11px] text-slate-600 leading-snug">{item.subject}</p>
                                </>
                              )}
                              <p className="text-[9px] text-slate-400 pt-1">
                                {formatTime(item.createdAt)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ── LinkedIn Posts ── */}
          {activeNav === 'linkedin' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">LinkedIn Posts</h2>
                  <p className="text-sm text-slate-500 mt-1">Posts grouped by LinkedIn account.</p>
                </div>
                <button onClick={loadHistory} disabled={historyLoading}
                  className="flex items-center space-x-1.5 px-3 py-2 text-xs font-bold bg-white border border-slate-200 text-slate-500 hover:border-violet-300 hover:text-violet-700 rounded-xl transition-all cursor-pointer disabled:opacity-50">
                  <FiRefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {historyLoading && (
                <div className="bg-white border border-slate-200 rounded-2xl p-16 flex flex-col items-center justify-center space-y-4">
                  <div className="w-8 h-8 rounded-full border-4 border-t-blue-600 border-blue-100 animate-spin" />
                  <span className="text-sm text-slate-400 font-medium">Loading...</span>
                </div>
              )}

              {!historyLoading && Object.keys(groupedByLinkedIn).length === 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-16 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center">
                    <FiLinkedin className="w-7 h-7 text-blue-300" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">No LinkedIn posts yet</p>
                  <p className="text-xs text-slate-400">Generate a campaign to see posts here.</p>
                </div>
              )}

              {!historyLoading && Object.entries(groupedByLinkedIn).map(([name, acct]) => (
                <div key={name} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">

                  {/* Account header */}
                  <div className="px-6 py-4 bg-gradient-to-r from-[#0A66C2]/5 to-transparent border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-[#0A66C2] flex items-center justify-center flex-shrink-0">
                        <FiLinkedin className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">{name}</p>
                        <p className="text-[10px] text-slate-400 font-medium">Last active: {formatShortDate(acct.lastActivity)}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setExpandedLinkedIn(expandedLinkedIn === name ? null : name)}
                      className="flex items-center space-x-1.5 px-4 py-2 text-xs font-bold bg-[#0A66C2] text-white rounded-xl hover:bg-[#004182] transition-all cursor-pointer">
                      <FiLinkedin className="w-3.5 h-3.5" />
                      <span>{expandedLinkedIn === name ? 'Hide Posts' : 'View Posts'}</span>
                    </button>
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-4 divide-x divide-slate-100 border-b border-slate-100">
                    {[
                      { label: 'Campaigns', value: acct.campaigns, color: 'text-violet-700' },
                      { label: 'Posts Generated', value: acct.totalGenerated, color: 'text-slate-700' },
                      { label: 'Published to LI', value: acct.totalPublished, color: 'text-blue-600' },
                      { label: 'Emails Sent', value: acct.totalEmailsSent, color: 'text-emerald-600' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="px-5 py-4 text-center">
                        <div className={`text-2xl font-extrabold ${color}`}>{value}</div>
                        <div className="text-[10px] text-slate-400 font-semibold mt-0.5 uppercase tracking-wide">{label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Expanded posts grid */}
                  {expandedLinkedIn === name && (
                    <div className="p-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {acct.posts.map(post => (
                          <LinkedInHistoryCard key={`${post.genId}-${post.id}`} post={post} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

        </main>
      </div>
    </div>
  );
};

export default EmployeeDashboard;
