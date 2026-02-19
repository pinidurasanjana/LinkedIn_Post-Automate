import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { projectsAPI, postsAPI } from '../services/api';
import { format } from 'date-fns';
import {
  RiFolderLine, RiFileListLine, RiCheckLine,
  RiTimeLine, RiAddLine, RiArrowRightSLine,
} from 'react-icons/ri';
import './Pages.css';

const DashboardPage = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({ projects: 0, pending: 0, approved: 0, published: 0 });
  const [recentPosts, setRecentPosts] = useState([]);
  const [recentProjects, setRecentProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [projectsRes, pendingRes, approvedRes, recentProjectsRes] = await Promise.all([
          projectsAPI.getAll({ limit: 100 }),
          postsAPI.getAll({ status: 'pending', limit: 5 }),
          postsAPI.getAll({ status: 'approved', limit: 5 }),
          projectsAPI.getAll({ limit: 4 }),
        ]);

        setStats({
          projects: projectsRes.data.pagination.total,
          pending: pendingRes.data.pagination.total,
          approved: approvedRes.data.pagination.total,
          published: 0,
        });

        // Get recent pending posts
        setRecentPosts(pendingRes.data.data);
        setRecentProjects(recentProjectsRes.data.data);
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.username}! 👋</h1>
          <p className="page-subtitle">Here's what's happening with your LinkedIn content</p>
        </div>
        <Link to="/projects" className="btn btn-primary">
          <RiAddLine /> New Project
        </Link>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <RiFolderLine className="stat-icon" />
          <div className="stat-value">{stats.projects}</div>
          <div className="stat-label">Active Projects</div>
        </div>
        <div className="stat-card">
          <RiTimeLine className="stat-icon" style={{ color: 'var(--pending)' }} />
          <div className="stat-value" style={{ color: 'var(--pending)' }}>{stats.pending}</div>
          <div className="stat-label">Pending Review</div>
        </div>
        <div className="stat-card">
          <RiCheckLine className="stat-icon" style={{ color: 'var(--success)' }} />
          <div className="stat-value" style={{ color: 'var(--success)' }}>{stats.approved}</div>
          <div className="stat-label">Approved Posts</div>
        </div>
        <div className="stat-card">
          <RiFileListLine className="stat-icon" style={{ color: 'var(--secondary)' }} />
          <div className="stat-value">{stats.projects > 0 ? stats.pending + stats.approved : 0}</div>
          <div className="stat-label">Total Drafts</div>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Recent Projects */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 style={{ fontWeight: 600, fontSize: '1rem' }}>Recent Projects</h2>
            <Link to="/projects" className="btn btn-ghost btn-sm" style={{ color: 'var(--primary)' }}>
              View all <RiArrowRightSLine />
            </Link>
          </div>

          {recentProjects.length === 0 ? (
            <div className="empty-state" style={{ padding: '1.5rem 0' }}>
              <p>No projects yet.</p>
              <Link to="/projects" className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }}>
                Create your first project
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {recentProjects.map((project) => (
                <Link
                  key={project._id}
                  to={`/projects/${project._id}`}
                  style={{ textDecoration: 'none' }}
                >
                  <div className="dashboard-project-item">
                    <div className="project-dot" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)' }} className="truncate">
                        {project.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {project.totalPostsGenerated} posts generated · Every {project.postingIntervalDays} day(s)
                      </div>
                    </div>
                    <span className={`badge badge-${project.isActive ? 'approved' : 'rejected'}`}>
                      {project.isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Posts Pending Review */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 style={{ fontWeight: 600, fontSize: '1rem' }}>Posts Pending Review</h2>
            <Link to="/posts?status=pending" className="btn btn-ghost btn-sm" style={{ color: 'var(--primary)' }}>
              View all <RiArrowRightSLine />
            </Link>
          </div>

          {recentPosts.length === 0 ? (
            <div className="empty-state" style={{ padding: '1.5rem 0' }}>
              <p>No posts pending review.</p>
              <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>Generate posts from a project to get started.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {recentPosts.map((post) => (
                <div key={post._id} className="dashboard-post-item">
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                        {post.projectId?.name || 'Project'} · Post #{post.sequenceNumber}
                      </div>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-primary)', lineHeight: 1.5 }}
                        className="truncate">
                        {post.contentText?.substring(0, 100)}...
                      </p>
                    </div>
                    <span className="badge badge-pending">Pending</span>
                  </div>
                  {post.scheduledDate && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.4rem' }}>
                      Scheduled: {format(new Date(post.scheduledDate), 'MMM d, yyyy')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
