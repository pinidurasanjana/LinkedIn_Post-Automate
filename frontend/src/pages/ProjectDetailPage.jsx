import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { projectsAPI, postsAPI, generateAPI } from '../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  RiArrowLeftLine, RiMagicLine, RiCheckLine, RiCloseLine,
  RiDeleteBinLine, RiRefreshLine, RiImageLine, RiCalendarLine,
} from 'react-icons/ri';
import './Pages.css';

const POST_TYPES = ['milestone', 'tutorial', 'reflection', 'summary', 'announcement', 'tip'];

const ProjectDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [showGenModal, setShowGenModal] = useState(false);
  const [genForm, setGenForm] = useState({ count: 1, postType: 'milestone' });
  const [editingPost, setEditingPost] = useState(null);
  const [editText, setEditText] = useState('');
  const [langView, setLangView] = useState({});

  const toggleLang = (postId) =>
    setLangView((prev) => ({ ...prev, [postId]: prev[postId] === 'si' ? 'en' : 'si' }));

  const fetchData = useCallback(async () => {
    try {
      const [projectRes, postsRes, statsRes] = await Promise.all([
        projectsAPI.getOne(id),
        postsAPI.getByProject(id),
        projectsAPI.getStats(id),
      ]);
      setProject(projectRes.data.data);
      setPosts(postsRes.data.data);
      setStats(statsRes.data.data);
    } catch {
      toast.error('Failed to load project');
      navigate('/projects');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const { data } = await generateAPI.generatePosts({ projectId: id, ...genForm, count: parseInt(genForm.count) });
      setPosts((prev) => [...prev, ...data.data]);
      setStats((prev) => prev ? { ...prev, total: prev.total + data.data.length, pending: prev.pending + data.data.length } : prev);
      toast.success(`${data.data.length} post(s) generated!`);
      setShowGenModal(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleApprove = async (postId) => {
    try {
      const { data } = await postsAPI.approve(postId);
      setPosts((prev) => prev.map((p) => p._id === postId ? data.data : p));
      toast.success('Post approved!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve');
    }
  };

  const handleReject = async (postId) => {
    const reason = window.prompt('Reason for rejection (optional):');
    if (reason === null) return;
    try {
      const { data } = await postsAPI.reject(postId, reason);
      setPosts((prev) => prev.map((p) => p._id === postId ? data.data : p));
      toast.success('Post rejected');
    } catch {
      toast.error('Failed to reject post');
    }
  };

  const handleRegenerate = async (postId) => {
    try {
      const { data } = await generateAPI.regeneratePost(postId);
      setPosts((prev) => prev.map((p) => p._id === postId ? data.data : p));
      toast.success('Post regenerated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Regeneration failed');
    }
  };

  const handleDelete = async (postId) => {
    if (!window.confirm('Delete this post permanently?')) return;
    try {
      await postsAPI.delete(postId);
      setPosts((prev) => prev.filter((p) => p._id !== postId));
      toast.success('Post deleted');
    } catch {
      toast.error('Failed to delete post');
    }
  };

  const handleSaveEdit = async (postId) => {
    try {
      const { data } = await postsAPI.update(postId, { contentText: editText });
      setPosts((prev) => prev.map((p) => p._id === postId ? data.data : p));
      setEditingPost(null);
      toast.success('Post updated!');
    } catch {
      toast.error('Failed to update post');
    }
  };

  const filteredPosts = posts.filter((p) => activeTab === 'all' || p.status === activeTab);

  if (loading) return <div className="loading-container"><div className="loading-spinner" /></div>;
  if (!project) return null;

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <button className="btn btn-ghost" onClick={() => navigate('/projects')} style={{ marginBottom: '0.5rem', padding: '0.35rem 0' }}>
            <RiArrowLeftLine /> Back to Projects
          </button>
          <h1 className="page-title">{project.name}</h1>
          <p className="page-subtitle">
            {project.tone} · {project.audienceLevel} audience · Every {project.postingIntervalDays} day(s)
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowGenModal(true)}>
          <RiMagicLine /> Generate Posts
        </button>
      </div>

      {/* Stats row */}
      {stats && (
        <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
          {[
            { label: 'Total Generated', value: stats.total, color: 'var(--primary)' },
            { label: 'Pending', value: stats.pending, color: 'var(--pending)' },
            { label: 'Approved', value: stats.approved, color: 'var(--success)' },
            { label: 'Rejected', value: stats.rejected, color: 'var(--danger)' },
          ].map(({ label, value, color }) => (
            <div key={label} className="stat-card" style={{ padding: '1rem' }}>
              <div className="stat-value" style={{ color, fontSize: '1.5rem' }}>{value}</div>
              <div className="stat-label">{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Project description */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ fontWeight: 600, marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>PROJECT DESCRIPTION</h3>
        <p style={{ fontSize: '0.9rem', lineHeight: 1.7, color: 'var(--text-primary)' }}>{project.description}</p>
        {project.nextScheduledDate && (
          <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <RiCalendarLine /> Next scheduled: {format(new Date(project.nextScheduledDate), 'MMM d, yyyy')}
          </div>
        )}
      </div>

      {/* Posts section */}
      <div>
        <div className="tabs">
          {['all', 'pending', 'approved', 'rejected', 'published'].map((tab) => (
            <button
              key={tab}
              className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {stats && tab !== 'all' && (
                <span style={{ marginLeft: '0.35rem', fontSize: '0.7rem', opacity: 0.7 }}>
                  ({stats[tab] || 0})
                </span>
              )}
            </button>
          ))}
        </div>

        {filteredPosts.length === 0 ? (
          <div className="empty-state card">
            <h3>No {activeTab === 'all' ? '' : activeTab} posts yet</h3>
            {activeTab === 'all' && (
              <p>Click "Generate Posts" to create your first AI-powered LinkedIn posts.</p>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {filteredPosts.map((post) => (
              <div key={post._id} className="post-card">
                <div className="post-card-header">
                  <div className="post-card-meta">
                    <span>Post #{post.sequenceNumber}</span>
                    <span>·</span>
                    <span className="badge" style={{ background: 'var(--bg)', color: 'var(--text-secondary)', border: '1px solid var(--border)', textTransform: 'capitalize' }}>
                      {post.postType}
                    </span>
                    {post.scheduledDate && (
                      <>
                        <span>·</span>
                        <span><RiCalendarLine style={{ verticalAlign: 'middle' }} /> {format(new Date(post.scheduledDate), 'MMM d, yyyy')}</span>
                      </>
                    )}
                  </div>
                  <span className={`badge badge-${post.status}`}>{post.status}</span>
                </div>

                {/* Language toggle */}
                {post.sinhalaContent && (
                  <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '0.5rem' }}>
                    <button
                      className={`btn btn-sm ${langView[post._id] !== 'si' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setLangView((p) => ({ ...p, [post._id]: 'en' }))}
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}
                    >
                      English
                    </button>
                    <button
                      className={`btn btn-sm ${langView[post._id] === 'si' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setLangView((p) => ({ ...p, [post._id]: 'si' }))}
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}
                    >
                      සිංහල
                    </button>
                  </div>
                )}

                {/* Content */}
                {editingPost === post._id ? (
                  <div>
                    <textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={8}
                      style={{ width: '100%', padding: '0.75rem', border: '1.5px solid var(--primary)', borderRadius: 'var(--radius-sm)', fontSize: '0.875rem', lineHeight: 1.65, resize: 'vertical', fontFamily: 'inherit' }}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                      <button className="btn btn-primary btn-sm" onClick={() => handleSaveEdit(post._id)}>Save</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => setEditingPost(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <p className="post-content" style={{ whiteSpace: 'pre-wrap' }}>
                    {langView[post._id] === 'si' && post.sinhalaContent ? post.sinhalaContent : post.contentText}
                  </p>
                )}

                {/* Image */}
                {post.imageUrl && (
                  <img src={post.imageUrl} alt="Post visual" className="post-image" />
                )}

                {/* Actions */}
                <div className="post-card-actions">
                  {post.status === 'pending' && (
                    <>
                      <button className="btn btn-success btn-sm" onClick={() => handleApprove(post._id)}>
                        <RiCheckLine /> Approve
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => { setEditingPost(post._id); setEditText(post.contentText); }}>
                        Edit
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => handleRegenerate(post._id)}>
                        <RiRefreshLine /> Regenerate
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => handleReject(post._id)} style={{ color: 'var(--danger)' }}>
                        <RiCloseLine /> Reject
                      </button>
                    </>
                  )}
                  {post.status === 'approved' && (
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => { navigator.clipboard.writeText(langView[post._id] === 'si' && post.sinhalaContent ? post.sinhalaContent : post.contentText); toast.success('Copied to clipboard!'); }}
                    >
                      Copy to Clipboard
                    </button>
                  )}
                  {!project.includeImages && post.status === 'pending' && (
                    <button className="btn btn-ghost btn-sm" onClick={async () => {
                      try {
                        await generateAPI.generateImage({ postId: post._id, imageType: 'dalle' });
                        await fetchData();
                        toast.success('Image generated!');
                      } catch { toast.error('Image generation failed'); }
                    }}>
                      <RiImageLine /> Add Image
                    </button>
                  )}
                  <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(post._id)} style={{ color: 'var(--danger)', marginLeft: 'auto' }}>
                    <RiDeleteBinLine />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Generate Modal */}
      {showGenModal && (
        <div className="modal-overlay" onClick={() => setShowGenModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Generate Posts</h2>
              <button className="modal-close" onClick={() => setShowGenModal(false)}><RiCloseLine /></button>
            </div>

            <div className="form-group">
              <label>Number of posts (1–5)</label>
              <input type="number" min={1} max={5} value={genForm.count}
                onChange={(e) => setGenForm((f) => ({ ...f, count: e.target.value }))} />
            </div>

            <div className="form-group">
              <label>Post Type</label>
              <select value={genForm.postType} onChange={(e) => setGenForm((f) => ({ ...f, postType: e.target.value }))}>
                {POST_TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
            </div>

            <div className="form-actions">
              <button className="btn btn-secondary" onClick={() => setShowGenModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleGenerate} disabled={generating}>
                {generating ? <><span className="spinner-sm" /> Generating...</> : <><RiMagicLine /> Generate</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectDetailPage;
