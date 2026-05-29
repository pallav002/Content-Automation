import { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { setApiToken, clearApiToken } from '../services/api';

const AuthContext = createContext(null);

// Decode JWT payload and check if exp claim is in the past
const isTokenExpired = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return Date.now() > payload.exp * 1000;
  } catch {
    return true;
  }
};

const clearStoredSession = () => {
  localStorage.removeItem('saas_token');
  localStorage.removeItem('saas_role');
  localStorage.removeItem('saas_username');
  localStorage.removeItem('saas_tenantId');
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from localStorage on app boot
  useEffect(() => {
    const token = localStorage.getItem('saas_token');
    const role = localStorage.getItem('saas_role');
    const username = localStorage.getItem('saas_username');
    const tenantId = localStorage.getItem('saas_tenantId');

    if (token) {
      if (isTokenExpired(token)) {
        // Expired token — clear immediately before making any API calls
        clearStoredSession();
        clearApiToken();
        setLoading(false);
        window.location.replace('/login?reason=expired');
        return;
      }
      setUser({ token, role, username, tenantId });
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      setApiToken(token);
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    // Clear stale token before login — prevents wrong TenantContext from old token
    localStorage.clear();
    delete axios.defaults.headers.common['Authorization'];
    clearApiToken();

    const apiBase = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:8000`;
    const response = await axios.post(`${apiBase}/api/auth/login`, { username, password });
    const { token, role, tenantId } = response.data;

    localStorage.setItem('saas_token', token);
    localStorage.setItem('saas_role', role);
    localStorage.setItem('saas_username', username);
    localStorage.setItem('saas_tenantId', tenantId);

    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setApiToken(token);

    const loggedUser = { token, role, username, tenantId };
    setUser(loggedUser);
    return role;
  };

  const logout = () => {
    localStorage.clear();
    delete axios.defaults.headers.common['Authorization'];
    clearApiToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
