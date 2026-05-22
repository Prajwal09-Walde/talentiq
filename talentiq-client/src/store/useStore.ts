import { create } from 'zustand'
import { io, Socket } from 'socket.io-client'

export interface Source {
  source: string;
  page: number;
  excerpt: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  isStreaming?: boolean;
  isThinking?: boolean;
  feedback?: 1 | -1 | null;
  feedbackCategory?: string;
  feedbackText?: string;
}

export interface Document {
  id: string;
  filename: string;
  size: number;
  status: 'indexing' | 'completed' | 'error';
  uploaded_at?: string;
}

export interface AnalyticsData {
  metrics: {
    total_queries: number;
    success_rate: number;
    policy_gaps_rate: number;
    most_active_day: string;
  };
  top_questions: { question: string; count: number }[];
  policy_gaps: {
    id: string;
    question: string;
    category: string;
    feedback?: string;
    timestamp: string;
  }[];
  feedback_distribution: { positive: number; negative: number };
}

export interface DemographicsData {
  metrics: {
    total_employees: number;
    attrition_rate: number;
    average_age: number;
    average_tenure: number;
  };
  department_distribution: {
    department: string;
    count: number;
    attrition: number;
    attrition_rate: number;
  }[];
  satisfaction_indices: {
    job_satisfaction: number;
    environment_satisfaction: number;
    relationship_satisfaction: number;
    work_life_balance: number;
  };
  compensation_trends: {
    department: string;
    avg_income: number;
    slabs: { [key: string]: number };
  }[];
  attrition_by_overtime: {
    category: string;
    total: number;
    attrition: number;
    rate: number;
  }[];
}

interface AppState {
  // Auth state
  user: {
    userId: string;
    email: string;
    role: 'employee' | 'hr_admin';
    tenantId: string;
  } | null;
  token: string | null;
  authError: string | null;
  authLoading: boolean;
  
  // Chat state
  messages: Message[];
  isStreamingActive: boolean;
  socket: Socket | null;
  
  // Document status list
  documents: Document[];
  isUploading: boolean;
  uploadProgress: number;
  
  // Analytics
  analytics: AnalyticsData | null;
  analyticsLoading: boolean;
  dateRange: '7' | '30' | 'all';
  
  // Demographics
  demographics: DemographicsData | null;
  demographicsLoading: boolean;
  
  // Actions
  login: (email: string, password: string) => Promise<boolean>;
  signup: (email: string, password: string, role: 'employee' | 'hr_admin', name?: string) => Promise<boolean>;
  loginWithOAuth: (provider: string, email: string, name: string) => Promise<boolean>;
  logout: () => void;
  initSocket: () => void;
  sendMessage: (text: string) => void;
  submitFeedback: (queryId: string, rating: 1 | -1, category?: string, comment?: string) => void;
  uploadFile: (file: File) => Promise<void>;
  fetchDocuments: () => Promise<void>;
  downloadDocument: (docId: string, filename: string) => Promise<void>;
  deleteDocument: (docId: string) => Promise<void>;
  fetchAnalytics: () => Promise<void>;
  fetchDemographics: () => Promise<void>;
  setDateRange: (range: '7' | '30' | 'all') => void;
  forgotPassword: (email: string) => Promise<{ success: boolean; message: string; resetToken?: string }>;
  resetPassword: (token: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
}

const BACKEND_URL = 'http://localhost:8000';

const getStoredUser = () => {
  const user = localStorage.getItem('talentiq_user');
  if (user) {
    try {
      return JSON.parse(user);
    } catch {
      return null;
    }
  }
  return null;
};

const getStoredToken = () => {
  return localStorage.getItem('talentiq_token');
};

export const useStore = create<AppState>((set, get) => ({
  user: null,
  token: null,
  authError: null,
  authLoading: false,
  messages: [],
  isStreamingActive: false,
  socket: null,
  documents: [],
  isUploading: false,
  uploadProgress: 0,
  analytics: null,
  analyticsLoading: false,
  dateRange: '30',
  demographics: null,
  demographicsLoading: false,

  login: async (email, password) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.detail || 'Failed to authenticate');
      }
      localStorage.setItem('talentiq_token', data.token);
      localStorage.setItem('talentiq_user', JSON.stringify(data.user));
      set({ user: data.user, token: data.token, authLoading: false, authError: null, messages: [] });
      
      // Load user details
      await Promise.all([
        get().fetchAnalytics(),
        get().fetchDemographics(),
        get().fetchDocuments()
      ]);
      return true;
    } catch (err: any) {
      set({ authLoading: false, authError: err.message || 'Authentication error' });
      return false;
    }
  },

  signup: async (email, password, role, name) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role, name })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.detail || 'Failed to create user account');
      }
      localStorage.setItem('talentiq_token', data.token);
      localStorage.setItem('talentiq_user', JSON.stringify(data.user));
      set({ user: data.user, token: data.token, authLoading: false, authError: null, messages: [] });
      
      // Load user details
      await Promise.all([
        get().fetchAnalytics(),
        get().fetchDemographics(),
        get().fetchDocuments()
      ]);
      return true;
    } catch (err: any) {
      set({ authLoading: false, authError: err.message || 'Signup error' });
      return false;
    }
  },

  loginWithOAuth: async (provider, email, name) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/oauth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, email, name })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.detail || 'OAuth authentication failed');
      }
      localStorage.setItem('talentiq_token', data.token);
      localStorage.setItem('talentiq_user', JSON.stringify(data.user));
      set({ user: data.user, token: data.token, authLoading: false, authError: null, messages: [] });
      
      // Load user details
      await Promise.all([
        get().fetchAnalytics(),
        get().fetchDemographics(),
        get().fetchDocuments()
      ]);
      return true;
    } catch (err: any) {
      set({ authLoading: false, authError: err.message || 'OAuth authentication error' });
      return false;
    }
  },

  logout: () => {
    localStorage.removeItem('talentiq_token');
    localStorage.removeItem('talentiq_user');
    set({ user: null, token: null, messages: [] });
  },

  forgotPassword: async (email: string) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      set({ authLoading: false });
      if (!res.ok || !data.success) {
        throw new Error(data.detail || 'Failed to request reset token');
      }
      return { success: true, message: data.message, resetToken: data.resetToken };
    } catch (err: any) {
      set({ authLoading: false, authError: err.message || 'Error requesting reset' });
      return { success: false, message: err.message || 'Error requesting reset' };
    }
  },

  resetPassword: async (token: string, newPassword: string) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, new_password: newPassword })
      });
      const data = await res.json();
      set({ authLoading: false });
      if (!res.ok || !data.success) {
        throw new Error(data.detail || 'Failed to reset password');
      }
      return { success: true, message: data.message };
    } catch (err: any) {
      set({ authLoading: false, authError: err.message || 'Error resetting password' });
      return { success: false, message: err.message || 'Error resetting password' };
    }
  },

  initSocket: () => {
    let socket = get().socket;
    if (socket) return;

    socket = io(BACKEND_URL, {
      transports: ['websocket'],
      autoConnect: true
    });

    socket.on('connect', () => {
      console.log('Connected to TalentIQ WebSocket Server');
    });

    socket.on('thinking', (data) => {
      const { messages } = get();
      // Update last message or append a streaming thinking placeholder
      set({
        messages: messages.map(msg => 
          msg.id === data.query_id ? { ...msg, isThinking: true } : msg
        )
      });
    });

    socket.on('chunk', (data: { query_id: string; token: string }) => {
      const { messages } = get();
      const existingMsgIndex = messages.findIndex(m => m.id === data.query_id);

      if (existingMsgIndex === -1) {
        // Create new message
        set({
          messages: [...messages, {
            id: data.query_id,
            role: 'assistant',
            content: data.token,
            isStreaming: true,
            isThinking: false
          }],
          isStreamingActive: true
        });
      } else {
        // Append token
        set({
          messages: messages.map(msg => 
            msg.id === data.query_id 
              ? { ...msg, content: msg.content + data.token, isThinking: false, isStreaming: true } 
              : msg
          )
        });
      }
    });

    socket.on('done', (data: { query_id: string; answer: string; sources: Source[] }) => {
      const { messages } = get();
      set({
        messages: messages.map(msg => 
          msg.id === data.query_id 
            ? { ...msg, content: data.answer, sources: data.sources, isStreaming: false, isThinking: false } 
            : msg
        ),
        isStreamingActive: false
      });
      // Refresh analytics after query logs are written
      get().fetchAnalytics();
    });

    socket.on('feedback_acknowledged', (data: { query_id: string; status: string }) => {
      console.log('Feedback successfully tracked in DB:', data.query_id);
    });

    socket.on('error', (err) => {
      console.error('Socket error event:', err);
      set({ isStreamingActive: false });
    });

    set({ socket });
  },

  sendMessage: (text: string) => {
    const { socket, user, messages } = get();
    if (!socket || !user) return;

    const userMessageId = Math.random().toString(36).substring(7);
    const streamMessageId = Math.random().toString(36).substring(7); // Temporary placeholder id before server matches

    // 1. Add user message and a pending streaming assistant bubble to list
    set({
      messages: [
        ...messages,
        { id: userMessageId, role: 'user', content: text },
        { id: streamMessageId, role: 'assistant', content: '', isThinking: true, isStreaming: true }
      ],
      isStreamingActive: true
    });

    // 2. Emit query event via WebSocket
    socket.emit('query', {
      question: text,
      tenant_id: user.tenantId,
      user_id: user.userId
    });

    // We replace the placeholder assistant id with the query_id on the first token event
    // Let's store a reference to this stream ID to easily patch the first token in main listener
    // But since the server generates the UUID immediately, our sio handler on 'chunk' or 'thinking' 
    // updates the ID automatically if match fails. To make it smooth, we update the placeholder message:
    // To match easily, we patch the *last* message in the store on chunk event if query_id is not found!
    socket.off('thinking');
    socket.on('thinking', (data) => {
      set(state => {
        const msgs = [...state.messages];
        const last = msgs[msgs.length - 1];
        if (last && last.role === 'assistant') {
          last.id = data.query_id;
          last.isThinking = true;
        }
        return { messages: msgs };
      });
    });

    socket.off('chunk');
    socket.on('chunk', (data: { query_id: string; token: string }) => {
      set(state => {
        const msgs = [...state.messages];
        const index = msgs.findIndex(m => m.id === data.query_id);
        if (index === -1) {
          // If query_id was not set by thinking, replace the last assistant message id
          const last = msgs[msgs.length - 1];
          if (last && last.role === 'assistant') {
            last.id = data.query_id;
            last.content = data.token;
            last.isThinking = false;
            last.isStreaming = true;
          }
        } else {
          msgs[index].content += data.token;
          msgs[index].isThinking = false;
          msgs[index].isStreaming = true;
        }
        return { messages: msgs, isStreamingActive: true };
      });
    });
  },

  submitFeedback: (queryId: string, rating: 1 | -1, category?: string, comment?: string) => {
    const { socket, messages } = get();
    if (!socket) return;
    
    // Update local state rating immediately
    set({
      messages: messages.map(msg => 
        msg.id === queryId 
          ? { ...msg, feedback: rating, feedbackCategory: category, feedbackText: comment } 
          : msg
      )
    });

    // Emit feedback to save in DB
    socket.emit('feedback', {
      query_id: queryId,
      rating,
      category,
      text: comment
    });
  },

  uploadFile: async (file: File) => {
    const { user, token } = get();
    if (!user) return;

    set({ isUploading: true, uploadProgress: 10 });
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('tenant_id', user.tenantId);

    try {
      // Simulate visual drop progress bar
      const interval = setInterval(() => {
        set(state => {
          if (state.uploadProgress >= 90) {
            clearInterval(interval);
            return { uploadProgress: 90 };
          }
          return { uploadProgress: state.uploadProgress + 20 };
        });
      }, 100);

      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`${BACKEND_URL}/api/upload`, {
        method: 'POST',
        headers,
        body: formData
      });
      
      clearInterval(interval);
      set({ uploadProgress: 100 });
      
      if (!res.ok) {
        throw new Error('Upload failed');
      }

      setTimeout(() => {
        set({ isUploading: false, uploadProgress: 0 });
        get().fetchDocuments();
      }, 500);
      
    } catch (err) {
      console.error(err);
      set({ isUploading: false, uploadProgress: 0 });
      alert('Error uploading document. Ensure FastAPI server is running.');
    }
  },

  fetchDocuments: async () => {
    const { user, token } = get();
    if (!user) return;

    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${BACKEND_URL}/api/upload/list?tenant_id=${user.tenantId}`, {
        headers
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          set({ documents: data.documents });
        }
      }
    } catch (err) {
      console.warn('FastAPI server offline. Failed to fetch documents.');
      set({ documents: [] });
    }
  },

  downloadDocument: async (docId: string, filename: string) => {
    const { token } = get();
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${BACKEND_URL}/api/upload/file/${docId}`, {
        headers
      });
      if (!res.ok) {
        throw new Error('Failed to retrieve file from server');
      }
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      
      // Determine if we should open PDF in a new tab or trigger direct download
      const ext = filename.toLowerCase().split('.').pop();
      if (ext === 'pdf') {
        window.open(url, '_blank');
      } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading/reading document:', err);
      // For sandbox environment fallback: show a mock message
      alert(`FastAPI server offline or file not found. In a live system, this would open/download: ${filename}`);
    }
  },

  deleteDocument: async (docId: string) => {
    const { token } = get();
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${BACKEND_URL}/api/upload/delete/${docId}`, {
        method: 'DELETE',
        headers
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Failed to delete document from server');
      }
      // Refresh documents
      await get().fetchDocuments();
    } catch (err: any) {
      console.error('Error deleting document:', err);
      alert(`Error deleting document: ${err.message || err}`);
    }
  },

  fetchAnalytics: async () => {
    const { user, token, dateRange } = get();
    if (!user) return;

    set({ analyticsLoading: true });
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${BACKEND_URL}/api/analytics?tenant_id=${user.tenantId}&range_days=${dateRange}`, {
        headers
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          set({ analytics: data, analyticsLoading: false });
          return;
        }
      }
      throw new Error();
    } catch (err) {
      console.warn('FastAPI offline. Generating offline dashboard telemetry.');
      
      // Seed rich mock telemetry data if offline
      setTimeout(() => {
        set({
          analytics: {
            metrics: {
              total_queries: 142,
              success_rate: 84,
              policy_gaps_rate: 16,
              most_active_day: 'Wednesday'
            },
            top_questions: [
              { question: 'How many sick days do I get?', count: 32 },
              { question: 'What is the work from home policy?', count: 28 },
              { question: 'What is the maternity leave policy?', count: 21 },
              { question: 'What is the health insurance coverage?', count: 18 },
              { question: 'When do I get paid?', count: 12 },
              { question: 'How do I claim expense reimbursement?', count: 9 },
              { question: 'Can I pet dogs in the office?', count: 8 },
              { question: 'What is our corporate dress code?', count: 6 },
              { question: 'How long is probation?', count: 5 },
              { question: 'What is the retirement plan?', count: 3 }
            ],
            policy_gaps: [
              { id: 'g1', question: 'How do I claim travel expense?', category: 'incomplete', feedback: 'No travel claim docs uploaded.', timestamp: '2026-05-20T08:00:00' },
              { id: 'g2', question: 'Can I pet dogs in the office?', category: 'not_relevant', feedback: 'We should add office rules.', timestamp: '2026-05-19T09:15:00' },
              { id: 'g3', question: 'Do we have a cycle to work scheme?', category: 'not_covered', timestamp: '2026-05-18T16:40:00' },
              { id: 'g4', question: 'What are the rules on dental implants coverage?', category: 'wrong_answer', feedback: 'Standard health plan is unclear on detail.', timestamp: '2026-05-17T11:05:00' },
              { id: 'g5', question: 'Where is the corporate policy on AI tools usage?', category: 'not_covered', timestamp: '2026-05-16T14:15:00' }
            ],
            feedback_distribution: { positive: 88, negative: 12 }
          },
          analyticsLoading: false
        });
      }, 400);
    }
  },

  setDateRange: (range) => {
    set({ dateRange: range });
    get().fetchAnalytics();
  },

  fetchDemographics: async () => {
    const { user, token } = get();
    if (!user) return;

    set({ demographicsLoading: true });
    try {
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${BACKEND_URL}/api/analytics/demographics?tenant_id=${user.tenantId}`, {
        headers
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success || data.metrics) {
          set({ demographics: data, demographicsLoading: false });
          return;
        }
      }
      throw new Error();
    } catch (err) {
      console.warn('FastAPI offline. Generating offline demographics telemetry.');
      setTimeout(() => {
        set({
          demographics: {
            metrics: {
              total_employees: 1470,
              attrition_rate: 16.1,
              average_age: 36.9,
              average_tenure: 7.0
            },
            department_distribution: [
              { department: 'Research & Development', count: 961, attrition: 133, attrition_rate: 13.8 },
              { department: 'Sales', count: 446, attrition: 92, attrition_rate: 20.6 },
              { department: 'Human Resources', count: 63, attrition: 12, attrition_rate: 19.0 }
            ],
            satisfaction_indices: {
              job_satisfaction: 2.73,
              environment_satisfaction: 2.72,
              relationship_satisfaction: 2.71,
              work_life_balance: 2.76
            },
            compensation_trends: [
              {
                department: 'Research & Development',
                avg_income: 6281,
                slabs: { 'Upto 5k': 380, '5k-10k': 324, '10k-15k': 122, '15k+': 135 }
              },
              {
                department: 'Sales',
                avg_income: 6959,
                slabs: { 'Upto 5k': 158, '5k-10k': 132, '10k-15k': 74, '15k+': 82 }
              },
              {
                department: 'Human Resources',
                avg_income: 6655,
                slabs: { 'Upto 5k': 25, '5k-10k': 18, '10k-15k': 12, '15k+': 8 }
              }
            ],
            attrition_by_overtime: [
              { category: 'Overtime Required', total: 416, attrition: 127, rate: 30.5 },
              { category: 'No Overtime', total: 1054, attrition: 110, rate: 10.4 }
            ]
          },
          demographicsLoading: false
        });
      }, 400);
    }
  }
}));
