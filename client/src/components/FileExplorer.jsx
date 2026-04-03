import { useState } from 'react';

const EXT_ICONS = {
  html: '🌐', css: '🎨', js: '⚡', jsx: '⚛️', ts: '📘', tsx: '📘',
  json: '📋', md: '📝', txt: '📄', svg: '🖼', png: '🖼', jpg: '🖼',
  jpeg: '🖼', gif: '🖼', py: '🐍', sh: '🔧', yaml: '⚙', yml: '⚙',
};

function getIcon(filename) {
  const ext = filename.split('.').pop()?.toLowerCase();
  return EXT_ICONS[ext] || '📄';
}

export default function FileExplorer({ files, chatId, onSelectFile }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileContent, setFileContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSelect = async (file) => {
    setSelectedFile(file);
    onSelectFile?.(file);
    setLoading(true);
    setFileContent('');
    try {
      const url = chatId
        ? `/api/file?chatId=${encodeURIComponent(chatId)}&path=${encodeURIComponent(file)}`
        : `/api/file?path=${encodeURIComponent(file)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setFileContent(data.content || '');
      } else {
        setFileContent('(binary or unreadable file)');
      }
    } catch {
      setFileContent('(failed to load)');
    }
    setLoading(false);
  };

  const copyContent = () => {
    navigator.clipboard.writeText(fileContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const textExts = ['html', 'css', 'js', 'jsx', 'ts', 'tsx', 'json', 'md', 'txt', 'svg', 'py', 'sh', 'xml', 'yaml', 'yml'];
  const canPreview = (f) => textExts.includes(f.split('.').pop()?.toLowerCase() || '');

  return (
    <div className="file-panel">
      <div className="file-panel-header">
        <span>Workspace Files</span>
        <span>{files.length} file{files.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="file-list" style={{ maxHeight: selectedFile ? '45%' : '100%' }}>
        {files.length === 0 ? (
          <div className="file-empty">
            No files yet.<br />Ask me to build something!
          </div>
        ) : (
          files.map((file) => (
            <div
              key={file}
              className={`file-item ${selectedFile === file ? 'active' : ''}`}
              onClick={() => canPreview(file) ? handleSelect(file) : onSelectFile?.(file)}
            >
              <span className="file-icon">{getIcon(file)}</span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {file}
              </span>
            </div>
          ))
        )}
      </div>

      {selectedFile && (
        <div className="file-viewer">
          <div className="file-viewer-header">
            <span>{getIcon(selectedFile)}</span>
            <span style={{ fontFamily: 'monospace', color: 'var(--accent2)', fontSize: 12 }}>{selectedFile}</span>
            {loading && <div className="spinner" style={{ width: 12, height: 12 }} />}
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
              {!loading && fileContent && (
                <button className="copy-btn" onClick={copyContent}>
                  {copied ? '✓ copied' : 'copy'}
                </button>
              )}
              <button
                style={{ background: 'none', color: 'var(--text3)', fontSize: 14, lineHeight: 1, padding: 2 }}
                onClick={() => setSelectedFile(null)}
              >
                ✕
              </button>
            </div>
          </div>
          {!loading && (
            <pre style={{ fontSize: 12, lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
              {fileContent || '(empty file)'}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
