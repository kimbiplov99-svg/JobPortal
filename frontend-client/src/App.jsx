import React, { useState, useEffect } from 'react';
import AuthView from './components/AuthView';
import SeekerDashboard from './components/SeekerDashboard';
import EmployerDashboard from './components/EmployerDashboard';
import AuditLogsView from './components/AuditLogsView';

export default function App() {
  const [user, setUser] = useState(null);
  const [currentView, setCurrentView] = useState('dashboard'); // 'dashboard', 'logs'

  useEffect(() => {
    const cachedUser = localStorage.getItem('user');
    if (cachedUser) {
      try {
        setUser(JSON.parse(cachedUser));
      } catch (e) {
        localStorage.removeItem('user');
      }
    }
  }, []);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
    setCurrentView('dashboard');
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Navbar */}
      <nav className="navbar glass-panel" style={{ borderRadius: '0 0 16px 16px', borderTop: 'none' }}>
        <div className="nav-logo glow-text">
          <span>🌌</span> JobSphere
        </div>

        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Logged in as: <strong style={{ color: 'var(--text-main)' }}>{user.username}</strong> ({user.role})
            </span>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                onClick={() => setCurrentView('dashboard')}
                className="btn"
                style={{
                  background: currentView === 'dashboard' ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                  padding: '0.5rem 1rem',
                  fontSize: '0.85rem'
                }}
              >
                Dashboard
              </button>
              
              <button
                onClick={() => setCurrentView('logs')}
                className="btn"
                style={{
                  background: currentView === 'logs' ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                  padding: '0.5rem 1rem',
                  fontSize: '0.85rem'
                }}
              >
                🖥️ Audit Logs
              </button>

              <button
                onClick={handleLogout}
                className="btn"
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  color: 'var(--danger)',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  padding: '0.5rem 1rem',
                  fontSize: '0.85rem'
                }}
              >
                Logout
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Main Content Area */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {!user ? (
          <AuthView onLoginSuccess={handleLoginSuccess} />
        ) : (
          <div>
            {currentView === 'logs' ? (
              <AuditLogsView />
            ) : user.role === 'EMPLOYER' ? (
              <EmployerDashboard token={user.accessToken} username={user.username} />
            ) : (
              <SeekerDashboard token={user.accessToken} />
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer style={{
        textAlign: 'center',
        padding: '2rem',
        borderTop: '1px solid var(--panel-border)',
        color: 'var(--text-muted)',
        fontSize: '0.85rem',
        marginTop: '3rem'
      }}>
        JobSphere Job Board © {new Date().getFullYear()} • Powered by Spring Boot, FastAPI, Express, PostgreSQL & MongoDB Atlas
      </footer>
    </div>
  );
}
