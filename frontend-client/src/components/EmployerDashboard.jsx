import React, { useState, useEffect } from 'react';

const SPRING_API = 'http://localhost:8081';

export default function EmployerDashboard({ token, username }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('jobs'); // 'jobs', 'post'
  const [selectedJobForApplicants, setSelectedJobForApplicants] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [applicantsLoading, setApplicantsLoading] = useState(false);

  // New Job form state
  const [jobForm, setJobForm] = useState({
    title: '',
    company: '',
    location: '',
    salaryRange: '',
    jobType: 'Remote',
    skills: '',
    description: '',
    skillsRequiredRaw: '', // comma separated input
    interestsTagsRaw: ''   // comma separated input
  });
  const [formSuccess, setFormSuccess] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchMyJobs();
  }, []);

  const fetchMyJobs = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${SPRING_API}/api/jobs`);
      const data = await response.json();
      // Filter jobs posted by this employer (client-side filtering for simplicity)
      // We check the username matches
      const myJobs = data.filter(job => job.postedBy.username === username);
      setJobs(myJobs);
    } catch (e) {
      console.error("Failed to load jobs", e);
    } finally {
      setLoading(false);
    }
  };

  const handleFormChange = (e) => {
    setJobForm({
      ...jobForm,
      [e.target.name]: e.target.value
    });
    setFormError('');
  };

  const handlePostJob = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormSuccess('');
    setFormError('');

    // Parse comma separated tags to arrays
    const skillsRequired = jobForm.skillsRequiredRaw
      ? jobForm.skillsRequiredRaw.split(',').map(s => s.trim()).filter(Boolean)
      : [];
    const interestsTags = jobForm.interestsTagsRaw
      ? jobForm.interestsTagsRaw.split(',').map(t => t.trim()).filter(Boolean)
      : [];

    const payload = {
      title: jobForm.title,
      company: jobForm.company,
      location: jobForm.location,
      salaryRange: jobForm.salaryRange,
      jobType: jobForm.jobType,
      skills: jobForm.skills,
      description: jobForm.description,
      skillsRequired,
      interestsTags
    };

    try {
      const response = await fetch(`${SPRING_API}/api/jobs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to post job.");
      }

      setFormSuccess("Job posted successfully and synchronized to vector search DB!");
      setJobForm({
        title: '',
        company: '',
        location: '',
        salaryRange: '',
        jobType: 'Remote',
        skills: '',
        description: '',
        skillsRequiredRaw: '',
        interestsTagsRaw: ''
      });
      fetchMyJobs();
      setActiveTab('jobs');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const viewApplicants = async (job) => {
    setSelectedJobForApplicants(job);
    setApplicantsLoading(true);
    try {
      const response = await fetch(`${SPRING_API}/api/applications/job/${job.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setApplicants(data);
    } catch (e) {
      console.error("Failed to load applicants", e);
    } finally {
      setApplicantsLoading(false);
    }
  };

  const updateStatus = async (appId, newStatus) => {
    try {
      const response = await fetch(`${SPRING_API}/api/applications/${appId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to update status");
      }

      // Update state
      setApplicants(prev => prev.map(app => app.id === appId ? { ...app, status: newStatus } : app));
    } catch (e) {
      alert("Error updating status: " + e.message);
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 2rem' }}>
      
      {/* Tabs */}
      <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid var(--panel-border)', marginBottom: '2rem' }}>
        <button
          onClick={() => { setActiveTab('jobs'); setSelectedJobForApplicants(null); }}
          className="btn"
          style={{
            background: 'none',
            border: 'none',
            color: activeTab === 'jobs' ? 'var(--primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'jobs' ? '2px solid var(--primary)' : 'none',
            borderRadius: 0,
            padding: '1rem'
          }}
        >
          My Posted Jobs ({jobs.length})
        </button>
        <button
          onClick={() => setActiveTab('post')}
          className="btn"
          style={{
            background: 'none',
            border: 'none',
            color: activeTab === 'post' ? 'var(--primary)' : 'var(--text-muted)',
            borderBottom: activeTab === 'post' ? '2px solid var(--primary)' : 'none',
            borderRadius: 0,
            padding: '1rem'
          }}
        >
          Post a Job
        </button>
      </div>

      {activeTab === 'jobs' ? (
        <div className="grid-cols-layout">
          
          {/* Left panel - Jobs list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>Managed Postings</h3>
            
            {loading ? (
              <p style={{ color: 'var(--text-muted)' }}>Loading jobs...</p>
            ) : jobs.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No jobs posted yet. Click "Post a Job" to get started.</p>
            ) : (
              jobs.map(job => (
                <div
                  key={job.id}
                  className="glass-panel"
                  style={{
                    padding: '1.5rem',
                    cursor: 'pointer',
                    borderLeft: selectedJobForApplicants?.id === job.id ? '4px solid var(--primary)' : '1px solid var(--panel-border)',
                    boxShadow: selectedJobForApplicants?.id === job.id ? '0 0 15px rgba(138, 75, 243, 0.2)' : 'none'
                  }}
                  onClick={() => viewApplicants(job)}
                >
                  <h4 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{job.title}</h4>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{job.company} • {job.location}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                    <span className="badge badge-fulltime" style={{ fontSize: '0.75rem' }}>{job.jobType}</span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--primary-hover)', fontWeight: 600 }}>
                      View Applicants &rarr;
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Right panel - Applicants list */}
          <div className="glass-panel" style={{ padding: '2rem', minHeight: '400px' }}>
            {selectedJobForApplicants ? (
              <div>
                <div style={{ marginBottom: '1.5rem' }}>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Applicants for: {selectedJobForApplicants.title}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{selectedJobForApplicants.company} • {selectedJobForApplicants.location}</p>
                </div>

                <hr style={{ borderColor: 'var(--panel-border)', marginBottom: '1.5rem' }} />

                {applicantsLoading ? (
                  <p style={{ color: 'var(--text-muted)' }}>Loading applications...</p>
                ) : applicants.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '3rem' }}>No candidates have applied to this position yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    {applicants.map(app => (
                      <div key={app.id} style={{ border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', background: 'rgba(0,0,0,0.1)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'start' }}>
                          <div>
                            <h4 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{app.applicant.username}</h4>
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{app.applicant.email}</p>
                          </div>
                          <span className="badge" style={{
                            background: app.status === 'ACCEPTED' || app.status === 'OFFERED' ? 'rgba(16, 185, 129, 0.15)' :
                                        app.status === 'REJECTED' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                            color: app.status === 'ACCEPTED' || app.status === 'OFFERED' ? 'var(--secondary)' :
                                   app.status === 'REJECTED' ? 'var(--danger)' : 'var(--info)'
                          }}>
                            {app.status}
                          </span>
                        </div>

                        <div>
                          <a href={app.resumeUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ display: 'inline-flex', padding: '0.4rem 0.8rem', fontSize: '0.85rem', textDecoration: 'none', borderRadius: '8px' }}>
                            📄 View Resume / Portfolio
                          </a>
                        </div>

                        <div>
                          <strong>Cover Letter:</strong>
                          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem', whiteSpace: 'pre-wrap' }}>
                            {app.coverLetter || 'No cover letter provided.'}
                          </p>
                        </div>

                        {/* Status update actions */}
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem', borderTop: '1px solid var(--panel-border)', paddingTop: '1rem' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', width: '100%', marginBottom: '0.25rem' }}>Update status:</span>
                          <button onClick={() => updateStatus(app.id, 'REVIEWING')} className="btn" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(255,255,255,0.05)', color: 'var(--text-main)' }}>
                            Reviewing
                          </button>
                          <button onClick={() => updateStatus(app.id, 'INTERVIEWING')} className="btn" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(59, 130, 246, 0.1)', color: '#60a5fa' }}>
                            Interview
                          </button>
                          <button onClick={() => updateStatus(app.id, 'OFFERED')} className="btn" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(16, 185, 129, 0.1)', color: '#34d399' }}>
                            Offer
                          </button>
                          <button onClick={() => updateStatus(app.id, 'REJECTED')} className="btn" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(239, 68, 68, 0.1)', color: '#f87171' }}>
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', textAlign: 'center', padding: '3rem' }}>
                <span style={{ fontSize: '3rem', marginBottom: '1rem' }}>💼</span>
                <h4>No Job Selected</h4>
                <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>Select a job listing from the left panel to review its candidate submissions.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Create Job Posting View */
        <div className="glass-panel animate-fade-in" style={{ padding: '2.5rem', maxWidth: '800px', margin: '0 auto 3rem auto' }}>
          <h3 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '1.5rem' }}>Post a New Job Opportunity</h3>

          {formSuccess && (
            <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--secondary)', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '0.75rem 1rem', borderRadius: '12px', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              {formSuccess}
            </div>
          )}
          {formError && (
            <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '0.75rem 1rem', borderRadius: '12px', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              {formError}
            </div>
          )}

          <form onSubmit={handlePostJob} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Job Title</label>
                <input type="text" name="title" required placeholder="e.g. Lead React Developer" value={jobForm.title} onChange={handleFormChange} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Company Name</label>
                <input type="text" name="company" required placeholder="e.g. TechCorp" value={jobForm.company} onChange={handleFormChange} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Location</label>
                <input type="text" name="location" required placeholder="e.g. San Francisco, CA" value={jobForm.location} onChange={handleFormChange} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Job Type</label>
                <select name="jobType" value={jobForm.jobType} onChange={handleFormChange} style={{ cursor: 'pointer' }}>
                  <option value="Remote">Remote</option>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Contract">Contract</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Salary Range</label>
                <input type="text" name="salaryRange" placeholder="e.g. $120k - $150k" value={jobForm.salaryRange} onChange={handleFormChange} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Core Skills (SQL filtering - Comma separated)</label>
                <input type="text" name="skills" required placeholder="e.g. React, JavaScript, Node.js" value={jobForm.skills} onChange={handleFormChange} />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Job Description (Sourced from MongoDB - Markdown/Rich text supported)</label>
              <textarea name="description" required rows="6" placeholder="Provide a detailed description of the role, team, and benefits..." value={jobForm.description} onChange={handleFormChange}></textarea>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Semantic Skills Tags (Comma separated)</label>
                <input type="text" name="skillsRequiredRaw" placeholder="e.g. react, hooks, web sockets" value={jobForm.skillsRequiredRaw} onChange={handleFormChange} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-muted)' }}>Semantic Interest Tags (Comma separated)</label>
                <input type="text" name="interestsTagsRaw" placeholder="e.g. frontend, startup, software" value={jobForm.interestsTagsRaw} onChange={handleFormChange} />
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={submitting} style={{ width: '200px', alignSelf: 'end', marginTop: '1rem' }}>
              {submitting ? 'Posting...' : 'Publish Job'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
