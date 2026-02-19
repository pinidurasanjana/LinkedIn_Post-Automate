import React, { useState, useEffect, useCallback } from 'react';
import { postsAPI } from '../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  RiCheckLine, RiCloseLine, RiDeleteBinLine,
  RiFilterLine, RiCalendarLine,
} from 'react-icons/ri';
import './Pages.css';

const STATUS_TABS = ['all', 'pending', 'approved', 'rejected', 'published'];

const PostsPage = () => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({});

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (activeTab !== 'all') params.status = activeTab;
      const { data } = await postsAPI.getAll(params);
      setPosts(data.data);
      setPagination(data.pagination);
    } catch {
      toast.error('Failed to load posts');
    } finally {
      setLoading(false);
    }
  }, [activeTab, page]);

  useEffect(() => {
    setPage(1);
    fetchPosts();
  }, [activeTab]); // eslint-disable-line

  useEffect(() => {
    fetchPosts();
  }, [page]); // eslint-disable-line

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

  const handlePublish = async (postId) => {
    try {
      const { data } = await postsAPI.publish(postId);
      setPosts((prev) => prev.map((p) => p._id === postId ? data.data : p));
      toast.success('Post marked as published!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to publish');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Post Drafts</h1>
          <p className="page-subtitle">Review, edit, and approve generated posts across all projects</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          <RiFilterLine /> {pagination.total || 0} posts total
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading-container"><div className="loading-spinner" /></div>
      ) : posts.length === 0 ? (
        <div className="empty-state card">
          <h3>No {activeTab === 'all' ? '' : activeTab} posts</h3>
          <p>Go to a project and generate posts to see them here.</p>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {posts.map((post) => (
              <div key={post._id} className="post-card">
                <div className="post-card-header">
                  <div className="post-card-meta">
                    <strong style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {post.projectId?.name || 'Project'}
                    </strong>
                    <span>·</span>
                    <span>Post #{post.sequenceNumber}</span>
                    {post.scheduledDate && (
                      <>
                        <span>·</span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <RiCalendarLine /> {format(new Date(post.scheduledDate), 'MMM d, yyyy')}
                        </span>
                      </>
                    )}
                  </div>
                  <span className={`badge badge-${post.status}`}>{post.status}</span>
                </div>

                <p className="post-content" style={{ maxHeight: '200px', overflow: 'hidden', WebkitMaskImage: 'linear-gradient(180deg, black 70%, transparent 100%)' }}>
                  {post.contentText}
                </p>

                {post.imageUrl && (
                  <img src={post.imageUrl} alt="Post visual" className="post-image" />
                )}

                <div className="post-card-actions">
                  {post.status === 'pending' && (
                    <>
                      <button className="btn btn-success btn-sm" onClick={() => handleApprove(post._id)}>
                        <RiCheckLine /> Approve
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => handleReject(post._id)} style={{ color: 'var(--danger)' }}>
                        <RiCloseLine /> Reject
                      </button>
                    </>
                  )}
                  {post.status === 'approved' && (
                    <>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => { navigator.clipboard.writeText(post.contentText); toast.success('Copied!'); }}
                      >
                        Copy to Clipboard
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => handlePublish(post._id)}>
                        Mark as Published
                      </button>
                    </>
                  )}
                  <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(post._id)}
                    style={{ color: 'var(--danger)', marginLeft: 'auto' }}>
                    <RiDeleteBinLine />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
              <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                Page {page} of {pagination.pages}
              </span>
              <button className="btn btn-secondary btn-sm" disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default PostsPage;
