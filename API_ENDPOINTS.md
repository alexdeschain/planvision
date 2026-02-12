# API Endpoints Documentation

## Overview

The Planus API provides 4 RESTful endpoints for floorplan processing:

1. **POST /api/upload** - Upload floorplan image
2. **POST /api/process** - Start processing pipeline
3. **GET /api/status/[id]** - Check processing status
4. **GET /api/results/[id]** - Retrieve final results

All endpoints return JSON responses and use standard HTTP status codes.

---

## 1. POST /api/upload

Upload a floorplan image to cloud storage.

**Endpoint:** `POST /api/upload`

**Request:**
- Content-Type: `multipart/form-data`
- Body: FormData with `file` field

**File Requirements:**
- Type: JPEG or PNG
- Max size: 10MB (configurable via `MAX_FILE_SIZE` env var)

**Response:**

Success (201):
```json
{
  "uploadId": "V1StGXR8_Z5jdHi6B-myT",
  "fileUrl": "https://blob.vercel-storage.com/uploads/V1StGXR8_Z5jdHi6B-myT/floorplan.png"
}
```

Error (400):
```json
{
  "error": "Invalid file type. Only JPEG and PNG are allowed."
}
```

Error (500):
```json
{
  "error": "Upload failed",
  "details": "Connection timeout"
}
```

**Example:**

```javascript
const formData = new FormData();
formData.append('file', fileInput.files[0]);

const response = await fetch('/api/upload', {
  method: 'POST',
  body: formData,
});

const data = await response.json();
console.log(data.uploadId, data.fileUrl);
```

**cURL:**
```bash
curl -X POST http://localhost:3000/api/upload \
  -F "file=@floorplan.png"
```

---

## 2. POST /api/process

Start asynchronous processing pipeline.

**Endpoint:** `POST /api/process`

**Request:**
```json
{
  "uploadId": "V1StGXR8_Z5jdHi6B-myT",
  "fileUrl": "https://blob.vercel-storage.com/.../floorplan.png",
  "styles": ["modern", "scandinavian", "minimalist"],
  "generate3D": true,
  "useComfyUI": false
}
```

**Parameters:**
- `uploadId` (required): ID from upload endpoint
- `fileUrl` (required): URL from upload endpoint
- `styles` (optional): Array of style names (default: `['modern', 'scandinavian', 'minimalist']`)
- `generate3D` (optional): Generate 3D model (default: `true`)
- `useComfyUI` (optional): Use ComfyUI instead of Replicate (default: `false`)

**Response:**

Success (202 Accepted):
```json
{
  "message": "Processing started",
  "uploadId": "V1StGXR8_Z5jdHi6B-myT",
  "estimatedTime": 120
}
```

Error (400):
```json
{
  "error": "uploadId and fileUrl are required"
}
```

**Example:**

```javascript
const response = await fetch('/api/process', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    uploadId: data.uploadId,
    fileUrl: data.fileUrl,
    styles: ['modern', 'industrial'],
    generate3D: true,
  }),
});

const result = await response.json();
// Poll /api/status/[uploadId] for progress
```

**cURL:**
```bash
curl -X POST http://localhost:3000/api/process \
  -H "Content-Type: application/json" \
  -d '{
    "uploadId": "V1StGXR8_Z5jdHi6B-myT",
    "fileUrl": "https://blob.vercel-storage.com/.../floorplan.png",
    "styles": ["modern"],
    "generate3D": true
  }'
```

**Important Notes:**

1. **Async Processing:** The endpoint returns immediately (202 Accepted) and processing continues in background
2. **Job Identifier:** Use the returned `uploadId` to poll status
3. **Serverless Limitations:**
   - Vercel free tier: 10 second timeout
   - Vercel Pro: 60 second timeout
   - Processing continues even after timeout if job was created
4. **Polling:** Client should poll `/api/status/[uploadId]` every 5-10 seconds

---

## 3. GET /api/status/[id]

Check processing status and progress.

**Endpoint:** `GET /api/status/{jobId}`

**Parameters:**
- `jobId` (URL param): Job ID (same as uploadId from /api/process)

**Response:**

Processing (200):
```json
{
  "jobId": "V1StGXR8_Z5jdHi6B-myT",
  "status": "processing",
  "progress": 45,
  "currentStep": "Generating visualizations",
  "error": null,
  "results": null
}
```

Completed (200):
```json
{
  "jobId": "V1StGXR8_Z5jdHi6B-myT",
  "status": "completed",
  "progress": 100,
  "currentStep": "Processing completed",
  "error": null,
  "results": {
    "segmentation": { ... },
    "visualizations": [ ... ],
    "model3D": { ... }
  }
}
```

Failed (200):
```json
{
  "jobId": "V1StGXR8_Z5jdHi6B-myT",
  "status": "failed",
  "progress": 30,
  "currentStep": "Generating visualizations",
  "error": "API rate limit exceeded",
  "results": null
}
```

Not Found (404):
```json
{
  "error": "Job not found"
}
```

**Status Values:**
- `pending` - Job created, not started
- `processing` - Currently processing
- `completed` - Successfully completed
- `failed` - Processing failed

**Example:**

```javascript
// Poll every 5 seconds
const pollStatus = async (jobId) => {
  const response = await fetch(`/api/status/${jobId}`);
  const data = await response.json();

  if (data.status === 'completed') {
    console.log('Done!', data.results);
    return true;
  }

  if (data.status === 'failed') {
    console.error('Failed:', data.error);
    return true;
  }

  console.log(`Progress: ${data.progress}% - ${data.currentStep}`);
  return false;
};

const interval = setInterval(async () => {
  const done = await pollStatus(uploadId);
  if (done) clearInterval(interval);
}, 5000);
```

**cURL:**
```bash
curl http://localhost:3000/api/status/V1StGXR8_Z5jdHi6B-myT
```

---

## 4. GET /api/results/[id]

Retrieve final processing results (only for completed jobs).

**Endpoint:** `GET /api/results/{jobId}`

**Parameters:**
- `jobId` (URL param): Job ID (same as uploadId)

**Response:**

Success (200):
```json
{
  "jobId": "V1StGXR8_Z5jdHi6B-myT",
  "status": "completed",
  "results": {
    "segmentation": {
      "maskUrl": "",
      "contoursUrl": "https://blob.vercel-storage.com/.../contours.png",
      "roomData": [
        {
          "id": 1,
          "class": "bedroom",
          "bbox": [100, 100, 300, 250],
          "area": 25.5
        }
      ]
    },
    "visualizations": [
      {
        "style": "modern",
        "viewType": "top",
        "imageUrl": "https://replicate.delivery/.../modern-top.png",
        "thumbnailUrl": "https://replicate.delivery/.../modern-top.png"
      },
      {
        "style": "modern",
        "viewType": "isometric",
        "imageUrl": "https://replicate.delivery/.../modern-iso.png",
        "thumbnailUrl": "https://replicate.delivery/.../modern-iso.png"
      }
    ],
    "model3D": null
  }
}
```

Job Not Completed (425 Too Early):
```json
{
  "error": "Job is not completed yet",
  "message": "Please check status endpoint first"
}
```

Not Found (404):
```json
{
  "error": "Job not found"
}
```

**Example:**

```javascript
const response = await fetch(`/api/results/${jobId}`);

if (response.status === 425) {
  // Job not ready yet, poll /api/status instead
  console.log('Still processing...');
  return;
}

const data = await response.json();
console.log('Visualizations:', data.results.visualizations);
console.log('Room data:', data.results.segmentation.roomData);
```

**cURL:**
```bash
curl http://localhost:3000/api/results/V1StGXR8_Z5jdHi6B-myT
```

---

## Complete Workflow Example

```javascript
async function processFloorplan(file) {
  // 1. Upload
  const formData = new FormData();
  formData.append('file', file);

  const uploadRes = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });
  const { uploadId, fileUrl } = await uploadRes.json();

  // 2. Start processing
  const processRes = await fetch('/api/process', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uploadId,
      fileUrl,
      styles: ['modern', 'scandinavian'],
      generate3D: true,
    }),
  });

  // 3. Poll status
  const poll = setInterval(async () => {
    const statusRes = await fetch(`/api/status/${uploadId}`);
    const status = await statusRes.json();

    console.log(`${status.progress}% - ${status.currentStep}`);

    if (status.status === 'completed') {
      clearInterval(poll);

      // 4. Get results
      const resultsRes = await fetch(`/api/results/${uploadId}`);
      const results = await resultsRes.json();

      console.log('Results:', results);
    }

    if (status.status === 'failed') {
      clearInterval(poll);
      console.error('Failed:', status.error);
    }
  }, 5000);
}
```

---

## Error Handling Best Practices

1. **Always check response status codes**
```javascript
const response = await fetch('/api/upload', { ... });
if (!response.ok) {
  const error = await response.json();
  throw new Error(error.error);
}
```

2. **Implement retry logic for 500 errors**
```javascript
async function fetchWithRetry(url, options, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    const response = await fetch(url, options);
    if (response.status !== 500) return response;
    await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i)));
  }
  throw new Error('Max retries exceeded');
}
```

3. **Set polling timeout**
```javascript
const maxPollTime = 5 * 60 * 1000; // 5 minutes
const startTime = Date.now();

const poll = setInterval(async () => {
  if (Date.now() - startTime > maxPollTime) {
    clearInterval(poll);
    console.error('Polling timeout');
  }
  // ... check status
}, 5000);
```

---

## Environment Variables

Required environment variables for API endpoints:

```bash
# Vercel Blob Storage
BLOB_READ_WRITE_TOKEN=vercel_blob_...

# Upstash Redis (for job queue)
UPSTASH_REDIS_REST_URL=https://...
UPSTASH_REDIS_REST_TOKEN=...

# Replicate API (for AI models)
REPLICATE_API_TOKEN=r8_...

# Optional: ComfyUI
COMFYUI_API_URL=http://localhost:8188
COMFYUI_API_KEY=...

# Optional: File size limit (bytes)
MAX_FILE_SIZE=10485760
```

---

## Rate Limits & Quotas

1. **Vercel Blob Storage:**
   - Free: 1GB storage, 100GB bandwidth/month
   - Pro: 100GB storage, 1TB bandwidth/month

2. **Upstash Redis:**
   - Free: 10k commands/day
   - Pro: 1M commands/month

3. **Replicate API:**
   - Pay-per-use
   - Rate limits: ~50 predictions/minute

4. **Vercel Serverless Functions:**
   - Free: 100k invocations/day, 100GB-hours
   - Timeout: 10s (free), 60s (pro)

---

## Troubleshooting

**Upload fails with 400:**
- Check file type (must be JPEG/PNG)
- Check file size (default max 10MB)

**Process returns 202 but status stays pending:**
- Check environment variables (REPLICATE_API_TOKEN, etc.)
- Check logs: `vercel logs` or console in dev mode

**Status check returns 404:**
- Job expired (TTL: 7 days in Redis)
- Wrong jobId format

**Results return 425:**
- Job still processing, keep polling /api/status
- Check if status is 'completed' before fetching results

**Serverless timeout:**
- Processing takes >10s (free tier) or >60s (pro tier)
- Job continues in background, keep polling
- Consider upgrading to Vercel Pro for longer timeout
