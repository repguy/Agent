import { useState } from 'react';

export default function PreviewPanel({ previewUrl, previewKey, onRefresh, onOpenFile, files, chatId, onDownload }) {
  const [deviceMode, setDeviceMode] = useState('desktop');

  const deviceWidths = {
    mobile: '375px',
    tablet: '768px',
    desktop: '100%',
  };

  return (
    <div className="preview-panel">
      <div className="preview-toolbar">
        <div className="preview-dots">
          <div className="preview-dot red" />
          <div className="preview-dot yellow" />
          <div className="preview-dot green" />
        </div>

        <div className="preview-url">
          <span style={{ color: 'var(--text3)', fontSize: 11 }}>🌐</span>
          <span className="url-text">
            {previewUrl ? previewUrl.replace('/preview/', '') : 'No page yet'}
          </span>
        </div>

        <div className="preview-actions">
          {['mobile', 'tablet', 'desktop'].map(mode => (
            <button
              key={mode}
              className={`preview-btn ${deviceMode === mode ? 'active' : ''}`}
              style={deviceMode === mode ? { borderColor: 'var(--accent)', color: 'var(--accent2)' } : {}}
              onClick={() => setDeviceMode(mode)}
              title={mode}
            >
              {mode === 'mobile' ? '📱' : mode === 'tablet' ? '📟' : '🖥'}
            </button>
          ))}

          {previewUrl && (
            <button
              className="preview-btn"
              onClick={onRefresh}
              title="Refresh preview"
            >
              ↺
            </button>
          )}

          {previewUrl && (
            <button
              className="preview-btn"
              onClick={() => window.open(previewUrl, '_blank')}
              title="Open in new tab"
            >
              ↗
            </button>
          )}

          {previewUrl && onDownload && (
            <button
              className="preview-btn"
              onClick={onDownload}
              title="Download project as ZIP"
            >
              ⬇
            </button>
          )}
        </div>

        {files && files.length > 1 && (
          <select
            className="preview-file-select"
            value={previewUrl?.split('/').slice(3).join('/') || ''}
            onChange={(e) => e.target.value && onOpenFile(e.target.value)}
          >
            {files.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        )}
      </div>

      <div
        className="preview-frame-wrapper"
        style={{
          background: deviceMode !== 'desktop' ? '#1a1a2e' : 'white',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start',
          paddingTop: deviceMode !== 'desktop' ? 20 : 0,
        }}
      >
        {previewUrl ? (
          <iframe
            key={previewKey}
            src={previewUrl}
            className="preview-frame"
            title="Preview"
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
            style={{
              width: deviceWidths[deviceMode],
              height: deviceMode !== 'desktop' ? 'calc(100% - 40px)' : '100%',
              maxWidth: '100%',
              background: 'white',
              boxShadow: deviceMode !== 'desktop' ? '0 4px 40px rgba(0,0,0,0.6)' : 'none',
              borderRadius: deviceMode !== 'desktop' ? 12 : 0,
              border: 'none',
            }}
          />
        ) : (
          <div className="preview-empty">
            <div className="preview-empty-icon">🖥</div>
            <h3>Live Preview</h3>
            <p>
              Ask me to build a website or web app — the preview will appear here automatically as files are created.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
