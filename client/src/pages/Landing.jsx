import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const DEMO_LINES = [
  { delay: 0, role: 'user', text: 'Build me a snake game' },
  { delay: 1200, role: 'tool', text: '◆ Creating index.html...' },
  { delay: 1800, role: 'tool', text: '◆ Creating game.js...' },
  { delay: 2400, role: 'tool', text: '◆ Creating styles.css...' },
  { delay: 3200, role: 'ai', text: 'Done! Your Snake game is live in the preview.' },
];

const PROVIDERS = [
  { name: 'Claude', icon: '◆', color: '#d4a017' },
  { name: 'GPT-4', icon: '⬡', color: '#10a37f' },
  { name: 'Gemini', icon: '✦', color: '#4285f4' },
  { name: 'DeepSeek', icon: '⊛', color: '#3b82f6' },
  { name: 'Groq', icon: '⚡', color: '#f97316' },
  { name: 'Ollama', icon: '🦙', color: '#6b7280' },
  { name: 'Mistral', icon: '▲', color: '#ef4444' },
  { name: 'OpenAI', icon: '◉', color: '#10a37f' },
];

const FEATURES = [
  {
    icon: '🔀',
    title: 'Any AI Provider',
    desc: 'Switch between Claude, GPT-4, Gemini, Groq, and any OpenAI-compatible API instantly. Your key, your model.',
  },
  {
    icon: '⚡',
    title: 'Live Preview',
    desc: 'Every change reflects instantly in a sandboxed iframe preview. See your app come to life as you chat.',
  },
  {
    icon: '📁',
    title: 'Full File Control',
    desc: 'Browse, edit, and download every file the AI creates. ZIP export with one click. Your code, always.',
  },
  {
    icon: '🗂️',
    title: 'Persistent History',
    desc: 'All your projects are saved and synced. Pick up where you left off across any device, any session.',
  },
  {
    icon: '🎤',
    title: 'Voice Input',
    desc: 'Describe what you want by speaking. Voice-to-text lets you build faster without typing long prompts.',
  },
  {
    icon: '📱',
    title: 'Mobile Ready',
    desc: 'Full-featured on phones and tablets. Chat, preview, and manage files from anywhere on any screen.',
  },
];

const PLANS = [
  {
    name: 'Starter',
    price: 'Free',
    period: '',
    badge: null,
    desc: 'Perfect for exploring and hobby projects.',
    features: [
      '5 active projects',
      'All AI providers supported',
      'Live preview & ZIP download',
      'Community support',
    ],
    cta: 'Get Started',
    ctaStyle: 'outline',
  },
  {
    name: 'Pro',
    price: '$19',
    period: '/mo',
    badge: 'Most Popular',
    desc: 'For developers who build every day.',
    features: [
      'Unlimited projects',
      'Priority AI responses',
      'Private workspaces',
      'Advanced file editing tools',
      'Priority support',
    ],
    cta: 'Start Free Trial',
    ctaStyle: 'primary',
  },
  {
    name: 'Team',
    price: '$49',
    period: '/mo',
    badge: null,
    desc: 'For teams building together.',
    features: [
      'Everything in Pro',
      'Up to 10 team members',
      'Shared project workspaces',
      'Team billing dashboard',
      'Dedicated support',
    ],
    cta: 'Contact Sales',
    ctaStyle: 'outline',
  },
];

const STEPS = [
  { n: '01', title: 'Choose your AI', desc: 'Bring your own API key or use any OpenAI-compatible endpoint. Claude, GPT-4, Gemini — your choice.' },
  { n: '02', title: 'Describe your idea', desc: 'Type or speak what you want to build. A game, a tool, a dashboard, a landing page — anything.' },
  { n: '03', title: 'Watch it build', desc: 'The AI writes the code, you see it live in the preview panel. Download, share, or keep iterating.' },
];

function DemoWindow() {
  const [lines, setLines] = useState([]);

  useEffect(() => {
    const timers = [];
    DEMO_LINES.forEach(({ delay, role, text }) => {
      const t = setTimeout(() => {
        setLines(prev => [...prev, { role, text }]);
      }, delay);
      timers.push(t);
    });
    const reset = setTimeout(() => setLines([]), 5000);
    timers.push(reset);
    return () => timers.forEach(clearTimeout);
  }, [lines.length === 0 ? 0 : null]);

  return (
    <div className="demo-window">
      <div className="demo-titlebar">
        <div className="demo-dot red" />
        <div className="demo-dot yellow" />
        <div className="demo-dot green" />
        <span className="demo-title">OpenClaude</span>
      </div>
      <div className="demo-body">
        <div className="demo-messages">
          {lines.map((l, i) => (
            <div key={i} className={`demo-msg demo-msg-${l.role}`}>
              {l.role === 'user' && <span className="demo-avatar-u">You</span>}
              {l.role === 'ai' && <span className="demo-avatar-ai">◆</span>}
              <span className="demo-text">{l.text}</span>
            </div>
          ))}
          {lines.length > 0 && lines.length < DEMO_LINES.length && (
            <div className="demo-cursor" />
          )}
        </div>
        <div className="demo-preview">
          <div className="demo-preview-label">Live Preview</div>
          <div className="demo-preview-canvas">
            <div className="demo-snake-grid">
              {Array.from({ length: 25 }).map((_, i) => (
                <div key={i} className={`demo-cell ${[7, 8, 9, 10, 15].includes(i) ? 'demo-snake' : i === 3 ? 'demo-food' : ''}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="landing">
      {/* NAV */}
      <nav className="land-nav">
        <div className="land-nav-inner">
          <div className="land-logo">
            <div className="land-logo-icon">◆</div>
            <span>OpenClaude</span>
          </div>
          <div className="land-nav-links">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#pricing">Pricing</a>
          </div>
          <div className="land-nav-cta">
            {user ? (
              <button className="btn-primary" onClick={() => navigate('/app')}>
                Open App →
              </button>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">Sign In</Link>
                <Link to="/login" className="btn-primary" onClick={() => sessionStorage.setItem('authMode', 'register')}>
                  Get Started Free
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="land-hero">
        <div className="land-hero-grid" />
        <div className="land-hero-glow1" />
        <div className="land-hero-glow2" />
        <div className="land-hero-content">
          <div className="land-badge">
            <span className="land-badge-dot" />
            Open Source · Any LLM · No Limits
          </div>
          <h1 className="land-headline">
            The AI coding agent<br />
            <span className="land-headline-grad">for everyone</span>
          </h1>
          <p className="land-subhead">
            Build websites, apps, games and tools by chatting with any AI model.<br className="land-br" />
            Switch providers instantly. See results live. Own your code.
          </p>
          <div className="land-cta-row">
            <Link to="/login" className="btn-hero-primary">
              Start Building Free →
            </Link>
            <a href="#features" className="btn-hero-ghost">
              See Features
            </a>
          </div>
        </div>
        <div className="land-demo-wrap">
          <DemoWindow />
        </div>
      </section>

      {/* PROVIDERS */}
      <section className="land-providers">
        <p className="land-section-label">Works with every major AI provider</p>
        <div className="land-provider-rail">
          {[...PROVIDERS, ...PROVIDERS].map((p, i) => (
            <div key={i} className="land-provider-chip">
              <span className="land-provider-icon" style={{ color: p.color }}>{p.icon}</span>
              <span>{p.name}</span>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="land-section" id="features">
        <div className="land-section-inner">
          <p className="land-eyebrow">Features</p>
          <h2 className="land-section-h">Everything you need to build</h2>
          <p className="land-section-sub">
            OpenClaude packs every tool a developer needs into one seamless chat experience.
          </p>
          <div className="land-features-grid">
            {FEATURES.map((f, i) => (
              <div key={i} className="land-feature-card">
                <div className="land-feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="land-section land-how" id="how">
        <div className="land-section-inner">
          <p className="land-eyebrow">How it works</p>
          <h2 className="land-section-h">Go from idea to app in minutes</h2>
          <div className="land-steps">
            {STEPS.map((s, i) => (
              <div key={i} className="land-step">
                <div className="land-step-num">{s.n}</div>
                <div className="land-step-body">
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
                {i < STEPS.length - 1 && <div className="land-step-arrow">→</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section className="land-section" id="pricing">
        <div className="land-section-inner">
          <p className="land-eyebrow">Pricing</p>
          <h2 className="land-section-h">Simple, transparent pricing</h2>
          <p className="land-section-sub">
            Bring your own API keys — you only pay for what you use. No AI markup.
          </p>
          <div className="land-pricing-grid">
            {PLANS.map((plan, i) => (
              <div key={i} className={`land-plan-card ${plan.ctaStyle === 'primary' ? 'land-plan-featured' : ''}`}>
                {plan.badge && <div className="land-plan-badge">{plan.badge}</div>}
                <div className="land-plan-name">{plan.name}</div>
                <div className="land-plan-price">
                  <span className="land-plan-amount">{plan.price}</span>
                  <span className="land-plan-period">{plan.period}</span>
                </div>
                <p className="land-plan-desc">{plan.desc}</p>
                <ul className="land-plan-features">
                  {plan.features.map((f, j) => (
                    <li key={j}>
                      <span className="land-check">✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/login"
                  className={plan.ctaStyle === 'primary' ? 'btn-primary land-plan-cta' : 'btn-outline land-plan-cta'}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="land-cta-banner">
        <div className="land-cta-banner-glow" />
        <div className="land-cta-banner-inner">
          <h2>Ready to build something amazing?</h2>
          <p>Join thousands of developers using OpenClaude to bring ideas to life.</p>
          <Link to="/login" className="btn-hero-primary">
            Start Building Free →
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="land-footer">
        <div className="land-footer-inner">
          <div className="land-footer-logo">
            <div className="land-logo-icon">◆</div>
            <span>OpenClaude</span>
          </div>
          <div className="land-footer-links">
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <Link to="/login">Sign In</Link>
            <a href="https://github.com" target="_blank" rel="noreferrer">GitHub</a>
          </div>
          <p className="land-footer-copy">© 2025 OpenClaude. Open source and forever free to self-host.</p>
        </div>
      </footer>
    </div>
  );
}
