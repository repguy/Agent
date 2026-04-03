import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ChatPanel from '../components/ChatPanel.jsx';
import PreviewPanel from '../components/PreviewPanel.jsx';
import FileExplorer from '../components/FileExplorer.jsx';
import Settings, { loadConfig, PROVIDERS } from '../components/Settings.jsx';
import Sidebar from '../components/Sidebar.jsx';
import { useAuth } from '../auth.jsx';

function genId() {
  return 'chat-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function loadMessages(chatId) {
  try { return JSON.parse(localStorage.getItem(`oc_msgs_${chatId}`) || '[]'); } catch { return []; }
}
function saveMessages(chatId, msgs) {
  try { localStorage.setItem(`oc_msgs_${chatId}`, JSON.stringify(msgs)); } catch {}
}

export default function AppPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [chats, setChats] = useState([]);
  const [chatsLoaded, setChatsLoaded] = useState(false);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [files, setFiles] = useState([]);
  const [previewFile, setPreviewFile] = useState(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [rightTab, setRightTab] = useState('preview');
  const [previewKey, setPreviewKey] = useState(0);
  const [chatWidth, setChatWidth] = useState(420);
  const [showSettings, setShowSettings] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [config, setConfig] = useState(loadConfig);
  const [mobileView, setMobileView] = useState('chat');
  const isDragging = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  // Load chats from API
  const fetchChats = useCallback(async () => {
    try {
      const res = await fetch('/api/chats', { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      return data.chats || [];
    } catch { return []; }
  }, []);

  // Initialize: load chats from DB
  useEffect(() => {
    fetchChats().then(remoteChats => {
      if (remoteChats && remoteChats.length > 0) {
        setChats(remoteChats);
        setActiveChatId(remoteChats[0].id);
        setMessages(loadMessages(remoteChats[0].id));
      } else {
        // Create first chat automatically
        createNewChat();
      }
      setChatsLoaded(true);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchFiles = useCallback(async (chatId) => {
    const id = chatId || activeChatId;
    if (!id) return;
    try {
      const res = await fetch(`/api/files?chatId=${encodeURIComponent(id)}`, { credentials: 'include' });
      const data = await res.json();
      setFiles(data.files || []);
    } catch {}
  }, [activeChatId]);

  useEffect(() => {
    if (activeChatId) fetchFiles(activeChatId);
  }, [activeChatId, fetchFiles]);

  const updateChatMeta = useCallback(async (id, patch) => {
    try {
      await fetch(`/api/chats/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(patch)
      });
    } catch {}
    setChats(prev => {
      const updated = prev.map(c => c.id === id ? { ...c, ...patch, updated_at: new Date().toISOString() } : c);
      updated.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
      return updated;
    });
  }, []);

  const createNewChat = useCallback(async () => {
    const id = genId();
    const title = 'New Chat';
    try {
      await fetch('/api/chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id, title })
      });
    } catch {}
    const chat = { id, title, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), preview_file: null };
    setChats(prev => [chat, ...prev]);
    setActiveChatId(id);
    setMessages([]);
    setFiles([]);
    setPreviewFile(null);
    setPreviewKey(k => k + 1);
    setSidebarOpen(false);
    setMobileView('chat');
    return id;
  }, []);

  const switchChat = useCallback((chatId) => {
    if (chatId === activeChatId) { setSidebarOpen(false); return; }
    setActiveChatId(chatId);
    const msgs = loadMessages(chatId);
    setMessages(msgs);
    setFiles([]);
    setPreviewFile(null);
    setPreviewKey(k => k + 1);
    setSidebarOpen(false);
    fetchFiles(chatId);
  }, [activeChatId, fetchFiles]);

  const deleteChat = useCallback(async (chatId) => {
    try { await fetch(`/api/chats/${chatId}`, { method: 'DELETE', credentials: 'include' }); } catch {}
    localStorage.removeItem(`oc_msgs_${chatId}`);
    setChats(prev => {
      const updated = prev.filter(c => c.id !== chatId);
      if (activeChatId === chatId) {
        if (updated.length > 0) {
          setActiveChatId(updated[0].id);
          setMessages(loadMessages(updated[0].id));
          fetchFiles(updated[0].id);
        } else {
          createNewChat();
        }
      }
      return updated;
    });
  }, [activeChatId, fetchFiles, createNewChat]);

  const sendMessage = useCallback(async (content) => {
    if (isStreaming) return;
    const userId = Date.now();
    const assistId = Date.now() + 1;
    const userMsg = { id: userId, role: 'user', content };
    const assistMsg = { id: assistId, role: 'assistant', content: '', parts: [], streaming: true };

    setMessages(prev => [...prev, userMsg, assistMsg]);
    setIsStreaming(true);

    if (messages.length === 0) {
      const title = content.length > 40 ? content.slice(0, 40) + '…' : content;
      updateChatMeta(activeChatId, { title });
    }

    try {
      const body = {
        message: content,
        conversationId: activeChatId,
        provider: config.provider,
        apiKey: config.apiKey || undefined,
        model: config.model,
        baseUrl: config.baseUrl || undefined
      };

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body)
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const updateMsg = (updater) => {
        setMessages(prev => prev.map(m => m.id === assistId ? updater(m) : m));
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === 'text') {
              updateMsg(m => ({ ...m, content: m.content + event.content }));
            } else if (event.type === 'tool_start') {
              updateMsg(m => ({ ...m, parts: [...m.parts, { type: 'tool_start', tool: event.tool, id: Date.now() }] }));
            } else if (event.type === 'tool_result') {
              updateMsg(m => ({
                ...m,
                parts: m.parts.map(p =>
                  p.type === 'tool_start' && p.tool === event.tool && !p.result
                    ? { ...p, type: 'tool_done', input: event.input, result: event.result }
                    : p
                )
              }));
            } else if (event.type === 'file_changed') {
              if (event.isHtml) {
                setPreviewFile(event.previewPath);
                setPreviewKey(k => k + 1);
                setRightTab('preview');
                updateChatMeta(activeChatId, { preview_file: event.previewPath });
                if (mobileView !== 'chat') setMobileView('preview');
              }
              fetchFiles(activeChatId);
            } else if (event.type === 'error') {
              updateMsg(m => ({ ...m, content: m.content + (m.content ? '\n\n' : '') + `⚠️ **Error:** ${event.message}`, streaming: false }));
            } else if (event.type === 'done') {
              updateMsg(m => ({ ...m, streaming: false }));
              fetchFiles(activeChatId);
            }
          } catch {}
        }
      }
    } catch {
      setMessages(prev => prev.map(m =>
        m.id === assistId ? { ...m, streaming: false, content: m.content + '\n\n⚠️ Connection error. Please try again.' } : m
      ));
    }

    setIsStreaming(false);
    setMessages(prev => { saveMessages(activeChatId, prev); return prev; });
    fetchFiles(activeChatId);
  }, [isStreaming, fetchFiles, config, activeChatId, messages, updateChatMeta, mobileView]);

  const handleMouseDown = (e) => {
    isDragging.current = true;
    startX.current = e.clientX;
    startWidth.current = chatWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  useEffect(() => {
    const onMove = (e) => {
      if (!isDragging.current) return;
      const delta = e.clientX - startX.current;
      setChatWidth(Math.max(280, Math.min(700, startWidth.current + delta)));
    };
    const onUp = () => {
      isDragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  const activeChat = chats.find(c => c.id === activeChatId) || chats[0];
  const htmlFiles = files.filter(f => f.endsWith('.html'));
  const activePreviewFile = previewFile || (activeChat?.preview_file) || (htmlFiles.length > 0 ? `${activeChatId}/${htmlFiles[0]}` : null);
  const prov = PROVIDERS[config.provider];
  const previewUrl = activePreviewFile ? `/preview/${activePreviewFile}` : null;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (!chatsLoaded) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#0a0a0f', color: '#9898b8', fontSize: 14 }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>◆</div>
        Loading your workspace…
      </div>
    </div>
  );

  return (
    <div className="app">
      <header className="header">
        <button className="sidebar-toggle" onClick={() => setSidebarOpen(!sidebarOpen)} title="Chat history">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <div className="header-logo">
          <div className="header-logo-icon">◆</div>
          <span className="header-logo-name">OpenClaude</span>
          <span className="header-logo-badge">WEB</span>
        </div>

        <div className="header-divider desktop-only" />

        <div className="header-tabs desktop-only">
          <button className={`header-tab ${rightTab === 'preview' ? 'active' : ''}`} onClick={() => setRightTab('preview')}>
            🖥 Preview
          </button>
          <button className={`header-tab ${rightTab === 'files' ? 'active' : ''}`} onClick={() => setRightTab('files')}>
            📁 Files {files.length > 0 && `(${files.length})`}
          </button>
        </div>

        <div className="header-spacer" />

        <button
          onClick={() => setShowSettings(true)}
          className="provider-badge"
          style={{ borderColor: prov ? prov.color + '40' : '#2a2a3e', background: prov ? `${prov.color}10` : '#111118' }}
          title="Click to change AI provider"
        >
          <span className="provider-logo">{prov?.logo || '🤖'}</span>
          <span className="provider-name">{prov?.name || config.provider}</span>
          <span className="provider-sep">·</span>
          <span className="provider-model">{config.model}</span>
          <span className="provider-gear">⚙</span>
        </button>

        <button className="btn-new desktop-only" onClick={createNewChat}>＋ New</button>

        {/* User avatar + logout */}
        <div className="header-user" title={`${user?.username} · ${user?.plan} plan`}>
          <div className="header-avatar" style={{ background: user?.avatar_color || '#7c3aed' }}>
            {user?.username?.[0]?.toUpperCase() || 'U'}
          </div>
          <button className="header-logout" onClick={handleLogout} title="Sign out">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      <div className="main">
        <Sidebar
          chats={chats}
          activeChatId={activeChatId}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onSelectChat={switchChat}
          onNewChat={createNewChat}
          onDeleteChat={deleteChat}
          user={user}
        />

        {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

        <div className="workspace">
          <div className="chat-col desktop-chat" style={{ width: chatWidth, minWidth: 280 }}>
            <ChatPanel
              messages={messages}
              isStreaming={isStreaming}
              onSend={sendMessage}
              onOpenSettings={() => setShowSettings(true)}
              onNewChat={createNewChat}
            />
          </div>

          <div className="resizer desktop-only" onMouseDown={handleMouseDown} title="Drag to resize" />

          <div className="right-panel desktop-only">
            {rightTab === 'preview' ? (
              <PreviewPanel
                previewUrl={previewUrl}
                previewKey={previewKey}
                onRefresh={() => setPreviewKey(k => k + 1)}
                onOpenFile={(f) => { setPreviewFile(`${activeChatId}/${f}`); setPreviewKey(k => k + 1); }}
                files={htmlFiles}
                chatId={activeChatId}
                onDownload={() => window.open(`/api/download/${activeChatId}`, '_blank')}
              />
            ) : (
              <FileExplorer
                files={files}
                chatId={activeChatId}
                onSelectFile={(f) => {
                  if (f.endsWith('.html')) {
                    setPreviewFile(`${activeChatId}/${f}`);
                    setPreviewKey(k => k + 1);
                    setRightTab('preview');
                  }
                }}
              />
            )}
          </div>

          <div className={`mobile-panel ${mobileView === 'chat' ? 'mobile-panel--active' : ''}`}>
            <ChatPanel
              messages={messages}
              isStreaming={isStreaming}
              onSend={sendMessage}
              onOpenSettings={() => setShowSettings(true)}
              onNewChat={createNewChat}
            />
          </div>
          <div className={`mobile-panel ${mobileView === 'preview' ? 'mobile-panel--active' : ''}`}>
            <PreviewPanel
              previewUrl={previewUrl}
              previewKey={previewKey}
              onRefresh={() => setPreviewKey(k => k + 1)}
              onOpenFile={(f) => { setPreviewFile(`${activeChatId}/${f}`); setPreviewKey(k => k + 1); }}
              files={htmlFiles}
              chatId={activeChatId}
              onDownload={() => window.open(`/api/download/${activeChatId}`, '_blank')}
            />
          </div>
          <div className={`mobile-panel ${mobileView === 'files' ? 'mobile-panel--active' : ''}`}>
            <FileExplorer
              files={files}
              chatId={activeChatId}
              onSelectFile={(f) => {
                if (f.endsWith('.html')) {
                  setPreviewFile(`${activeChatId}/${f}`);
                  setPreviewKey(k => k + 1);
                  setMobileView('preview');
                }
              }}
            />
          </div>
        </div>
      </div>

      <nav className="mobile-nav">
        <button className={`mobile-nav-btn ${mobileView === 'chat' ? 'active' : ''}`} onClick={() => setMobileView('chat')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span>Chat</span>
          {isStreaming && <span className="mobile-nav-dot" />}
        </button>
        <button className={`mobile-nav-btn ${mobileView === 'preview' ? 'active' : ''}`} onClick={() => setMobileView('preview')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
            <line x1="8" y1="21" x2="16" y2="21" />
            <line x1="12" y1="17" x2="12" y2="21" />
          </svg>
          <span>Preview</span>
          {activePreviewFile && <span className="mobile-nav-dot green" />}
        </button>
        <button className={`mobile-nav-btn ${mobileView === 'files' ? 'active' : ''}`} onClick={() => setMobileView('files')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          </svg>
          <span>Files {files.length > 0 && `(${files.length})`}</span>
        </button>
        <button className="mobile-nav-btn" onClick={createNewChat}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>New</span>
        </button>
      </nav>

      <Settings
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        config={config}
        onConfigChange={setConfig}
      />
    </div>
  );
}
