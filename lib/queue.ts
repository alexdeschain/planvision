import { Redis } from '@upstash/redis';
import logger from './logger';
import type { Job, JobStatus, JobResults } from '@/types/job';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const JOB_PREFIX = 'job:';
const JOB_TTL = 60 * 60 * 24 * 7; // 7 days

export async function createJob(uploadId: string, fileUrl?: string): Promise<string> {
  // Use uploadId as jobId so client can poll /api/status/[uploadId] directly
  const jobId = uploadId;

  // Idempotent: return existing job if already created
  const existing = await redis.get<Job>(`${JOB_PREFIX}${jobId}`);
  if (existing) {
    logger.info({ jobId }, 'Job already exists, skipping creation');
    return jobId;
  }

  const job: Job = {
    id: jobId,
    uploadId,
    fileUrl,
    status: 'pending',
    progress: 0,
    currentStep: 'initialized',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    error: null,
    results: null,
  };

  // Upstash Redis handles JSON serialization automatically
  await redis.set(`${JOB_PREFIX}${jobId}`, job, { ex: JOB_TTL });

  logger.info({ jobId, uploadId }, 'Job created');
  return jobId;
}

export async function getJob(jobId: string): Promise<Job | null> {
  // Upstash Redis automatically deserializes JSON
  const job = await redis.get<Job>(`${JOB_PREFIX}${jobId}`);
  if (!job) {
    logger.warn({ jobId }, 'Job not found');
    return null;
  }
  return job;
}

export async function updateJobStatus(
  jobId: string,
  status: JobStatus,
  progress: number = 0,
  currentStep: string = '',
  error: string | null = null
): Promise<void> {
  const job = await getJob(jobId);
  if (!job) {
    throw new Error(`Job ${jobId} not found`);
  }

  job.status = status;
  job.progress = progress;
  job.currentStep = currentStep;
  job.updatedAt = new Date().toISOString();
  if (error) {
    job.error = error;
  }

  await redis.set(`${JOB_PREFIX}${jobId}`, job, { ex: JOB_TTL });

  logger.info({ jobId, status, progress, currentStep }, 'Job status updated');
}

export async function saveJobResults(
  jobId: string,
  results: JobResults
): Promise<void> {
  const job = await getJob(jobId);
  if (!job) {
    throw new Error(`Job ${jobId} not found`);
  }

  job.results = results;
  job.status = 'completed';
  job.progress = 100;
  job.updatedAt = new Date().toISOString();

  await redis.set(`${JOB_PREFIX}${jobId}`, job, { ex: JOB_TTL });

  logger.info({ jobId }, 'Job results saved');
}

export async function deleteJob(jobId: string): Promise<void> {
  await redis.del(`${JOB_PREFIX}${jobId}`);
  logger.info({ jobId }, 'Job deleted');
}

/**
 * Track async predictions for a job.
 * Stores total expected count and completed results.
 */
export async function initPredictions(
  jobId: string,
  predictions: Array<{ predictionId: string; style: string; viewTypes: string[] }>
): Promise<void> {
  const job = await getJob(jobId);
  if (!job) throw new Error(`Job ${jobId} not found`);

  job.pendingPredictions = predictions.length;
  job.completedPredictions = 0;
  job.predictions = predictions;
  job.updatedAt = new Date().toISOString();
  job.status = 'processing';
  job.currentStep = 'Generating visualizations';
  job.progress = 10;

  await redis.set(`${JOB_PREFIX}${jobId}`, job, { ex: JOB_TTL });
  logger.info({ jobId, count: predictions.length }, 'Predictions initialized');
}

/**
 * Record a completed prediction result.
 * If all predictions complete, marks job as completed.
 */
export async function completePrediction(
  jobId: string,
  predictionId: string,
  imageUrl: string
): Promise<void> {
  const job = await getJob(jobId);
  if (!job) throw new Error(`Job ${jobId} not found`);

  // Find matching prediction metadata
  const pred = (job.predictions || []).find((p: any) => p.predictionId === predictionId);

  // Initialize results array if needed
  if (!job.results) {
    job.results = { segmentation: { maskUrl: '', contoursUrl: '', roomData: [] }, visualizations: [], model3D: null };
  }

  if (pred) {
    for (const viewType of pred.viewTypes) {
      job.results.visualizations.push({
        style: pred.style,
        viewType,
        imageUrl,
        thumbnailUrl: imageUrl,
      });
    }
  }

  job.completedPredictions = (job.completedPredictions || 0) + 1;
  const total = job.pendingPredictions || 1;
  job.progress = 10 + Math.round((job.completedPredictions / total) * 85);
  job.updatedAt = new Date().toISOString();

  if (job.completedPredictions >= total) {
    job.status = 'completed';
    job.progress = 100;
    job.currentStep = 'Processing completed';
  } else {
    job.currentStep = `Generating visualizations (${job.completedPredictions}/${total})`;
  }

  await redis.set(`${JOB_PREFIX}${jobId}`, job, { ex: JOB_TTL });
  logger.info({ jobId, predictionId, completed: job.completedPredictions, total }, 'Prediction completed');
}
