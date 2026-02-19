import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { projectsAPI } from '../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  RiAddLine, RiFolderLine, RiEditLine, RiDeleteBinLine,
  RiArrowRightSLine, RiCloseCircleLine,
} from 'react-icons/ri';
import './Pages.css';

const TONE_OPTIONS = ['professional', 'inspirational', 'educational', 'casual', 'corporate', 'technical'];
const AUDIENCE_OPTIONS = ['novice', 'intermediate', 'expert'];
const LENGTH_OPTIONS = ['short', 'medium', 'long'];
const IMAGE_OPTIONS = ['none', 'dalle', 'quickchart'];

const defaultForm = {
  name: '', description: '', tone: 'professional',
  audienceLevel: 'intermediate', postingIntervalDays: 3,
  postLength: 'medium', includeImages: false, imageType: 'none',
  tags: '', milestones: [],
};

const ProjectModal = ({ project, onClose, onSave }) => {
  const [form, setForm] = useState(project ? {
    ...project,
    tags: project.tags?.join(', ') || '',
  } : defaultForm);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.description.trim()) {
      toast.error('Name and description are required');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        ...form,
        postingIntervalDays: parseInt(form.postingIntervalDays),
        tags: form.tags ? form.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      };
      await onSave(payload);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">{project ? 'Edit Project' : 'Create New Project'}</h2>
          <button className="modal-close" onClick={onClose}><RiCloseCircleLine /></button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Project Name *</label>
            <input name="name" value={form.name} onChange={handleChange} placeholder="e.g. My MERN App" required />
          </div>

          <div className="form-group">
            <label>Description *</label>
            <textarea
              name="description" value={form.description} onChange={handleChange} rows={4}
              placeholder="Describe your project, goals, stack, audience, etc." required
            />
            <span className="form-hint">This is used as context for AI post generation.</span>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Tone</label>
              <select name="tone" value={form.tone} onChange={handleChange}>
                {TONE_OPTIONS.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Audience Level</label>
              <select name="audienceLevel" value={form.audienceLevel} onChange={handleChange}>
                {AUDIENCE_OPTIONS.map((a) => <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>)}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Post Interval (days)</label>
              <input type="number" name="postingIntervalDays" min={1} max={30}
                value={form.postingIntervalDays} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Post Length</label>
              <select name="postLength" value={form.postLength} onChange={handleChange}>
                {LENGTH_OPTIONS.map((l) => <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem', display: 'flex' }}>
              <input type="checkbox" name="includeImages" checked={form.includeImages}
                onChange={handleChange} style={{ width: 'auto' }} />
              Include AI-generated images
            </label>
          </div>

          {form.includeImages && (
            <div className="form-group">
              <label>Image Type</label>
              <select name="imageType" value={form.imageType} onChange={handleChange}>
                {IMAGE_OPTIONS.filter((o) => o !== 'none').map((o) => (
                  <option key={o} value={o}>{o === 'dalle' ? 'DALL·E (AI Art)' : 'QuickChart (Charts)'}</option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label>Tags (comma-separated)</label>
            <input name="tags" value={form.tags} onChange={handleChange} placeholder="react, backend, openai" />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <span className="spinner-sm" /> : (project ? 'Save Changes' : 'Create Project')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ProjectsPage = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState(null);

  const fetchProjects = useCallback(async () => {
    try {
      const { data } = await projectsAPI.getAll({ limit: 50 });
      setProjects(data.data);
    } catch {
      toast.error('Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  const handleCreate = async (payload) => {
    const { data } = await projectsAPI.create(payload);
    setProjects((prev) => [data.data, ...prev]);
    toast.success('Project created!');
  };

  const handleUpdate = async (payload) => {
    const { data } = await projectsAPI.update(editingProject._id, payload);
    setProjects((prev) => prev.map((p) => p._id === editingProject._id ? data.data : p));
    toast.success('Project updated!');
  };

  const handleDelete = async (projectId) => {
    if (!window.confirm('Deactivate this project? It will no longer generate new posts.')) return;
    try {
      await projectsAPI.delete(projectId);
      setProjects((prev) => prev.map((p) => p._id === projectId ? { ...p, isActive: false } : p));
      toast.success('Project deactivated');
    } catch {
      toast.error('Failed to deactivate project');
    }
  };

  const openCreate = () => { setEditingProject(null); setShowModal(true); };
  const openEdit = (project) => { setEditingProject(project); setShowModal(true); };

  if (loading) return <div className="loading-container"><div className="loading-spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">Manage your content topics and automation settings</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <RiAddLine /> New Project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="empty-state card">
          <RiFolderLine className="empty-icon" />
          <h3>No projects yet</h3>
          <p>Create your first project to start generating LinkedIn posts automatically.</p>
          <button className="btn btn-primary" style={{ margin: '1rem auto 0' }} onClick={openCreate}>
            <RiAddLine /> Create Project
          </button>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <div key={project._id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div className="flex items-center justify-between">
                <span className={`badge badge-${project.isActive ? 'approved' : 'rejected'}`}>
                  {project.isActive ? 'Active' : 'Paused'}
                </span>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  <button className="btn btn-ghost btn-icon" onClick={() => openEdit(project)} title="Edit">
                    <RiEditLine />
                  </button>
                  {project.isActive && (
                    <button className="btn btn-ghost btn-icon" onClick={() => handleDelete(project._id)} title="Deactivate"
                      style={{ color: 'var(--danger)' }}>
                      <RiDeleteBinLine />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <h3 style={{ fontWeight: 600, marginBottom: '0.35rem' }}>{project.name}</h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {project.description.substring(0, 120)}{project.description.length > 120 ? '...' : ''}
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <span className="badge" style={{ background: 'var(--bg)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                  {project.tone}
                </span>
                <span className="badge" style={{ background: 'var(--bg)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                  {project.audienceLevel}
                </span>
                <span className="badge" style={{ background: 'var(--bg)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>
                  Every {project.postingIntervalDays}d
                </span>
              </div>

              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {project.totalPostsGenerated} posts generated ·{' '}
                Created {format(new Date(project.createdAt), 'MMM d, yyyy')}
              </div>

              <Link to={`/projects/${project._id}`} className="btn btn-secondary" style={{ justifyContent: 'center' }}>
                View Project <RiArrowRightSLine />
              </Link>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <ProjectModal
          project={editingProject}
          onClose={() => setShowModal(false)}
          onSave={editingProject ? handleUpdate : handleCreate}
        />
      )}
    </div>
  );
};

export default ProjectsPage;
