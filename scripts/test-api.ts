/**
 * Simple API integration test script
 *
 * Usage:
 *   npm run dev (in one terminal)
 *   npx tsx scripts/test-api.ts path/to/floorplan.png (in another)
 *
 * Prerequisites:
 *   - .env.local configured with all required tokens
 *   - Next.js dev server running on port 3000
 */

import fs from 'fs';
import path from 'path';

const API_BASE = 'http://localhost:3000';

interface UploadResponse {
  uploadId: string;
  fileUrl: string;
}

interface ProcessResponse {
  message: string;
  uploadId: string;
  estimatedTime: number;
}

interface StatusResponse {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  currentStep: string;
  error: string | null;
  results: unknown | null;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function uploadFile(filePath: string): Promise<UploadResponse> {
  console.log(`\n[1/4] Uploading file: ${filePath}`);

  const fileBuffer = fs.readFileSync(filePath);
  const fileName = path.basename(filePath);

  const formData = new FormData();
  const blob = new Blob([fileBuffer], { type: 'image/png' });
  formData.append('file', blob, fileName);

  const response = await fetch(`${API_BASE}/api/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Upload failed: ${error.error}`);
  }

  const data = await response.json();
  console.log(`✓ Upload successful`);
  console.log(`  uploadId: ${data.uploadId}`);
  console.log(`  fileUrl: ${data.fileUrl}`);

  return data;
}

async function startProcessing(
  uploadId: string,
  fileUrl: string
): Promise<ProcessResponse> {
  console.log(`\n[2/4] Starting processing...`);

  const response = await fetch(`${API_BASE}/api/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uploadId,
      fileUrl,
      styles: ['modern'],
      generate3D: false, // Disable 3D for faster testing
      useComfyUI: false,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Process failed: ${error.error}`);
  }

  const data = await response.json();
  console.log(`✓ Processing started`);
  console.log(`  Estimated time: ${data.estimatedTime}s`);

  return data;
}

async function pollStatus(jobId: string): Promise<StatusResponse> {
  console.log(`\n[3/4] Polling status...`);

  const maxAttempts = 60; // 5 minutes max (60 * 5s)
  let attempts = 0;

  while (attempts < maxAttempts) {
    attempts++;

    const response = await fetch(`${API_BASE}/api/status/${jobId}`);

    if (response.status === 404) {
      throw new Error('Job not found');
    }

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Status check failed: ${error.error}`);
    }

    const data: StatusResponse = await response.json();

    process.stdout.write(
      `\r  [${attempts}] ${data.progress}% - ${data.currentStep}`.padEnd(80)
    );

    if (data.status === 'completed') {
      console.log('\n✓ Processing completed!');
      return data;
    }

    if (data.status === 'failed') {
      console.log('\n✗ Processing failed');
      throw new Error(`Processing failed: ${data.error}`);
    }

    await sleep(5000); // Poll every 5 seconds
  }

  throw new Error('Polling timeout (5 minutes)');
}

async function getResults(jobId: string): Promise<unknown> {
  console.log(`\n[4/4] Fetching results...`);

  const response = await fetch(`${API_BASE}/api/results/${jobId}`);

  if (response.status === 425) {
    throw new Error('Job not completed yet');
  }

  if (response.status === 404) {
    throw new Error('Job not found');
  }

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Results fetch failed: ${error.error}`);
  }

  const data = await response.json();
  console.log(`✓ Results retrieved`);

  return data;
}

async function main() {
  const filePath = process.argv[2];

  if (!filePath) {
    console.error('Usage: npx tsx scripts/test-api.ts <path-to-floorplan.png>');
    process.exit(1);
  }

  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  try {
    console.log('=== Planus API Integration Test ===');
    console.log(`API Base: ${API_BASE}`);

    // Step 1: Upload
    const uploadData = await uploadFile(filePath);

    // Step 2: Start processing
    const processData = await startProcessing(
      uploadData.uploadId,
      uploadData.fileUrl
    );

    // Step 3: Poll status
    const statusData = await pollStatus(uploadData.uploadId);

    // Step 4: Get results
    const results = await getResults(uploadData.uploadId);

    console.log('\n=== Test Summary ===');
    console.log(`Status: ${statusData.status}`);
    console.log(`Progress: ${statusData.progress}%`);
    console.log(`Results:`, JSON.stringify(results, null, 2));

    console.log('\n✓ All tests passed!');
    process.exit(0);
  } catch (error) {
    console.error('\n✗ Test failed:', error);
    process.exit(1);
  }
}

main();
