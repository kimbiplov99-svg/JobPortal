import React, { useState, useEffect } from 'react';

const SPRING_API = 'http://localhost:8081';
const PYTHON_API = 'http://localhost:8000';

export default function SeekerDashboard({ token }) {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSemantic, setIsSemantic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('browse'); // 'browse', 'applications'
  
  // Apply form state
  const [resumeUrl, setResumeUrl] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [applySuccess, setApplySuccess] = useState('');
  const [applyError, setApplyError] = useState('');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    fetchJobs();
    fetchMyApplications();
  }, []);

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${SPRING_API}/api/jobs`);
      const data = await response.json();
      setJobs(data.map(j => ({ ...j, similarity: null })));
    } catch (e) {
      console.error("Failed to fetch jobs", e);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyApplications = async () => {
    try {
      const response = await fetch(`${SPRING_API}/api/applications/my`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setApplications(data);
    } catch (e) {
      console.error("Failed to fetch applications", e);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setIsSemantic(false);
      fetchJobs();
      return;
    }

    setLoading(true);
    setIsSemantic(true);
    try {
      // Direct call to Python Semantic Search endpoint
      const response = await fetch(`${PYTHON_API}/api/python/jobs/search?q=${encodeURIComponent(searchQuery)}`);
      const matchedJobs = await response.json();

      if (matchedJobs.length === 0) {
        setJobs([]);
        setLoading(false);
        return;
      }

      // Collect job ids
      const ids = matchedJobs.map(item => item.job_id);

      // Hydrate from PostgreSQL database using Spring Boot batch endpoint
      const sqlResponse = await fetch(`${SPRING_API}/api/jobs/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ids)
      });
      const sqlJobs = await sqlResponse.json();

      // Merge results to display similarity score
      const merged = matchedJobs.map(match => {
        const matchingSqlJob = sqlJobs.find(sj => sj.id === match.job_id);
        if (matchingSqlJob) {
          return {
            ...matchingSqlJob,
            similarity: match.similarity,
            skillsRequired: match.skills_required,
            interestsTags: match.interests_tags
          };
        }
        return null;
      }).filter(Boolean);

      setJobs(merged);
    } catch (e) {
      console.error("Search failed", e);
      setIsSemantic(false);
      fetchJobs();
    } finally {
      setLoading(false);
    }
  };

  const openJobDetails = async (jobId) => {
    setDetailLoading(true);
    setApplySuccess('');
    setApplyError('');
    try {
      const response = await fetch(`${SPRING_API}/api/jobs/${jobId}`);
      const data = await response.json();
      setSelectedJob(data);
    } catch (e) {
      console.error("Failed to load details", e);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    setApplying(true);
    setApplySuccess('');
    setApplyError('');

    try {
      const response = await fetch(`${SPRING_API}/api/applications/job/${selectedJob.id}/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ resumeUrl, coverLetter })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to submit application");
      }

      setApplySuccess("Application submitted successfully!");
      setResumeUrl('');
      setCoverLetter('');
      fetchMyApplications();
    } catch (err) {
      setApplyError(err.message);
    } finally {
      setApplying(false);
    }
  };

  const getTimelineStepClass = (status, currentStatus) => {
    const stepsOrder = ["APPLIED", "REVIEWING", "INTERVIEWING", "OFFERED", "REJECTED"];
    const currentIdx = stepsOrder.indexOf(currentStatus);
    const stepIdx = stepsOrder.indexOf(status);

    if (currentStatus === "REJECTED" && status === "OFFERED") return "timeline-step"; // hide offered on reject
    if (currentStatus === "REJECTED" && status === "REJECTED") return "timeline-step active danger";
    if (status === "REJECTED" && currentStatus !== "REJECTED") return "timeline-step"; // hide reject on success

    if (stepIdx < currentIdx) return "timeline-step completed";
    if (stepIdx === currentIdx) return "timeline-step active";
    return "timeline-step";
  };

  const getBadgeClass = (jobType) => {
    const type = (jobType || '').toLowerCase();
    if (type.includes('remote')) return 'badge-remote';
    if (type.includes('hybrid')) return 'badge-hybrid';
    return 'badge-fulltime';
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 2rem' }}>
      
      {/* Tabs */}
      <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid var(--panel-border)', marginBottom: '2rem' }}>
        <button
          onClick={() => setActiveTab('browse')}
          className="btn"
          style={{
            background: 'none',
            border: 'none',
            color: activeTab === 'browse' ? 'var(--primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'browse' ? '2px solid var(--primary)' : 'none',
            borderRadius: 0,
            padding: '1rem'
          }}
        >
          Discover Jobs
        </button>
        <button
          onClick={() => setActiveTab('applications')}
          className="btn"
          style={{
            background: 'none',
            border: 'none',
            color: activeTab === 'applications' ? 'var(--primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'applications' ? '2px solid var(--primary)' : 'none',
            borderRadius: 0,
            padding: '1rem'
          }}
        >
          My Applications ({applications.length})
        </button>
      </div>

      {activeTab === 'browse' ? (
        <div>
          {/* Search */}
          <form onSubmit={handleSearch} className="search-container">
            <div className="search-input-wrapper">
              <input
                type="text"
                placeholder="Try semantic search: 'Remote cloud engineering roles' or 'Software developer for freshers'..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary">
              Search AI
            </button>
          </form>

          {isSemantic && (
            <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'between', alignItems: 'center' }}>
              <p style={{ color: 'var(--secondary)', fontWeight: 600, fontSize: '0.9rem' }}>
                ✨ Sorted by AI Vector Relevance
              </p>
              <span
                onClick={() => {
                  setSearchQuery('');
                  setIsSemantic(false);
                  fetchJobs();
                }}
                style={{ color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline', fontSize: '0.9rem', marginLeft: '10px' }}
              >
                Clear Search
              </span>
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', margin: '4rem 0', color: 'var(--text-muted)' }}>Searching jobs...</div>
          ) : jobs.length === 0 ? (
            <div style={{ textAlign: 'center', margin: '4rem 0', color: 'var(--text-muted)' }}>No jobs found. Try adjusting your search query.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '3rem' }}>
              {jobs.map(job => (
                <div key={job.id} className="glass-panel" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                      <span className={`badge ${getBadgeClass(job.jobType)}`}>{job.jobType || 'Full-time'}</span>
                      {job.similarity !== null && (
                        <span className="badge" style={{ background: 'rgba(138, 75, 243, 0.15)', color: 'var(--primary-hover)', border: '1px solid rgba(138, 75, 243, 0.3)' }}>
                          {Math.round(job.similarity * 100)}% match
                        </span>
                      )}
                    </div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '0.75rem' }}>{job.title}</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{job.company} • {job.location}</p>
                  </div>

                  <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                    <strong>Salary:</strong> {job.salaryRange || 'Not disclosed'}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {(job.skills || '').split(',').map((s, idx) => (
                      <span key={idx} style={{ background: 'rgba(255,255,255,0.05)', padding: '0.2rem 0.6rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                        {s.trim()}
                      </span>
                    ))}
                  </div>

                  <button
                    onClick={() => openJobDetails(job.id)}
                    className="btn-secondary"
                    style={{ width: '100%', marginTop: 'auto' }}
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Applications Tracker Tab */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', marginBottom: '3rem' }}>
          {applications.length === 0 ? (
            <div style={{ textAlign: 'center', margin: '4rem 0', color: 'var(--text-muted)' }}>
              You haven't applied to any positions yet.
            </div>
          ) : (
            applications.map(app => (
              <div key={app.id} className="glass-panel" style={{ padding: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
                  <div>
                    <h3 style={{ fontSize: '1.3rem', fontWeight: 700 }}>{app.job.title}</h3>
                    <p style={{ color: 'var(--text-muted)' }}>{app.job.company} • {app.job.location}</p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'end' }}>
                    <span className="badge" style={{
                      background: app.status === 'ACCEPTED' || app.status === 'OFFERED' ? 'rgba(16, 185, 129, 0.15)' :
                                  app.status === 'REJECTED' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                      color: app.status === 'ACCEPTED' || app.status === 'OFFERED' ? 'var(--secondary)' :
                             app.status === 'REJECTED' ? 'var(--danger)' : 'var(--info)'
                    }}>
                      Status: {app.status}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      Applied: {new Date(app.appliedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Timeline Status */}
                <div className="timeline">
                  <div className={getTimelineStepClass("APPLIED", app.status)}>
                    <div className="timeline-node"></div>
                    <span className="timeline-label">Applied</span>
                  </div>
                  <div className={getTimelineStepClass("REVIEWING", app.status)}>
                    <div className="timeline-node"></div>
                    <span className="timeline-label">Reviewing</span>
                  </div>
                  <div className={getTimelineStepClass("INTERVIEWING", app.status)}>
                    <div className="timeline-node"></div>
                    <span className="timeline-label">Interviewing</span>
                  </div>
                  {app.status === "REJECTED" ? (
                    <div className="timeline-step active danger">
                      <div className="timeline-node" style={{ background: 'var(--danger)', borderColor: '#f87171', boxShadow: '0 0 10px var(--danger)' }}></div>
                      <span className="timeline-label" style={{ color: 'var(--danger)' }}>Rejected</span>
                    </div>
                  ) : (
                    <div className={getTimelineStepClass("OFFERED", app.status)}>
                      <div className="timeline-node"></div>
                      <span className="timeline-label">Offered</span>
                    </div>
                  )}
                </div>

                <div style={{ background: 'rgba(0,0,0,0.15)', padding: '1rem', borderRadius: '8px', fontSize: '0.9rem' }}>
                  <strong>Cover Letter: </strong>
                  <p style={{ marginTop: '0.5rem', whiteSpace: 'pre-wrap', color: 'var(--text-muted)' }}>{app.coverLetter || 'No cover letter submitted.'}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Details & Apply Modal */}
      {selectedJob && (
        <div className="modal-overlay" onClick={() => setSelectedJob(null)}>
          <div className="modal-content glass-panel animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1.5rem' }}>
              <div>
                <span className={`badge ${getBadgeClass(selectedJob.jobType)}`}>{selectedJob.jobType}</span>
                <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.5rem' }}>{selectedJob.title}</h2>
                <p style={{ color: 'var(--text-muted)' }}>{selectedJob.company} • {selectedJob.location}</p>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                &times;
              </button>
            </div>

            <hr style={{ borderColor: 'var(--panel-border)', marginBottom: '1.5rem' }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '2rem' }}>
              <div>
                <h4 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Job Description (Sourced from MongoDB)</h4>
                <p style={{ color: 'var(--text-muted)', whiteSpace: 'pre-wrap', fontSize: '0.95rem', lineHeight: '1.6' }}>
                  {selectedJob.description}
                </p>
              </div>

              <div>
                <h4 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Required Skills</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {selectedJob.skillsRequired && selectedJob.skillsRequired.length > 0 ? (
                    selectedJob.skillsRequired.map((skill, index) => (
                      <span key={index} style={{ background: 'rgba(138, 75, 243, 0.1)', color: 'var(--primary-hover)', padding: '0.3rem 0.8rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600 }}>
                        {skill}
                      </span>
                    ))
                  ) : (
                    (selectedJob.skills || '').split(',').map((skill, index) => (
                      <span key={index} style={{ background: 'rgba(138, 75, 243, 0.1)', color: 'var(--primary-hover)', padding: '0.3rem 0.8rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600 }}>
                        {skill.trim()}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {selectedJob.interestsTags && selectedJob.interestsTags.length > 0 && (
                <div>
                  <h4 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Interests & Tags</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {selectedJob.interestsTags.map((tag, index) => (
                      <span key={index} style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--secondary)', padding: '0.3rem 0.8rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600 }}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <hr style={{ borderColor: 'var(--panel-border)', marginBottom: '1.5rem' }} />

            {/* Application Form */}
            <div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem' }}>Submit Application</h3>
              
              {applySuccess && (
                <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--secondary)', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '1rem' }}>
                  {applySuccess}
                </div>
              )}
              {applyError && (
                <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '1rem' }}>
                  {applyError}
                </div>
              )}

              <form onSubmit={handleApply} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                    Resume URL
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="e.g. https://myportfolio.com/my-resume.pdf"
                    value={resumeUrl}
                    onChange={(e) => setResumeUrl(e.target.value)}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>
                    Cover Letter
                  </label>
                  <textarea
                    rows="4"
                    required
                    placeholder="Briefly state why you're a good fit for this role..."
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                  ></textarea>
                </div>

                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'end', marginTop: '0.5rem' }}>
                  <button type="button" className="btn-secondary" onClick={() => setSelectedJob(null)}>
                    Close
                  </button>
                  <button type="submit" className="btn-primary" disabled={applying}>
                    {applying ? 'Submitting...' : 'Apply Now'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
