import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FiArrowLeft, FiZap, FiUsers, FiCpu, FiMail, FiEye, FiEyeOff } from 'react-icons/fi';

const DEMO_CREDS = [
  { role: 'Super Admin', user: 'superadmin', pass: 'Admin@2026', color: 'violet', desc: 'Manage enterprises & AI models' },
];

const colorMap = {
  violet: { pill: 'bg-violet-100 text-violet-700', border: 'border-violet-200 hover:border-violet-400', dot: 'bg-violet-500' },
};

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const sessionExpired = new URLSearchParams(window.location.search).get('reason') === 'expired';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) { setError('Enter username and password.'); return; }
    setLoading(true); setError('');
    try {
      const role = await login(username.trim(), password.trim());
      if (role === 'ROLE_SUPER_ADMIN') navigate('/superadmin');
      else if (role === 'ROLE_ENTERPRISE_ADMIN') navigate('/enterprise');
      else navigate('/employee');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid credentials. Try the demo accounts below.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7FF] flex">

      {/* ── Left Brand Panel ── */}
      <div className="hidden lg:flex lg:w-[52%] relative bg-gradient-to-br from-violet-700 via-purple-700 to-fuchsia-700 flex-col justify-between p-10 overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-3xl" />
        <div className="absolute bottom-20 left-0 w-64 h-64 bg-fuchsia-500/10 rounded-full blur-3xl" />

        <button onClick={() => navigate('/')} className="relative flex items-center space-x-2 text-white/70 hover:text-white text-sm font-semibold transition-colors cursor-pointer w-fit">
          <FiArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>

        <div className="relative space-y-8">
          <div>
            <div className="flex items-center space-x-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center font-black text-white text-lg backdrop-blur-sm">AC</div>
              <div>
                <div className="font-black text-white text-xl tracking-tight">AutoContent.AI</div>
                <div className="text-white/50 text-xs font-semibold tracking-wider uppercase">AI Content Automation</div>
              </div>
            </div>
            <h2 className="text-4xl font-black text-white leading-tight mb-4">
              One Prompt.<br />
              <span className="text-amber-300">Everything Published.</span>
            </h2>
            <p className="text-white/65 text-base leading-relaxed max-w-sm">
              Generate professional blog posts, emails, and LinkedIn content — all distributed automatically in under 30 seconds.
            </p>
          </div>
          <div className="space-y-3">
            {[
              { icon: FiCpu,   text: '3 AI-Written Blog Posts per Run' },
              { icon: FiMail,  text: 'Automated Email Dispatch via SMTP' },
              { icon: FiUsers, text: 'Multi-Tenant Enterprise Management' },
              { icon: FiZap,   text: 'LinkedIn Auto-Publish via OAuth' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center space-x-3 text-white/80">
                <div className="w-7 h-7 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="text-sm font-medium">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-white/30 text-xs">© {new Date().getFullYear()} AutoContent.AI</div>
      </div>

      {/* ── Right Login Form ── */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md space-y-7">

          <div className="lg:hidden flex items-center space-x-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 flex items-center justify-center font-black text-white text-xs">AC</div>
            <span className="font-extrabold text-slate-900">AutoContent<span className="gradient-text">.AI</span></span>
          </div>

          <div>
            <h1 className="text-3xl font-black text-slate-900 mb-1">Welcome back</h1>
            <p className="text-slate-500 text-sm">Sign in to your workspace to continue.</p>
          </div>

          {sessionExpired && (
            <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl px-4 py-3 text-sm font-semibold">
              Your session expired. Please sign in again to continue.
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Username</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username" autoComplete="username"
                className="premium-input px-4 py-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
              <div className="relative">
                <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" autoComplete="current-password"
                  className="premium-input px-4 py-3 pr-11 text-sm" />
                <button type="button" onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-violet-600 transition-colors cursor-pointer">
                  {showPassword ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="glow-btn w-full py-3.5 rounded-xl text-sm font-bold text-white flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-60">
              {loading
                ? <><svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="31.4" strokeLinecap="round" /></svg><span>Signing in...</span></>
                : <span>Sign In to Dashboard</span>
              }
            </button>
          </form>

          <div>
            <div className="flex items-center space-x-3 mb-3">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">Demo Accounts</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>
            <div className="space-y-2">
              {DEMO_CREDS.map(({ role, user, pass, color, desc }) => {
                const c = colorMap[color];
                return (
                  <button key={user} type="button"
                    onClick={() => { setUsername(user); setPassword(pass); setError(''); }}
                    className={`w-full text-left px-4 py-3 rounded-xl border-2 bg-white transition-all cursor-pointer ${c.border} hover:shadow-sm`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${c.dot}`} />
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-extrabold text-slate-800">{user}</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${c.pill}`}>{role}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{desc}</div>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono hidden sm:block">{pass}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-center text-[10px] text-slate-400 mt-3">Click a row to auto-fill, then Sign In.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
