# Vaani Flow — India Runs on Voice

Adaptive, multilingual, voice-first business OS for Indian shopkeepers, wholesalers, and field service workers.

## Features
- **9 Regional UI Languages + 10 Regional Voice Languages** (Hindi, Hinglish, English, Marathi, Tamil, Telugu, Bengali, Gujarati, Punjabi, Kannada)
- **Voice-Enabled Auth & Google One-Tap Sign-In**
- **Adaptive Voice-First Onboarding & Workspace Customization**
- **Ollama Voice Agent (`vaaniflow` / `llama3`) + 4,512-Product Indian Grocery Catalog** (with auto-filled prices & GST slabs)
- **Quick Bill Builder** with live auto-suggestions, basic items dropdown, manual loose-item pricing, and plain white GST PDF invoices
- **Product Photo Scanner** (`YOLOv8` + Ollama `moondream` fallback)
- **Integrated Khatabook** with Day/Date filter, Profit/Loss, and Item-Level Logs
- **Field Worker Mode** with Site-Wise Material Tracker & English PDF Invoices
- **Staff Onboarding & Voice Learning Assistant**

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

To create the custom Ollama model:
```bash
ollama serve
npm run train:ollama
```

## Scripts
- `npm run dev` — Starts Express API (`:4000`) and Vite React app (`:5173`)
- `npm run build` — Type-checks and builds production assets
- `npm test` — Runs unit and end-to-end API tests
- `npm run train:ollama` — Creates the `vaaniflow` model in Ollama
