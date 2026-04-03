import { useState, useEffect } from 'react';

export const PROVIDERS = {
  anthropic: {
    name: 'Anthropic',
    logo: '🔮',
    color: '#d97757',
    models: ['claude-opus-4-5', 'claude-sonnet-4-5', 'claude-haiku-3-5', 'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022'],
    keyPlaceholder: 'sk-ant-api03-...',
    keyEnv: 'ANTHROPIC_API_KEY',
    keyUrl: 'https://console.anthropic.com',
    hasBaseUrl: false,
  },
  openai: {
    name: 'OpenAI',
    logo: '⚡',
    color: '#10a37f',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'o1-preview', 'o1-mini', 'gpt-3.5-turbo'],
    keyPlaceholder: 'sk-...',
    keyEnv: 'OPENAI_API_KEY',
    keyUrl: 'https://platform.openai.com/api-keys',
    hasBaseUrl: false,
  },
  gemini: {
    name: 'Google Gemini',
    logo: '✨',
    color: '#4285f4',
    models: ['gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-1.5-flash-8b'],
    keyPlaceholder: 'AIzaSy...',
    keyEnv: 'GEMINI_API_KEY',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    hasBaseUrl: false,
  },
  compatible: {
    name: 'OpenAI-Compatible',
    logo: '🔧',
    color: '#7c3aed',
    models: [],
    keyPlaceholder: 'your-api-key',
    keyEnv: null,
    keyUrl: null,
    hasBaseUrl: true,
  },
};

const PRESETS = [
  { name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', keyUrl: 'https://console.groq.com/keys' },
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat', keyUrl: 'https://platform.deepseek.com/api_keys' },
  { name: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', model: 'codestral-latest', keyUrl: 'https://console.mistral.ai' },
  { name: 'Together AI', baseUrl: 'https://api.together.xyz/v1', model: 'meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo', keyUrl: 'https://api.together.ai/settings/api-keys' },
  { name: 'Ollama (local)', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5-coder:7b', apiKey: 'ollama', keyUrl: null },
  { name: 'LM Studio', baseUrl: 'http://localhost:1234/v1', model: '', apiKey: 'lmstudio', keyUrl: null },
  { name: 'Perplexity', baseUrl: 'https://api.perplexity.ai', model: 'llama-3.1-sonar-large-128k-online', keyUrl: 'https://www.perplexity.ai/settings/api' },
  { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.0-flash-exp:free', keyUrl: 'https://openrouter.ai/keys' },
];

const DEFAULT_CONFIG = { provider: 'anthropic', apiKey: '', model: 'claude-opus-4-5', baseUrl: '', customModel: '' };

export function loadConfig() {
  try {
    const saved = localStorage.getItem('openclaude_config');
    if (saved) return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
  } catch {}
  return DEFAULT_CONFIG;
}

function saveConfig(cfg) {
  localStorage.setItem('openclaude_config', JSON.stringify(cfg));
}

export default function Settings({ isOpen, onClose, config, onConfigChange }) {
  const [local, setLocal] = useState(config);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => { setLocal(config); }, [config, isOpen]);

  const update = (patch) => setLocal(prev => ({ ...prev, ...patch }));

  const handleSave = () => {
    saveConfig(local);
    onConfigChange(local);
    onClose();
  };

  const handlePreset = (preset) => {
    update({
      baseUrl: preset.baseUrl,
      model: preset.model,
      customModel: preset.model,
      ...(preset.apiKey ? { apiKey: preset.apiKey } : {})
    });
  };

  const prov = PROVIDERS[local.provider];
  const modelList = prov?.models || [];

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20, backdropFilter: 'blur(4px)'
    }} onClick={onClose}>
      <div style={{
        background: '#16161f',
        border: '1px solid #2a2a3e',
        borderRadius: 14,
        width: '100%', maxWidth: 560,
        maxHeight: '90vh', overflow: 'auto',
        boxShadow: '0 24px 80px rgba(0,0,0,0.6)'
      }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px 16px', borderBottom: '1px solid #1e1e2e' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#e2e2f0' }}>AI Provider Settings</div>
            <div style={{ fontSize: 12, color: '#5a5a78', marginTop: 2 }}>Choose your AI model and configure your API key</div>
          </div>
          <button onClick={onClose} style={{ background: 'none', color: '#5a5a78', fontSize: 20, lineHeight: 1, padding: 4 }}>✕</button>
        </div>

        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Provider selector */}
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#5a5a78', display: 'block', marginBottom: 10 }}>Provider</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              {Object.entries(PROVIDERS).map(([key, p]) => (
                <button key={key} onClick={() => {
                  const defaultModel = p.models[0] || '';
                  update({ provider: key, model: defaultModel, customModel: defaultModel });
                }} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '11px 14px',
                  borderRadius: 8,
                  border: `1px solid ${local.provider === key ? p.color : '#1e1e2e'}`,
                  background: local.provider === key ? `${p.color}15` : '#111118',
                  color: local.provider === key ? '#e2e2f0' : '#9898b8',
                  cursor: 'pointer', textAlign: 'left',
                  transition: 'all 0.15s',
                  fontSize: 13, fontWeight: local.provider === key ? 600 : 400
                }}>
                  <span style={{ fontSize: 18 }}>{p.logo}</span>
                  <span>{p.name}</span>
                  {local.provider === key && <span style={{ marginLeft: 'auto', width: 7, height: 7, borderRadius: '50%', background: p.color, boxShadow: `0 0 8px ${p.color}` }} />}
                </button>
              ))}
            </div>
          </div>

          {/* API Key */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#5a5a78' }}>
                API Key {prov?.keyEnv && <span style={{ color: '#3a3a58', fontWeight: 400 }}>· env: {prov.keyEnv}</span>}
              </label>
              {prov?.keyUrl && (
                <a href={prov.keyUrl} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: '#7c3aed', textDecoration: 'none' }}>
                  Get API key ↗
                </a>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type={showKey ? 'text' : 'password'}
                value={local.apiKey}
                onChange={e => update({ apiKey: e.target.value })}
                placeholder={prov?.keyPlaceholder || 'your-api-key'}
                style={{
                  flex: 1, background: '#0a0a0f', border: '1px solid #2a2a3e',
                  borderRadius: 7, padding: '9px 12px',
                  color: '#e2e2f0', fontSize: 13, fontFamily: 'monospace',
                  outline: 'none'
                }}
                onFocus={e => e.target.style.borderColor = '#7c3aed'}
                onBlur={e => e.target.style.borderColor = '#2a2a3e'}
              />
              <button onClick={() => setShowKey(!showKey)} style={{ padding: '9px 12px', background: '#111118', border: '1px solid #2a2a3e', borderRadius: 7, color: '#5a5a78', fontSize: 13 }}>
                {showKey ? '🙈' : '👁'}
              </button>
            </div>
            {prov?.keyEnv && (
              <div style={{ marginTop: 6, fontSize: 11, color: '#3a3a58' }}>
                Leave empty to use the <code style={{ color: '#5a5a78' }}>{prov.keyEnv}</code> environment variable / Replit Secret
              </div>
            )}
          </div>

          {/* Model selector */}
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#5a5a78', display: 'block', marginBottom: 8 }}>Model</label>
            {modelList.length > 0 ? (
              <select value={local.model} onChange={e => update({ model: e.target.value })} style={{
                width: '100%', background: '#0a0a0f', border: '1px solid #2a2a3e',
                borderRadius: 7, padding: '9px 12px',
                color: '#e2e2f0', fontSize: 13, outline: 'none', cursor: 'pointer'
              }}>
                {modelList.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            ) : (
              <input
                type="text"
                value={local.customModel !== undefined ? local.customModel : local.model}
                onChange={e => update({ model: e.target.value, customModel: e.target.value })}
                placeholder="e.g. gpt-4o, llama3.2, deepseek-chat"
                style={{
                  width: '100%', background: '#0a0a0f', border: '1px solid #2a2a3e',
                  borderRadius: 7, padding: '9px 12px', boxSizing: 'border-box',
                  color: '#e2e2f0', fontSize: 13, fontFamily: 'monospace',
                  outline: 'none'
                }}
                onFocus={e => e.target.style.borderColor = '#7c3aed'}
                onBlur={e => e.target.style.borderColor = '#2a2a3e'}
              />
            )}
          </div>

          {/* Base URL (OpenAI-compatible only) */}
          {prov?.hasBaseUrl && (
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#5a5a78', display: 'block', marginBottom: 8 }}>Base URL</label>
              <input
                type="text"
                value={local.baseUrl}
                onChange={e => update({ baseUrl: e.target.value })}
                placeholder="https://api.example.com/v1"
                style={{
                  width: '100%', background: '#0a0a0f', border: '1px solid #2a2a3e',
                  borderRadius: 7, padding: '9px 12px', boxSizing: 'border-box',
                  color: '#e2e2f0', fontSize: 13, fontFamily: 'monospace',
                  outline: 'none'
                }}
                onFocus={e => e.target.style.borderColor = '#7c3aed'}
                onBlur={e => e.target.style.borderColor = '#2a2a3e'}
              />

              {/* Quick presets */}
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11, color: '#5a5a78', marginBottom: 8, fontWeight: 600 }}>QUICK PRESETS</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {PRESETS.map(p => (
                    <button key={p.name} onClick={() => handlePreset(p)} style={{
                      padding: '5px 11px', borderRadius: 6,
                      border: '1px solid #2a2a3e',
                      background: local.baseUrl === p.baseUrl ? 'rgba(124,58,237,0.15)' : '#111118',
                      color: local.baseUrl === p.baseUrl ? '#a78bfa' : '#9898b8',
                      fontSize: 12, cursor: 'pointer', transition: 'all 0.12s'
                    }}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Save button */}
          <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
            <button onClick={handleSave} style={{
              flex: 1, padding: '11px', borderRadius: 8,
              background: '#7c3aed', color: 'white',
              fontWeight: 600, fontSize: 14,
              cursor: 'pointer', transition: 'all 0.15s',
              border: 'none'
            }}
              onMouseEnter={e => e.target.style.background = '#6d28d9'}
              onMouseLeave={e => e.target.style.background = '#7c3aed'}
            >
              Save Settings
            </button>
            <button onClick={onClose} style={{
              padding: '11px 20px', borderRadius: 8,
              background: '#111118', border: '1px solid #2a2a3e',
              color: '#9898b8', fontSize: 14, cursor: 'pointer'
            }}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
