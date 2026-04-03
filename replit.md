# OpenClaude Web

A web-based AI coding agent with multi-provider support — like Replit Agent but with your choice of AI model.

## Supported Providers

| Provider | Models |
|---|---|
| Anthropic | claude-opus-4-5, claude-sonnet-4-5, claude-haiku-3-5 |
| OpenAI | gpt-4o, gpt-4o-mini, gpt-4-turbo, o1 |
| Google Gemini | gemini-2.0-flash, gemini-1.5-pro, gemini-1.5-flash |
| OpenAI-Compatible | Groq, DeepSeek, Mistral, Ollama, LM Studio, Together AI, Perplexity, OpenRouter |

## Architecture

- **Backend**: `server.js` — Express.js on port 5000
  - `/api/chat` — SSE streaming with tool calling (Anthropic/OpenAI/Gemini)
  - `/api/chats` — list all chat sessions
  - `/api/chats/:id` DELETE — delete a chat and its workspace
  - `/api/files?chatId=` — list files for a specific chat
  - `/api/file?chatId=&path=` — read a file from a specific chat's workspace
  - `/api/reset` — reset a chat's workspace and conversation
  - `/api/download/:chatId` — download chat workspace as ZIP
  - `/preview/<chatId>/*` — serve per-chat workspace for live preview
- **Frontend**: `client/` — React + Vite app
  - `App.jsx` — main shell with sidebar, mobile nav, per-chat state management
  - `Sidebar.jsx` — chat history sidebar (drawer on mobile, fixed on desktop)
  - `Settings.jsx` — provider/model/API key configuration, saved to localStorage
  - `ChatPanel.jsx` — streaming chat with markdown + voice input (Web Speech API)
  - `PreviewPanel.jsx` — per-chat iframe preview with device modes + ZIP download
  - `FileExplorer.jsx` — file tree with code viewer
- **Workspace**: `workspace/<chatId>/` — per-chat AI-generated files (isolated)

## Features

- **Multi-chat**: Each conversation gets its own isolated workspace and preview
- **Chat sidebar**: Browse and switch between past chats; auto-titled from first message
- **Per-chat preview**: Preview panel shows only files from the active chat
- **Voice input**: Microphone button uses Web Speech API for voice-to-text
- **ZIP download**: Download any chat's project files as a ZIP archive
- **Mobile-first UI**: Full mobile layout with bottom nav (Chat / Preview / Files / New)
- **Draggable resizer**: Adjust chat panel width on desktop
- **Device preview modes**: Mobile (375px) / Tablet (768px) / Desktop in preview panel

## Environment Variables (Replit Secrets)

- `ANTHROPIC_API_KEY` — for Anthropic provider
- `OPENAI_API_KEY` — for OpenAI provider
- `GEMINI_API_KEY` — for Google Gemini

These are optional fallbacks — users can also enter keys directly in the Settings panel.

## Running

```bash
node server.js
```

## Building the client

```bash
cd client && npm install && npm run build
```
