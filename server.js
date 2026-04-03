import express from 'express';
import cors from 'cors';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { dirname, join, extname } from 'path';
import fs from 'fs/promises';
import { existsSync, mkdirSync } from 'fs';
import { spawn } from 'child_process';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import archiver from 'archiver';
import {
  initDb, pool,
  createUser, getUserByEmail, getUserById,
  createChat, updateChat as updateChatDb, getUserChats, deleteChatDb
} from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE_WORKSPACE = join(__dirname, 'workspace');

if (!existsSync(BASE_WORKSPACE)) mkdirSync(BASE_WORKSPACE, { recursive: true });

// Init DB tables
await initDb();

const app = express();
app.use(cors({ credentials: true, origin: true }));
app.use(express.json({ limit: '10mb' }));

// Sessions
const PgSession = connectPgSimple(session);
app.use(session({
  store: new PgSession({ pool, createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET || 'openclaude-session-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    httpOnly: true,
    maxAge: 30 * 24 * 60 * 60 * 1000
  }
}));

app.use('/preview', express.static(BASE_WORKSPACE));
app.use(express.static(join(__dirname, 'client/dist')));

const conversations = new Map();

function requireAuth(req, res, next) {
  if (!req.session?.userId) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

function getWorkspaceDir(chatId) {
  const dir = join(BASE_WORKSPACE, chatId);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

/* ───────────────── Auth routes ───────────────── */

app.get('/api/auth/me', async (req, res) => {
  if (!req.session?.userId) return res.json({ user: null });
  const user = await getUserById(req.session.userId);
  res.json({ user });
});

app.post('/api/auth/register', async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) return res.status(400).json({ error: 'All fields are required' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (!/^[a-zA-Z0-9_]+$/.test(username)) return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await createUser({ username: username.toLowerCase(), email: email.toLowerCase(), passwordHash });
    req.session.userId = user.id;
    res.json({ user });
  } catch (err) {
    if (err.code === '23505') {
      if (err.detail?.includes('email')) return res.status(400).json({ error: 'An account with this email already exists' });
      if (err.detail?.includes('username')) return res.status(400).json({ error: 'This username is taken' });
    }
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  const user = await getUserByEmail(email.toLowerCase());
  if (!user) return res.status(401).json({ error: 'Invalid email or password' });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

  req.session.userId = user.id;
  const { password_hash, ...safeUser } = user;
  res.json({ user: safeUser });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

/* ───────────────── Chat management endpoints ───────────────── */

app.get('/api/chats', requireAuth, async (req, res) => {
  try {
    const chats = await getUserChats(req.session.userId);
    res.json({ chats });
  } catch { res.json({ chats: [] }); }
});

app.post('/api/chats', requireAuth, async (req, res) => {
  const { id, title } = req.body;
  if (!id) return res.status(400).json({ error: 'id required' });
  try {
    const chat = await createChat({ id, userId: req.session.userId, title: title || 'New Chat' });
    getWorkspaceDir(id);
    res.json({ chat });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/chats/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { title, preview_file } = req.body;
  try {
    const chat = await updateChatDb({ id, title, previewFile: preview_file });
    res.json({ chat });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/chats/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  conversations.delete(id);
  try {
    await deleteChatDb(id);
    await fs.rm(join(BASE_WORKSPACE, id), { recursive: true, force: true });
    res.json({ success: true });
  } catch { res.json({ success: false }); }
});

/* ───────────────── File endpoints ───────────────── */

app.get('/api/files', requireAuth, async (req, res) => {
  const { chatId } = req.query;
  if (!chatId) return res.json({ files: [] });
  const dir = getWorkspaceDir(chatId);
  res.json({ files: await listFilesRecursive(dir, dir) });
});

app.get('/api/file', requireAuth, async (req, res) => {
  try {
    const { path: rel, chatId } = req.query;
    if (!rel || !chatId) return res.status(400).json({ error: 'path and chatId params required' });
    const content = await fs.readFile(join(getWorkspaceDir(chatId), rel), 'utf-8');
    res.json({ content });
  } catch { res.status(404).json({ error: 'File not found' }); }
});

app.post('/api/reset', requireAuth, async (req, res) => {
  const { conversationId } = req.body;
  if (conversationId) {
    conversations.delete(conversationId);
    try {
      await fs.rm(getWorkspaceDir(conversationId), { recursive: true, force: true });
      mkdirSync(getWorkspaceDir(conversationId), { recursive: true });
    } catch {}
  }
  res.json({ success: true });
});

app.get('/api/download/:chatId', requireAuth, async (req, res) => {
  const { chatId } = req.params;
  const workspaceDir = join(BASE_WORKSPACE, chatId);
  if (!existsSync(workspaceDir)) return res.status(404).json({ error: 'Chat not found' });

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="project-${chatId.slice(0, 8)}.zip"`);

  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.on('error', (err) => { res.status(500).send(err.message); });
  archive.pipe(res);
  archive.directory(workspaceDir, false, (entry) => entry.name.startsWith('.') ? false : entry);
  archive.finalize();
});

/* ───────────────── Tool definitions ───────────────── */

const TOOLS_ANTHROPIC = [
  { name: 'create_file', description: 'Create or overwrite a file in the project workspace.', input_schema: { type: 'object', properties: { path: { type: 'string', description: 'File path relative to workspace root (e.g., "index.html", "styles/main.css")' }, content: { type: 'string', description: 'Full content to write to the file' } }, required: ['path', 'content'] } },
  { name: 'read_file', description: 'Read the content of an existing file from the workspace.', input_schema: { type: 'object', properties: { path: { type: 'string', description: 'File path relative to workspace root' } }, required: ['path'] } },
  { name: 'list_files', description: 'List all files currently in the workspace.', input_schema: { type: 'object', properties: {} } },
  { name: 'execute_command', description: 'Execute a shell command in the workspace directory.', input_schema: { type: 'object', properties: { command: { type: 'string', description: 'Shell command to run' } }, required: ['command'] } },
  { name: 'delete_file', description: 'Delete a file from the workspace.', input_schema: { type: 'object', properties: { path: { type: 'string', description: 'File path relative to workspace root' } }, required: ['path'] } },
  { name: 'update_file', description: 'Update specific lines or sections of an existing file, merging changes without replacing everything.', input_schema: { type: 'object', properties: { path: { type: 'string', description: 'File path relative to workspace root' }, old_content: { type: 'string', description: 'The exact text to find and replace' }, new_content: { type: 'string', description: 'The replacement text' } }, required: ['path', 'old_content', 'new_content'] } },
];

const TOOLS_OPENAI = TOOLS_ANTHROPIC.map(t => ({
  type: 'function',
  function: { name: t.name, description: t.description, parameters: t.input_schema }
}));

function toGeminiType(type) {
  const map = { object: 'OBJECT', string: 'STRING', array: 'ARRAY', boolean: 'BOOLEAN', number: 'NUMBER', integer: 'INTEGER' };
  return map[type] || type;
}
function toGeminiSchema(schema) {
  if (!schema || typeof schema !== 'object') return schema;
  const r = { ...schema };
  if (r.type) r.type = toGeminiType(r.type);
  if (r.properties) r.properties = Object.fromEntries(Object.entries(r.properties).map(([k, v]) => [k, toGeminiSchema(v)]));
  if (r.items) r.items = toGeminiSchema(r.items);
  return r;
}
const TOOLS_GEMINI = TOOLS_ANTHROPIC.map(t => ({
  name: t.name, description: t.description, parameters: toGeminiSchema(t.input_schema)
}));

/* ───────────────── System Prompt ───────────────── */

const SYSTEM_PROMPT = `You are an expert full-stack developer and creative coding agent — like Replit Agent or Cursor. You help users build websites, web apps, games, tools, and anything else they can imagine.

When a user asks you to build something:
1. Think through what's needed
2. Use your tools to create all necessary files in the workspace
3. Build complete, polished, production-quality projects

TOOLS AVAILABLE:
- create_file(path, content): Create or update any file
- update_file(path, old_content, new_content): Surgically update just a part of an existing file
- read_file(path): Read an existing file
- list_files(): See all workspace files
- execute_command(command): Run shell commands (npm, node, python, etc.)
- delete_file(path): Remove files

BUILDING RULES:
- Always create index.html as the entry point for web projects
- Use modern, beautiful design — clean layouts, good typography, subtle gradients, smooth animations
- Make everything mobile-responsive from the start
- Write semantic HTML5, modern CSS3 (flexbox, grid, variables, animations), clean vanilla JS or React
- Add real content and interactions — no placeholders or dummy text
- Build complete features, not skeletons
- For data-heavy apps: use localStorage or IndexedDB to persist state
- For interactive games: use requestAnimationFrame and canvas for smooth 60fps gameplay
- For dashboards: use Chart.js CDN for beautiful charts

DESIGN PRINCIPLES:
- Use a consistent color palette and font hierarchy
- Add hover states, transitions, and micro-interactions
- Make UIs feel premium and polished
- Use CSS custom properties for theming
- Support both light and dark color schemes where appropriate

ADVANCED PATTERNS:
- For React apps: include React + ReactDOM via CDN, use hooks
- For animations: use CSS animations, Web Animations API, or GSAP CDN
- For 3D: use Three.js CDN
- For maps: use Leaflet CDN
- For markdown: use marked.js CDN

The user sees a LIVE PREVIEW of index.html in the preview panel — it updates automatically. Make it look impressive!

When done, briefly describe what you built and what the user can do with it.`;

/* ───────────────── Tool executor ───────────────── */

async function listFilesRecursive(dir, baseDir) {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files = [];
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      const full = join(dir, e.name);
      const rel = full.slice(baseDir.length + 1);
      if (e.isDirectory()) files.push(...await listFilesRecursive(full, baseDir));
      else files.push(rel);
    }
    return files;
  } catch { return []; }
}

async function executeTool(name, input, chatId) {
  const workspaceDir = getWorkspaceDir(chatId);
  try {
    switch (name) {
      case 'create_file': {
        const fp = join(workspaceDir, input.path);
        await fs.mkdir(dirname(fp), { recursive: true });
        await fs.writeFile(fp, input.content, 'utf-8');
        return { success: true, message: `Created ${input.path} (${input.content.length} chars)` };
      }
      case 'update_file': {
        const fp = join(workspaceDir, input.path);
        const existing = await fs.readFile(fp, 'utf-8');
        if (!existing.includes(input.old_content)) {
          return { success: false, error: `Could not find the specified text in ${input.path}. Use create_file to overwrite the whole file instead.` };
        }
        const updated = existing.replace(input.old_content, input.new_content);
        await fs.writeFile(fp, updated, 'utf-8');
        return { success: true, message: `Updated ${input.path}` };
      }
      case 'read_file': {
        const content = await fs.readFile(join(workspaceDir, input.path), 'utf-8');
        return { success: true, content };
      }
      case 'list_files': {
        const files = await listFilesRecursive(workspaceDir, workspaceDir);
        return { success: true, files: files.length ? files : ['(workspace is empty)'] };
      }
      case 'execute_command': {
        return new Promise(resolve => {
          const proc = spawn('bash', ['-c', input.command], { cwd: workspaceDir, timeout: 30000 });
          let out = '', err = '';
          proc.stdout.on('data', d => { out += d; });
          proc.stderr.on('data', d => { err += d; });
          proc.on('close', code => resolve({ success: code === 0, stdout: out.slice(0, 2000), stderr: err.slice(0, 1000), exitCode: code }));
          proc.on('error', e => resolve({ success: false, error: e.message }));
        });
      }
      case 'delete_file': {
        await fs.unlink(join(workspaceDir, input.path));
        return { success: true, message: `Deleted ${input.path}` };
      }
      default: return { error: `Unknown tool: ${name}` };
    }
  } catch (e) { return { error: e.message }; }
}

function notifyFile(input, chatId, send) {
  if (input?.path) {
    const ext = extname(input.path).toLowerCase();
    const previewPath = `${chatId}/${input.path}`;
    send({ type: 'file_changed', path: input.path, previewPath, isHtml: ext === '.html', chatId });
  }
}

/* ───────────────── Provider: Anthropic ───────────────── */

async function streamAnthropic(apiKey, model, history, chatId, send) {
  const client = new Anthropic({ apiKey });
  const messages = history.map(m => ({ role: m.role, content: m.content }));
  let finalText = '';
  let loop = true;

  while (loop) {
    const stream = client.messages.stream({ model, max_tokens: 8192, system: SYSTEM_PROMPT, tools: TOOLS_ANTHROPIC, messages });
    const content = [];
    let text = '', toolUse = null;

    for await (const ev of stream) {
      if (ev.type === 'content_block_start') {
        if (ev.content_block.type === 'text') text = '';
        else if (ev.content_block.type === 'tool_use') {
          toolUse = { id: ev.content_block.id, name: ev.content_block.name, inputStr: '' };
          send({ type: 'tool_start', tool: ev.content_block.name });
        }
      } else if (ev.type === 'content_block_delta') {
        if (ev.delta.type === 'text_delta') { text += ev.delta.text; send({ type: 'text', content: ev.delta.text }); }
        else if (ev.delta.type === 'input_json_delta' && toolUse) toolUse.inputStr += ev.delta.partial_json;
      } else if (ev.type === 'content_block_stop') {
        if (text) { content.push({ type: 'text', text }); finalText = text; text = ''; }
        if (toolUse) {
          let inp = {}; try { inp = JSON.parse(toolUse.inputStr); } catch {}
          content.push({ type: 'tool_use', id: toolUse.id, name: toolUse.name, input: inp });
          toolUse = null;
        }
      }
    }

    const final = await stream.finalMessage();
    messages.push({ role: 'assistant', content });

    if (final.stop_reason === 'tool_use') {
      const results = [];
      for (const b of content) {
        if (b.type !== 'tool_use') continue;
        const result = await executeTool(b.name, b.input, chatId);
        send({ type: 'tool_result', tool: b.name, input: b.input, result });
        if ((b.name === 'create_file' || b.name === 'update_file') && result.success) notifyFile(b.input, chatId, send);
        results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(result) });
      }
      messages.push({ role: 'user', content: results });
    } else loop = false;
  }
  return finalText;
}

/* ───────────────── Provider: OpenAI / Compatible ───────────────── */

async function streamOpenAI(apiKey, model, baseUrl, history, chatId, send) {
  const client = new OpenAI({ apiKey, baseURL: baseUrl || undefined });
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }, ...history.map(m => ({ role: m.role, content: m.content }))];
  let finalText = '';
  let loop = true;

  while (loop) {
    const callsAcc = {};
    let text = '';
    let finish = null;

    let streamReq;
    try {
      streamReq = await client.chat.completions.create({ model, messages, tools: TOOLS_OPENAI, stream: true });
    } catch {
      streamReq = await client.chat.completions.create({ model, messages, stream: true });
      loop = false;
      for await (const chunk of streamReq) {
        const delta = chunk.choices[0]?.delta;
        if (delta?.content) { text += delta.content; send({ type: 'text', content: delta.content }); }
      }
      finalText = text;
      return finalText;
    }

    for await (const chunk of streamReq) {
      const delta = chunk.choices[0]?.delta;
      if (!delta) continue;
      if (delta.content) { text += delta.content; send({ type: 'text', content: delta.content }); }
      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index;
          if (!callsAcc[idx]) callsAcc[idx] = { id: '', name: '', argStr: '', announced: false };
          if (tc.id) callsAcc[idx].id = tc.id;
          if (tc.function?.name) {
            callsAcc[idx].name = tc.function.name;
            if (!callsAcc[idx].announced) { callsAcc[idx].announced = true; send({ type: 'tool_start', tool: tc.function.name }); }
          }
          if (tc.function?.arguments) callsAcc[idx].argStr += tc.function.arguments;
        }
      }
      if (chunk.choices[0]?.finish_reason) finish = chunk.choices[0].finish_reason;
    }

    if (finish === 'tool_calls') {
      const calls = Object.values(callsAcc);
      messages.push({ role: 'assistant', content: text || null, tool_calls: calls.map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.argStr } })) });
      for (const c of calls) {
        let inp = {}; try { inp = JSON.parse(c.argStr); } catch {}
        const result = await executeTool(c.name, inp, chatId);
        send({ type: 'tool_result', tool: c.name, input: inp, result });
        if ((c.name === 'create_file' || c.name === 'update_file') && result.success) notifyFile(inp, chatId, send);
        messages.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(result) });
      }
    } else {
      finalText = text;
      loop = false;
    }
  }
  return finalText;
}

/* ───────────────── Provider: Google Gemini ───────────────── */

async function streamGemini(apiKey, model, history, chatId, send) {
  const genAI = new GoogleGenerativeAI(apiKey);
  const gemModel = genAI.getGenerativeModel({
    model, tools: [{ functionDeclarations: TOOLS_GEMINI }], systemInstruction: SYSTEM_PROMPT
  });
  const chatHistory = history.slice(0, -1).map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));
  const currentMsg = history[history.length - 1].content;
  const chat = gemModel.startChat({ history: chatHistory });
  let finalText = '';
  let loop = true;
  let msg = currentMsg;

  while (loop) {
    const result = await chat.sendMessage(msg);
    const response = result.response;
    const fnCalls = response.functionCalls?.() || [];

    if (fnCalls.length > 0) {
      const fnResponses = [];
      for (const fc of fnCalls) {
        send({ type: 'tool_start', tool: fc.name });
        const toolResult = await executeTool(fc.name, fc.args, chatId);
        send({ type: 'tool_result', tool: fc.name, input: fc.args, result: toolResult });
        if ((fc.name === 'create_file' || fc.name === 'update_file') && toolResult.success) notifyFile(fc.args, chatId, send);
        fnResponses.push({ functionResponse: { name: fc.name, response: { result: toolResult } } });
      }
      msg = fnResponses;
    } else {
      const text = response.text?.() || '';
      finalText = text;
      const chunkSize = 15;
      for (let i = 0; i < text.length; i += chunkSize) {
        send({ type: 'text', content: text.slice(i, i + chunkSize) });
        await new Promise(r => setTimeout(r, 8));
      }
      loop = false;
    }
  }
  return finalText;
}

/* ───────────────── Chat endpoint ───────────────── */

app.post('/api/chat', requireAuth, async (req, res) => {
  const { message, conversationId, provider = 'anthropic', apiKey: clientKey, model, baseUrl } = req.body;
  const chatId = conversationId;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const send = (data) => { try { res.write(`data: ${JSON.stringify(data)}\n\n`); } catch {} };

  const resolveKey = (envVar) => clientKey || process.env[envVar] || '';
  const anthropicKey = resolveKey('ANTHROPIC_API_KEY');
  const openaiKey = resolveKey('OPENAI_API_KEY');
  const geminiKey = resolveKey('GEMINI_API_KEY');
  const keyForProvider = { anthropic: anthropicKey, openai: openaiKey, gemini: geminiKey, compatible: clientKey || openaiKey };
  const activeKey = keyForProvider[provider] || clientKey || '';

  if (!activeKey) {
    const envNames = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY', compatible: 'API key' };
    send({ type: 'error', message: `No API key found for ${provider}. Add your ${envNames[provider] || 'API key'} in Settings.` });
    res.end();
    return;
  }

  if (!conversations.has(chatId)) conversations.set(chatId, []);
  const history = conversations.get(chatId);
  history.push({ role: 'user', content: message });
  getWorkspaceDir(chatId);

  try {
    let response = '';
    const selectedModel = model || getDefaultModel(provider);

    switch (provider) {
      case 'anthropic': response = await streamAnthropic(activeKey, selectedModel, history, chatId, send); break;
      case 'openai': response = await streamOpenAI(activeKey, selectedModel, null, history, chatId, send); break;
      case 'gemini': response = await streamGemini(activeKey, selectedModel, history, chatId, send); break;
      case 'compatible': response = await streamOpenAI(activeKey, selectedModel, baseUrl, history, chatId, send); break;
      default: send({ type: 'error', message: `Unknown provider: ${provider}` }); res.end(); return;
    }

    history.push({ role: 'assistant', content: response });

    const files = await listFilesRecursive(getWorkspaceDir(chatId), getWorkspaceDir(chatId));
    const htmlFile = files.find(f => f.endsWith('.html'));
    if (htmlFile) {
      await updateChatDb({ id: chatId, previewFile: htmlFile });
    }

    send({ type: 'done' });
  } catch (err) {
    send({ type: 'error', message: err.message });
  }
  res.end();
});

function getDefaultModel(provider) {
  const defaults = { anthropic: 'claude-opus-4-5', openai: 'gpt-4o', gemini: 'gemini-2.0-flash', compatible: 'gpt-4o' };
  return defaults[provider] || 'gpt-4o';
}

/* ───────────────── SPA fallback ───────────────── */

app.use((req, res) => {
  res.sendFile(join(__dirname, 'client/dist/index.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => console.log(`OpenClaude Web running on http://0.0.0.0:${PORT}`));
