import React, { useState, useEffect } from 'react';

const NODE_API = 'http://localhost:5000';

export default function AuditLogsView() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${NODE_API}/api/node/logs`);
      const data = await response.json();
      setLogs(data);
    } catch (e) {
      console.error("Failed to load logs", e);
    } finally {
      setLoading(false);
    }
  };

  const getEventBadgeColor = (eventType) => {
    switch (eventType) {
      case 'USER_REGISTERED': return '#3b82f6';
      case 'USER_LOGGED_IN': return '#10b981';
      case 'JOB_POSTED': return '#8a4bf3';
      case 'APPLICATION_SUBMITTED': return '#f59e0b';
      case 'STATUS_UPDATED': return '#10b981';
      default: return '#9ca3af';
    }
  };

  return (
    <div className="glass-panel animate-fade-in" style={{ padding: '2rem', margin: '0 2rem 3rem 2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Audit Logs & System Activity</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Chronological system operations recorded in MongoDB Atlas via Node.js Express service.</p>
        </div>
        <button onClick={fetchLogs} className="btn-secondary" disabled={loading}>
          {loading ? 'Refreshing...' : '🔄 Refresh Logs'}
        </button>
      </div>

      <hr style={{ borderColor: 'var(--panel-border)', marginBottom: '1.5rem' }} />

      {loading && logs.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', margin: '3rem 0' }}>Loading logs from server...</p>
      ) : logs.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', margin: '3rem 0' }}>No activity logged yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '600px', overflowY: 'auto', paddingRight: '0.5rem' }}>
          {logs.map((log) => (
            <div
              key={log._id}
              style={{
                background: 'rgba(0,0,0,0.2)',
                border: '1px solid var(--panel-border)',
                borderRadius: '8px',
                padding: '1rem',
                fontFamily: 'monospace',
                fontSize: '0.85rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span style={{ color: 'var(--primary-hover)', fontWeight: 'bold' }}>
                  [{new Date(log.timestamp).toLocaleTimeString()} {new Date(log.timestamp).toLocaleDateString()}]
                </span>
                <span
                  style={{
                    background: getEventBadgeColor(log.event_type) + '15',
                    color: getEventBadgeColor(log.event_type),
                    padding: '0.1rem 0.5rem',
                    borderRadius: '4px',
                    fontWeight: 'bold',
                    fontSize: '0.8rem'
                  }}
                >
                  {log.event_type}
                </span>
              </div>

              <div style={{ color: 'var(--text-main)' }}>
                <strong>ID mapping:</strong> Job: {log.job_id || 'N/A'} | User: {log.applicant_id || 'N/A'}
              </div>

              <div style={{ color: 'var(--text-muted)', background: 'rgba(0,0,0,0.15)', padding: '0.5rem', borderRadius: '4px' }}>
                <strong>Payload details:</strong> {JSON.stringify(log.details)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
