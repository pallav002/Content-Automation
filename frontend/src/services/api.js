import axios from 'axios';

// Dynamic API base URL: falls back to the current browsing host IP/domain on port 8000 for network access
const API_BASE_URL = window.location.hostname.includes('loca.lt')
  ? 'https://social-sloths-reply.loca.lt'
  : (import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? `http://${window.location.hostname}:8000` : 'http://localhost:8000'));

/**
 * Generates the full URL for initiating the LinkedIn OAuth authorization redirect.
 */
export const getLinkedInLoginUrl = () => `${API_BASE_URL}/auth/linkedin/login`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  // Deep AI generations and mailing might take up to 60 seconds in load peaks
  timeout: 60000,
});

// Module-level token cache — set directly by AuthContext on login/logout.
// More reliable than reading localStorage on every request (avoids race conditions).
let _cachedToken = localStorage.getItem('saas_token') || null;
export const setApiToken = (token) => { _cachedToken = token; };
export const clearApiToken = () => { _cachedToken = null; };

// Attach JWT on every request — reads from in-memory cache (set by AuthContext)
// with localStorage as fallback for page-refresh scenarios.
api.interceptors.request.use((config) => {
  const token = _cachedToken || localStorage.getItem('saas_token');
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

// 401 interceptor: JWT is stateless — a 401 always means the token is expired or invalid,
// never a transient backend error. Auto-logout and redirect to login so the user
// gets a clean state instead of a broken dashboard with error messages.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('saas_token');
      localStorage.removeItem('saas_role');
      localStorage.removeItem('saas_username');
      localStorage.removeItem('saas_tenantId');
      clearApiToken();
      window.location.href = '/login?reason=expired';
    }
    return Promise.reject(error);
  }
);

/**
 * Validates backend server status and configuration flags.
 */
export const fetchHealthStatus = async () => {
  try {
    const response = await api.get('/health');
    return response.data;
  } catch (error) {
    console.error('API Error in fetchHealthStatus:', error);
    throw error;
  }
};

/**
 * Transmits a file for server-side text extraction.
 */
export const uploadFilePayload = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  
  try {
    const response = await api.post('/upload-file', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 30000, // 30 seconds for uploads
    });
    return response.data;
  } catch (error) {
    console.error('API Error in uploadFilePayload:', error);
    throw error;
  }
};

/**
 * Launches the parallel content drafting and syndication automation pipelines.
 */
export const triggerContentGeneration = async (topic, recipientEmail, contextText = null) => {
  const payload = {
    topic,
    recipient_email: recipientEmail,
    context_text: contextText,
  };
  
  try {
    const response = await api.post('/api/generate-content', payload, {
      timeout: 120000, // Extend timeout to 2 minutes for concurrent AI drafting & multi-channel posting
    });
    return response.data;
  } catch (error) {
    console.error('API Error in triggerContentGeneration:', error);
    throw error;
  }
};

/**
 * Triggers backend to disconnect the active stateful LinkedIn session.
 */
export const disconnectLinkedIn = async () => {
  try {
    const response = await api.post('/auth/linkedin/disconnect');
    return response.data;
  } catch (error) {
    console.error('API Error in disconnectLinkedIn:', error);
    throw error;
  }
};

/**
 * Links the most recent LinkedIn OAuth session to the currently authenticated user.
 * Must be called immediately after the OAuth popup closes successfully.
 */
export const linkLinkedInUser = async () => {
  try {
    const response = await api.post('/api/linkedin/link-user');
    return response.data;
  } catch (error) {
    console.error('API Error in linkLinkedInUser:', error);
    throw error;
  }
};

/**
 * Posts a specific generated blog to LinkedIn after manual approval.
 */
export const publishLinkedInPost = async (generationId, blogIndex) => {
  try {
    const response = await api.post('/api/publish/linkedin', { generationId, blogIndex });
    return response.data;
  } catch (error) {
    console.error('API Error in publishLinkedInPost:', error);
    throw error;
  }
};

/**
 * Sends the approved outreach email for a given generation.
 */
export const sendApprovedEmail = async (generationId) => {
  try {
    const response = await api.post('/api/publish/email', { generationId });
    return response.data;
  } catch (error) {
    console.error('API Error in sendApprovedEmail:', error);
    throw error;
  }
};

/**
 * Regenerates a single LinkedIn post with Gemini, different from the previous one.
 */
export const regeneratePost = async (generationId, blogIndex, topic, contextText, previousContent) => {
  try {
    const response = await api.post('/api/generate/regenerate-post', {
      generationId, blogIndex, topic, contextText, previousContent,
    }, { timeout: 60000 });
    return response.data;
  } catch (error) {
    console.error('API Error in regeneratePost:', error);
    throw error;
  }
};

/**
 * Regenerates the outreach email with Gemini, different from the previous one.
 */
export const regenerateEmailContent = async (generationId, topic, contextText, previousSubject, previousBody) => {
  try {
    const response = await api.post('/api/generate/regenerate-email', {
      generationId, topic, contextText, previousSubject, previousBody,
    }, { timeout: 60000 });
    return response.data;
  } catch (error) {
    console.error('API Error in regenerateEmailContent:', error);
    throw error;
  }
};

/**
 * Fetches all content generation history for the currently logged-in user (tenant-isolated).
 * Returns GenerationHistoryDto list with linkedInName, linkedInPostsPublished, emailSent, blogs (with content).
 */
export const fetchMyGenerations = async () => {
  try {
    const response = await api.get('/api/history');
    return response.data;
  } catch (error) {
    console.error('API Error in fetchMyGenerations:', error);
    throw error;
  }
};

export const fetchOverviewStats = async () => {
  try {
    const response = await api.get('/api/overview');
    return response.data;
  } catch (error) {
    console.error('API Error in fetchOverviewStats:', error);
    throw error;
  }
};

export const fetchEnterpriseUsage = async () => {
  try {
    const response = await api.get('/api/superadmin/usage');
    return response.data;
  } catch (error) {
    console.error('API Error in fetchEnterpriseUsage:', error);
    throw error;
  }
};

export const setEnterpriseLimits = async (tenantId, maxEmployees, dailyGenerationLimit) => {
  try {
    const response = await api.patch(`/api/superadmin/enterprises/${tenantId}/limits`, {
      maxEmployees,
      dailyGenerationLimit,
    });
    return response.data;
  } catch (error) {
    console.error('API Error in setEnterpriseLimits:', error);
    throw error;
  }
};

export default api;
