import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const TOOL_ICONS = {
  create_file: '📄',
  read_file: '📖',
  list_files: '📁',
  execute_command: '⚡',
  delete_file: '🗑',
};

const TOOL_LABELS = {
  create_file: 'Creating file',
  read_file: 'Reading file',
  list_files: 'Listing files',
  execute_command: 'Running command',
  delete_file: 'Deleting file',
};

function ToolBlock({ part }) {
  const [expanded, setExpanded] = useState(false);
  const isDone = part.type === 'tool_done';
  const isError = isDone && part.result?.error;
  const icon = TOOL_ICONS[part.tool] || '🔧';
  const label = TOOL_LABELS[part.tool] || part.tool;

  const getDetail = () => {
    if (!isDone) return null;
    if (part.tool === 'create_file') return part.input?.path;
    if (part.tool === 'read_file') return part.input?.path;
    if (part.tool === 'execute_command') return part.input?.command;
    if (part.tool === 'delete_file') return part.input?.path;
    if (part.tool === 'list_files') {
      const files = part.result?.files || [];
      return files.join('\n');
    }
    return null;
  };

  const detail = getDetail();

  return (
    <div className="tool-block" onClick={() => isDone && setExpanded(!expanded)} style={{ cursor: isDone ? 'pointer' : 'default' }}>
      <div className="tool-header">
        <span className="tool-icon">{icon}</span>
        <span className="tool-name">{label}</span>
        {isDone && part.tool === 'create_file' && (
          <span className="tool-path" style={{ fontSize: 11, color: 'var(--accent2)', marginLeft: 4 }}>
            {part.input?.path}
          </span>
        )}
        {isDone && part.tool === 'execute_command' && (
          <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 4, fontFamily: 'monospace' }}>
            {part.input?.command?.slice(0, 40)}
          </span>
        )}
        <span className={`tool-status ${!isDone ? 'running' : isError ? 'error' : 'done'}`}>
          {!isDone ? 'running' : isError ? 'error' : 'done'}
        </span>
        {isDone && <span style={{ marginLeft: 4, color: 'var(--text3)', fontSize: 11 }}>{expanded ? '▲' : '▼'}</span>}
      </div>

      {expanded && isDone && detail && (
        <div className="tool-detail">
          {isError ? (
            <span className="tool-error-text">{part.result.error}</span>
          ) : (
            <span className={part.tool === 'create_file' ? 'tool-result-text' : ''}>
              {part.tool === 'execute_command' && part.result?.stdout
                ? part.result.stdout.slice(0, 500)
                : detail.slice(0, 800)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function CodeBlock({ children, className }) {
  const [copied, setCopied] = useState(false);
  const lang = className ? className.replace('language-', '') : 'code';
  const code = String(children).trim();

  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ margin: '8px 0' }}>
      <div className="code-header">
        <span>{lang}</span>
        <button className="copy-btn" onClick={copy}>
          {copied ? '✓ copied' : 'copy'}
        </button>
      </div>
      <pre style={{ borderRadius: '0 0 6px 6px', margin: 0 }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

const mdComponents = {
  code({ node, inline, className, children, ...props }) {
    if (inline) {
      return <code {...props}>{children}</code>;
    }
    return <CodeBlock className={className}>{children}</CodeBlock>;
  }
};

export default function Message({ message }) {
  const isUser = message.role === 'user';
  const parts = message.parts || [];

  return (
    <div className={`message ${isUser ? 'user' : 'assistant'}`}>
      <div className="message-header">
        <div className="message-avatar">
          {isUser ? 'U' : '◆'}
        </div>
        {isUser ? 'You' : 'OpenClaude'}
      </div>

      {!isUser && parts.length > 0 && (
        <div style={{ marginLeft: 30, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {parts.map((part, i) => (
            <ToolBlock key={i} part={part} />
          ))}
        </div>
      )}

      {message.content && (
        <div className="message-body">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={mdComponents}
          >
            {message.content}
          </ReactMarkdown>
          {message.streaming && <span className="cursor" />}
        </div>
      )}

      {!message.content && message.streaming && !parts.length && (
        <div className="thinking" style={{ marginLeft: 30 }}>
          <div className="thinking-dots">
            <div className="thinking-dot" />
            <div className="thinking-dot" />
            <div className="thinking-dot" />
          </div>
        </div>
      )}
    </div>
  );
}
