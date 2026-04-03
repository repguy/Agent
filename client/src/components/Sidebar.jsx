import { useState } from 'react';

function timeAgo(dateVal) {
  if (!dateVal) return '';
  const ts = typeof dateVal === 'number' ? dateVal : new Date(dateVal).getTime();
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export default function Sidebar({ chats, activeChatId, isOpen, onClose, onSelectChat, onNewChat, onDeleteChat, user }) {
  const [confirmDelete, setConfirmDelete] = useState(null);

  const handleDelete = (e, chatId) => {
    e.stopPropagation();
    if (confirmDelete === chatId) {
      onDeleteChat(chatId);
      setConfirmDelete(null);
    } else {
      setConfirmDelete(chatId);
      setTimeout(() => setConfirmDelete(null), 2500);
    }
  };

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-title">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          Chats
        </div>
        <button className="sidebar-new-btn" onClick={onNewChat} title="New chat">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          New
        </button>
      </div>

      <div className="sidebar-list">
        {chats.length === 0 ? (
          <div className="sidebar-empty">No chats yet.<br />Start a new one!</div>
        ) : (
          chats.map(chat => (
            <div
              key={chat.id}
              className={`sidebar-item ${chat.id === activeChatId ? 'sidebar-item--active' : ''}`}
              onClick={() => onSelectChat(chat.id)}
            >
              <div className="sidebar-item-icon">
                {(chat.preview_file || chat.previewFile) ? (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                    <path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z" />
                  </svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                )}
              </div>
              <div className="sidebar-item-body">
                <div className="sidebar-item-title">{chat.title || 'Untitled'}</div>
                <div className="sidebar-item-meta">
                  {timeAgo(chat.updated_at || chat.updatedAt)}
                  {(chat.preview_file || chat.previewFile) && <span className="sidebar-item-has-preview"> · preview</span>}
                </div>
              </div>
              <button
                className={`sidebar-item-del ${confirmDelete === chat.id ? 'confirm' : ''}`}
                onClick={(e) => handleDelete(e, chat.id)}
                title={confirmDelete === chat.id ? 'Click again to confirm delete' : 'Delete chat'}
              >
                {confirmDelete === chat.id ? '!' : '×'}
              </button>
            </div>
          ))
        )}
      </div>

      {user && (
        <div className="sidebar-user-footer">
          <div className="sidebar-user-avatar" style={{ background: user.avatar_color || '#7c3aed' }}>
            {user.username?.[0]?.toUpperCase()}
          </div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{user.username}</div>
            <div className="sidebar-user-plan">{user.plan || 'free'}</div>
          </div>
        </div>
      )}
    </aside>
  );
}
