import { useRef, useEffect, useState } from 'react';
import Message from './Message.jsx';

const SUGGESTIONS = [
  { icon: '🌐', text: 'Build a beautiful SaaS landing page with pricing section' },
  { icon: '🎮', text: 'Create a browser-based Snake game with high score' },
  { icon: '📊', text: 'Make a personal finance dashboard with charts' },
  { icon: '🛒', text: 'Design a modern e-commerce product page with cart' },
  { icon: '🎨', text: 'Build a CSS art generator with random patterns' },
  { icon: '🧮', text: 'Create a beautiful calculator with scientific mode' },
];

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function ChatPanel({ messages, isStreaming, onSend, onOpenSettings, onNewChat }) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    onSend(text);
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px';
  };

  const toggleVoice = () => {
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = 'en-US';
    recognitionRef.current = rec;

    rec.onresult = (e) => {
      const transcript = Array.from(e.results).map(r => r[0].transcript).join('');
      setInput(transcript);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + 'px';
      }
    };

    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);

    rec.start();
    setIsListening(true);
  };

  const isEmpty = messages.length === 0;

  return (
    <div className="chat-panel">
      <div className="messages">
        {isEmpty ? (
          <div className="welcome">
            <div className="welcome-icon">◆</div>
            <h2>OpenClaude Web</h2>
            <p>
              Ask me to build anything — websites, games, dashboards, tools.
              I'll write the code and you'll see it live in the preview.
            </p>
            <div className="welcome-suggestions">
              {SUGGESTIONS.map((s, i) => (
                <button
                  key={i}
                  className="suggestion-btn"
                  onClick={() => onSend(s.text)}
                >
                  <span className="suggestion-icon">{s.icon}</span>
                  {s.text}
                </button>
              ))}
            </div>
            <button
              onClick={onOpenSettings}
              className="settings-link-btn"
            >
              ⚙ Configure AI Provider
            </button>
          </div>
        ) : (
          messages.map((msg) => (
            <Message key={msg.id} message={msg} />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="input-area">
        <div className="input-wrapper">
          <textarea
            ref={textareaRef}
            className="input-textarea"
            value={input}
            onChange={handleInput}
            onKeyDown={handleKey}
            placeholder={isListening ? '🎤 Listening…' : 'Ask me to build something…'}
            rows={1}
            disabled={isStreaming}
          />
          <div className="input-actions">
            {SpeechRecognition && (
              <button
                className={`input-action-btn voice-btn ${isListening ? 'listening' : ''}`}
                onClick={toggleVoice}
                title={isListening ? 'Stop recording' : 'Voice input'}
                type="button"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="23" />
                  <line x1="8" y1="23" x2="16" y2="23" />
                </svg>
              </button>
            )}
            <button
              className="send-btn"
              onClick={handleSend}
              disabled={!input.trim() || isStreaming}
              title="Send (Enter)"
            >
              {isStreaming ? (
                <div className="spinner" style={{ width: 14, height: 14 }} />
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              )}
            </button>
          </div>
        </div>
        <div className="input-hint">Enter to send · Shift+Enter for newline{SpeechRecognition ? ' · 🎤 voice' : ''}</div>
      </div>
    </div>
  );
}
