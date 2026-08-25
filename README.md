# ⚡ AI Proposal Generator & Deal Closing Studio

An enterprise-grade, high-converting B2B Proposal Generator built with **Next.js 15**, **React 19**, **OpenAI Structured Outputs (Zod)**, **Puppeteer PDF Rendering**, and **MongoDB / Local Hybrid Persistence**.

Transform messy meeting transcripts, rough client notes, or unformatted scopes into **$5,000+ winning proposals** complete with executive summaries, milestones, itemized line items, payment schedules, terms, and pixel-perfect A4 vector PDFs in seconds.

---

## 🌟 Key Features

- **🤖 OpenAI Structured Outputs (`gpt-4o-mini` + Zod)**: Guarantees 100% deterministic, type-safe JSON extraction with zero hallucinated syntax or broken structures.
- **⚡ Smart Offline Fallback Engine**: Works instantly out of the box even without an OpenAI API key or internet connection using intelligent heuristic extraction.
- **📄 Pixel-Perfect Puppeteer PDF Generation**: Generates crisp, print-ready A4 vector PDFs via headless Chromium with custom page breaks, executive headers, and theme styling.
- **🎨 5 Executive Design Themes**:
  - `Executive Slate` (Corporate & Legal)
  - `Modern Indigo` (Tech, SaaS & Startups)
  - `Emerald Growth` (Finance & Marketing)
  - `Minimal Onyx` (Agencies & Luxury Brands)
  - `Royal Crimson` (High-Stakes & Strategy)
- **✏️ Live In-Line Proposal Editor**: Edit executive summaries, tweak milestone timelines, adjust line items, and recalculate payment schedules directly in real time.
- **💾 Hybrid Persistence**: Connect to **MongoDB** with Mongoose or enjoy zero-setup persistence via the automated `.data/proposals.json` local store fallback.
- **📊 Proposal Management Dashboard**: Search, filter, review, re-export, and delete archived proposals.
- **💳 SaaS-Ready Billing**: Built-in Lemon Squeezy modal, checkout flow, and webhook endpoint (`/api/billing/webhook`) for Pro tier upgrades.
- **🔑 Bring Your Own API Key (BYOK)**: Store custom OpenAI API keys safely in browser local storage or use server environment variables.

---

## 🛠️ Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router, Server Components & Route Handlers) |
| **Frontend** | React 19, TypeScript, Lucide Icons, Tailwind CSS |
| **AI Extraction** | OpenAI API (`gpt-4o-mini`), `openai/helpers/zod`, Zod 3.24 |
| **PDF Rendering** | Puppeteer 24 (Headless Chromium HTML-to-PDF Engine) |
| **Database** | MongoDB (Mongoose 8) + Local JSON Fallback Store |
| **Monetization** | Lemon Squeezy Integration & Webhooks |

---

## 🚀 Getting Started

### 1. Clone & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/your-username/ai-proposal-generator.git
cd ai-proposal-generator

# Install dependencies
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file in the root directory (or copy from `.env.example`):

```bash
cp .env.example .env.local
```

Configure the following variables in `.env.local`:

```env
# OpenAI API Configuration (Optional - fallback mode works without it)
OPENAI_API_KEY=your_openai_api_key_here

# MongoDB Database URI (Optional - local file store used if omitted)
MONGODB_URI=mongodb://localhost:27017/ai_proposal_generator

# Lemon Squeezy Monetization (Optional)
LEMON_SQUEEZY_API_KEY=
LEMON_SQUEEZY_STORE_ID=
LEMON_SQUEEZY_WEBHOOK_SECRET=

# Public App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## 📁 Project Structure

```
├── app/
│   ├── api/
│   │   ├── billing/
│   │   │   └── webhook/route.ts       # Lemon Squeezy webhook handler
│   │   └── proposals/
│   │       ├── [id]/route.ts          # Proposal GET / DELETE by ID
│   │       ├── export-pdf/route.ts    # Headless Puppeteer PDF generator
│   │       ├── generate/route.ts      # AI Structured Proposal Generator
│   │       └── route.ts               # List & Save Proposals (DB / Local)
│   ├── dashboard/page.tsx             # Saved proposals dashboard & search
│   ├── pricing/page.tsx               # SaaS pricing tiers & FAQ
│   ├── studio/page.tsx                # Interactive Proposal Studio & Editor
│   ├── layout.tsx                     # Root layout, fonts & metadata
│   ├── page.tsx                       # High-converting landing page
│   └── globals.css                    # Global design tokens & styles
├── components/
│   ├── ApiKeyModal.tsx                # BYOK OpenAI key management modal
│   ├── Footer.tsx                     # Global footer component
│   ├── LemonSqueezyModal.tsx          # Pro plan upgrade modal
│   ├── Navbar.tsx                     # Responsive navigation bar
│   └── ProposalPreview.tsx            # Live document preview, theme & PDF actions
├── lib/
│   ├── ai/
│   │   └── generator.ts               # OpenAI Zod parser & heuristic fallback
│   ├── db/
│   │   ├── connect.ts                 # Dual MongoDB & local file store adapter
│   │   └── models/                    # Mongoose schemas (Proposal, User)
│   ├── pdf/
│   │   └── puppeteer.ts               # HTML/CSS template to A4 vector PDF engine
│   └── schema/
│       └── proposal.ts                # Zod schemas, TypeScript types & themes
└── public/                            # Static assets
```

---

## 🔌 API Reference

### 1. Generate Proposal
**`POST /api/proposals/generate`**

Generate a structured proposal from raw notes.

**Request Body:**
```json
{
  "prompt": "Build an AI customer support bot for NovaMart with RAG and human handoff. Budget $4,500, 3 weeks.",
  "clientName": "NovaMart",
  "contractorName": "Studio Horizon Solutions",
  "contractorContact": "hello@studiohorizon.dev",
  "tone": "executive",
  "customApiKey": "sk-..." // Optional BYOK key
}
```

**Response:**
```json
{
  "success": true,
  "proposal": {
    "proposalTitle": "NovaMart Conversational AI Support & Automation System",
    "clientName": "NovaMart",
    "executiveSummary": "...",
    "projectScope": {
      "overview": "...",
      "deliverables": ["..."],
      "exclusions": ["..."]
    },
    "timelineWeeks": 3,
    "milestones": [ ... ],
    "lineItems": [ ... ],
    "pricingSummary": {
      "subtotal": 4500,
      "totalCost": 4500,
      "currency": "USD",
      "paymentSchedule": [ ... ]
    },
    "termsAndConditions": [ ... ],
    "roiPitch": "...",
    "callToAction": "..."
  },
  "source": "openai" // or "fallback"
}
```

---

### 2. Export A4 Vector PDF
**`POST /api/proposals/export-pdf`**

Compiles the proposal and theme into an A4 PDF document stream.

**Request Body:**
```json
{
  "proposal": { ... },
  "theme": "slate" // "slate" | "indigo" | "emerald" | "onyx" | "crimson"
}
```

**Response:**
- `Content-Type: application/pdf`
- Direct binary PDF stream download.

---

### 3. List & Save Proposals
- **`GET /api/proposals`**: Returns all saved proposals with pagination and metadata.
- **`POST /api/proposals`**: Saves a newly finalized proposal into MongoDB or `.data/proposals.json`.
- **`DELETE /api/proposals/:id`**: Removes a proposal by ID.

---

## 🎨 Theme Customization

You can switch between 5 themes dynamically:

```typescript
export type ThemeType = 'slate' | 'indigo' | 'emerald' | 'onyx' | 'crimson';
```

Each theme customizes:
- Primary & Secondary brand colors
- Badges, borders, and callout tints
- Typography pairing (`Inter`, `Outfit`, `Plus Jakarta Sans`)
- Print-ready PDF headers and dividers

---

## 🛡️ Zero-Hallucination Guarantee

Unlike naive LLM wrappers that return loose markdown or unstructured text, this system enforces strict adherence to [`ProposalSchema`](file:///c:/Users/HARSHVARDHAN/Desktop/Projects/lib/schema/proposal.ts):
- Line item rates strictly sum to the subtotal and total cost.
- Payment milestone percentages always balance to 100%.
- Deliverables and exclusions are discrete arrays for contract clarity.

---

## 🚢 Production Deployment

### Deploy on Vercel
1. Push this repository to GitHub / GitLab.
2. Import the project into [Vercel](https://vercel.com).
3. Set your environment variables (`OPENAI_API_KEY`, `MONGODB_URI`, etc.).
4. Deploy!

> **Note for Serverless Puppeteer**: For serverless environments like AWS Lambda or Vercel, consider using `@sparticuz/chromium` or a hosted browserless endpoint (e.g., Browserless.io) if native Chromium exceeds bundle size limits.

---

## 📄 License

This project is open-source and licensed under the [MIT License](LICENSE).
