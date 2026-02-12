# Planus - AI Floor Plan Visualizer

Transform 2D floor plans into stunning 3D visualizations using AI.

## Features

- Upload 2D floor plans (PNG/JPEG)
- AI-powered segmentation and analysis
- Generate photorealistic visualizations in multiple styles (Modern, Scandinavian, Minimalist)
- View results in 3 projections (Top-down, Isometric, Perspective)
- Interactive 3D viewer powered by Three.js

## Technology Stack

### Frontend & Backend
- **Next.js 14** (App Router) - Fullstack framework
- **React 18** + **TypeScript** - UI development
- **Tailwind CSS** - Styling
- **React Three Fiber** - 3D visualization

### AI Models
- **Flux Klein** (self-hosted) - Image generation via ComfyUI/A1111
- **Replicate API** - Floor plan segmentation (fallback)

### Infrastructure
- **Vercel** - Hosting & serverless functions
- **Vercel Blob Storage** - File storage
- **Upstash Redis** - Job queue & caching

## Getting Started

### Prerequisites

- Node.js 20+
- npm or yarn
- Replicate API key
- ComfyUI/A1111 server (optional, for Flux Klein)
- Upstash Redis database
- Vercel account (for deployment)

### Installation

1. **Clone the repository**
   ```bash
   cd /Users/alexdeschin/IdeaProjects/planus
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local` and add your credentials:
   - `REPLICATE_API_TOKEN` - Get from https://replicate.com
   - `COMFYUI_SERVER_URL` - Your ComfyUI server endpoint (if available)
   - `UPSTASH_REDIS_REST_URL` - Get from https://upstash.com
   - `UPSTASH_REDIS_REST_TOKEN` - From Upstash console
   - `BLOB_READ_WRITE_TOKEN` - Auto-configured on Vercel

4. **Run development server**
   ```bash
   npm run dev
   ```

5. **Open in browser**
   ```
   http://localhost:3000
   ```

## Project Structure

```
planus/
├── app/                      # Next.js App Router
│   ├── api/                  # API routes
│   │   ├── upload/           # File upload endpoint
│   │   ├── process/          # Processing pipeline trigger
│   │   ├── status/[id]/      # Job status polling
│   │   └── results/[id]/     # Results fetching
│   ├── layout.tsx            # Root layout
│   ├── page.tsx              # Home page
│   └── globals.css           # Global styles
│
├── components/               # React components
│   └── ui/                   # UI primitives
│       ├── Button.tsx
│       ├── Card.tsx
│       └── Spinner.tsx
│
├── lib/                      # Core libraries (TODO)
│   ├── replicate.ts          # Replicate API client
│   ├── flux-client.ts        # Flux Klein client
│   ├── storage.ts            # Blob storage wrapper
│   ├── queue.ts              # Redis job queue
│   ├── pipeline.ts           # Processing orchestrator
│   └── generate-3d.ts        # Three.js 3D generator
│
├── types/                    # TypeScript types (TODO)
├── hooks/                    # React hooks (TODO)
└── public/                   # Static assets
```

## Development Roadmap

### Phase 1: Infrastructure (Current)
- [x] Project setup
- [x] Basic Next.js structure
- [x] Configuration files
- [ ] Storage integration
- [ ] Redis queue setup

### Phase 2: Core Features
- [ ] File upload API
- [ ] Processing pipeline
- [ ] Replicate integration
- [ ] Flux Klein integration
- [ ] 3D model generation

### Phase 3: Frontend
- [ ] Upload UI with drag & drop
- [ ] Processing status display
- [ ] Results gallery
- [ ] 3D viewer

### Phase 4: Testing & Deployment
- [ ] Unit tests
- [ ] Integration tests
- [ ] E2E tests
- [ ] Vercel deployment

## API Endpoints

### POST /api/upload
Upload a floor plan image.

**Request:** multipart/form-data with `file` field
**Response:** `{ uploadId: string, fileUrl: string }`

### POST /api/process
Start processing a floor plan.

**Request:**
```json
{
  "uploadId": "uuid",
  "styles": ["modern", "scandinavian", "minimalist"],
  "generate3D": true
}
```
**Response:** `{ jobId: string, status: string, estimatedTime: number }`

### GET /api/status/:jobId
Check processing status.

**Response:**
```json
{
  "jobId": "uuid",
  "status": "processing|completed|failed",
  "progress": 45,
  "currentStep": "generating_visualizations"
}
```

### GET /api/results/:jobId
Fetch processing results.

**Response:**
```json
{
  "jobId": "uuid",
  "status": "completed",
  "results": {
    "segmentation": { "maskUrl": "...", "roomData": [...] },
    "visualizations": [...],
    "model3D": { "glbUrl": "...", "viewerUrl": "/viewer/uuid" }
  }
}
```

## Configuration

### Environment Variables

See `.env.example` for all available configuration options.

Key settings:
- `USE_FLUX_KLEIN` - Enable/disable Flux Klein (fallback to Replicate)
- `ENABLE_3D_GENERATION` - Enable/disable 3D model generation
- `PROCESSING_TIMEOUT_MS` - Max processing time (default: 5 minutes)
- `MAX_FILE_SIZE_MB` - Max upload size (default: 10MB)

## Deployment

### Vercel (Recommended)

1. Push code to GitHub
2. Import repository in Vercel Dashboard
3. Configure environment variables
4. Deploy

The production URL will be automatically generated: `https://planus.vercel.app`

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## Support

For questions or issues, please open a GitHub issue.

---

Built with Next.js, React, and TypeScript.
