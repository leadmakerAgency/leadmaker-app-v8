import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './services/supabase';
import { api } from './services/api';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { CsvUpload } from './pages/CsvUpload';
import { Distribution } from './pages/Distribution';
import { AdminAgents } from './pages/AdminAgents';
import { QualityControl } from './pages/QualityControl';
import { User } from './types';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    const initAuth = async () => {
      try {
        // Validate environment variables are present
        // @ts-ignore
        if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
          throw new Error(
            'Missing Supabase environment variables. ' +
            'Check deployment configuration in Vercel/Netlify.'
          );
        }

        // Check active session
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session?.user) {
          await hydrateUser(session.user.id, session.user.email || '');
        } else {
          setLoading(false);
        }
      } catch (e) {
        console.error('Auth initialization failed:', e);
        setConfigError(e instanceof Error ? e.message : 'Configuration error');
        setLoading(false);
      }
    };

    initAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          await hydrateUser(session.user.id, session.user.email || '');
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const hydrateUser = async (id: string, email: string) => {
    try {
      const { role, fullName } = await api.getUserRole(id);
      setUser({ id, email, fullName, role });
    } catch (e) {
      console.error('Failed to load user role:', e);
      // If role fetch fails, sign out to prevent broken state
      await supabase.auth.signOut();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  // FIX 1: Change parameter name from loggedInUser to match Login component
  const handleLogin = (user: User) => {
    setUser(user);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  // Show configuration error with helpful instructions
  if (configError) {
    return (
      <div style={{ 
        padding: '40px', 
        fontFamily: 'system-ui', 
        maxWidth: '600px', 
        margin: '100px auto',
        background: '#fee',
        border: '2px solid #c00',
        borderRadius: '8px'
      }}>
        <h2 style={{ color: '#c00', marginTop: 0 }}>⚠️ Configuration Error</h2>
        <p><strong>{configError}</strong></p>
        <hr style={{ margin: '20px 0', borderColor: '#fcc' }} />
        <h3 style={{ marginBottom: '10px' }}>Deployment Checklist:</h3>
        <ol style={{ lineHeight: '1.8' }}>
          <li>Go to <strong>Vercel</strong> or <strong>Netlify</strong> Dashboard</li>
          <li>Select your project</li>
          <li>Navigate to <strong>Settings</strong> → <strong>Environment Variables</strong></li>
          <li>Add these two variables:
            <ul style={{ marginTop: '8px' }}>
              <li><code style={{ background: '#fff', padding: '2px 6px', borderRadius: '3px' }}>VITE_SUPABASE_URL</code> = your Supabase project URL</li>
              <li><code style={{ background: '#fff', padding: '2px 6px', borderRadius: '3px' }}>VITE_SUPABASE_ANON_KEY</code> = your Supabase anon key</li>
            </ul>
          </li>
          <li>Select <strong>All Environments</strong> (Production, Preview, Development)</li>
          <li>Click <strong>Save</strong> for each variable</li>
          <li>Go to <strong>Deployments</strong> → Latest deployment → <strong>Redeploy</strong></li>
          <li><strong>Important:</strong> Uncheck "Use existing Build Cache"</li>
          <li>Wait for build to complete (1-3 minutes)</li>
        </ol>
        <p style={{ 
          background: '#ffc', 
          padding: '12px', 
          borderRadius: '4px', 
          fontSize: '14px',
          marginTop: '20px'
        }}>
          <strong>Note:</strong> Environment variables are injected at <em>build time</em>, 
          so a fresh build without cache is required after adding them.
        </p>
      </div>
    );
  }

  // Show loading spinner
  if (loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: '#0f172a',
        color: '#fff',
        fontFamily: 'system-ui'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '48px',
            height: '48px',
            border: '4px solid #334155',
            borderTop: '4px solid #3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 20px'
          }} />
          <p>Loading...</p>
          <style>{`
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>
    );
  }

  // Show login page if not authenticated
  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  // Show admin dashboard for authenticated users
  // FIX 2: Add children prop to Route element wrapper
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Layout user={user} onLogout={handleLogout} />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard user={user} />} />
          <Route path="csv-upload" element={<CsvUpload adminId={user.id} />} />
          <Route path="distribution" element={<Distribution />} />
          <Route path="admin-agents" element={<AdminAgents />} />
          <Route path="quality-control" element={<QualityControl />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </Router>
  );
};

export default App;
