import { Redis } from '@upstash/redis';
import logger from './logger';
import type { Job, JobStatus, JobResults } from '@/types/job';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

const JOB_PREFIX = 'job:';
const JOB_TTL = 60 * 60 * 24 * 7; // 7 days

export async function createJob(uploadId: string): Promise<string> {
  // Use uploadId as jobId so client can poll /api/status/[uploadId] directly
  const jobId = uploadId;

  // Idempotent: return existing job if already created
  const existing = await redis.get<string>(`${JOB_PREFIX}${jobId}`);
  if (existing) {
    logger.info({ jobId }, 'Job already exists, skipping creation');
    return jobId;
  }

  const job: Job = {
    id: jobId,
    uploadId,
    status: 'pending',
    progress: 0,
    currentStep: 'initialized',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    error: null,
    results: null,
  };

  await redis.set(`${JOB_PREFIX}${jobId}`, JSON.stringify(job), {
    ex: JOB_TTL,
  });

  logger.info({ jobId, uploadId }, 'Job created');
  return jobId;
}

export async function getJob(jobId: string): Promise<Job | null> {
  const data = await redis.get<string>(`${JOB_PREFIX}${jobId}`);
  if (!data) {
    logger.warn({ jobId }, 'Job not found');
    return null;
  }

  return JSON.parse(data) as Job;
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

  await redis.set(`${JOB_PREFIX}${jobId}`, JSON.stringify(job), {
    ex: JOB_TTL,
  });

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

  await redis.set(`${JOB_PREFIX}${jobId}`, JSON.stringify(job), {
    ex: JOB_TTL,
  });

  logger.info({ jobId }, 'Job results saved');
}

export async function deleteJob(jobId: string): Promise<void> {
  await redis.del(`${JOB_PREFIX}${jobId}`);
  logger.info({ jobId }, 'Job deleted');
}
