import { createJob, updateJobStatus, saveJobResults, getJob } from './queue';
import {
  runFloorplanSegmentation,
  runControlNetVisualization,
  buildVisualizationPrompt,
} from './replicate';
import { generateWithComfyUI } from './comfyui-client';
import logger from './logger';
import type { JobResults } from '@/types/job';
import type { SegmentationData } from '@/types/segmentation';

/**
 * Main processing pipeline for floorplan visualization
 */
export async function processFloorplan(
  uploadId: string,
  fileUrl: string,
  options: {
    styles?: string[];
    generate3D?: boolean;
    useComfyUI?: boolean;
  } = {}
): Promise<string> {
  const {
    styles = ['modern', 'scandinavian', 'minimalist'],
    generate3D = true,
    useComfyUI = false,
  } = options;

  // Create job
  const jobId = await createJob(uploadId);
  logger.info({ jobId, uploadId, fileUrl }, 'Starting floorplan processing');

  try {
    // Step 1: Segmentation
    await updateJobStatus(jobId, 'processing', 10, 'Analyzing floorplan structure');
    const segmentation = await segmentFloorplan(fileUrl);

    // Step 2: Generate visualizations
    await updateJobStatus(jobId, 'processing', 30, 'Generating visualizations');
    const visualizations = await generateVisualizations(
      segmentation,
      styles,
      fileUrl,
      useComfyUI
    );

    // Step 3: Generate 3D model (optional)
    let model3D = null;
    if (generate3D) {
      await updateJobStatus(jobId, 'processing', 80, 'Creating 3D model');
      model3D = await generate3DModel(segmentation);
    }

    // Step 4: Save results
    await updateJobStatus(jobId, 'processing', 95, 'Finalizing results');
    const results: JobResults = {
      segmentation: {
        maskUrl: '', // TODO: Add mask URL from segmentation result
        contoursUrl: segmentation.contours || '',
        roomData: segmentation.rooms,
      },
      visualizations,
      model3D,
    };

    await saveJobResults(jobId, results);
    await updateJobStatus(jobId, 'completed', 100, 'Processing completed');

    logger.info({ jobId, results }, 'Floorplan processing completed');
    return jobId;
  } catch (error) {
    logger.error({ jobId, error }, 'Floorplan processing failed');
    await updateJobStatus(
      jobId,
      'failed',
      0,
      'Processing failed',
      String(error)
    );
    throw error;
  }
}

/**
 * Step 1: Segment floorplan to extract structure
 *
 * TODO: Use proper floorplan segmentation model instead of placeholder
 * Current implementation returns basic structure only
 */
async function segmentFloorplan(imageUrl: string): Promise<SegmentationData> {
  try {
    logger.info({ imageUrl }, 'Starting segmentation');

    // TODO: Use proper floorplan segmentation model
    // For now, using placeholder that returns basic structure
    const result = await runFloorplanSegmentation(imageUrl);

    // TODO: Generate contours using Canny edge detection (via ControlNet preprocessor)
    const contoursUrl = await generateContours(imageUrl);

    return {
      rooms: result.rooms || [],
      walls: result.walls || [],
      doors: result.doors || [],
      windows: result.windows || [],
      contours: contoursUrl,
    };
  } catch (error) {
    logger.error({ error, imageUrl }, 'Segmentation failed');
    throw new Error(`Segmentation failed: ${error}`);
  }
}

/**
 * Generate edge contours from floorplan image
 * Uses ControlNet Canny preprocessor via Replicate
 *
 * TODO: Implement actual Canny edge detection via Replicate
 * For MVP, returning original image as contours
 */
async function generateContours(imageUrl: string): Promise<string> {
  try {
    // Use Replicate's ControlNet Canny preprocessor
    // This extracts clean edge lines from the floorplan
    // Returns a black/white contour image

    // TODO: Implement actual Canny edge detection via Replicate
    // For MVP, return original image as contours
    logger.warn('Using original image as contours (TODO: implement Canny)');
    return imageUrl;
  } catch (error) {
    logger.error({ error, imageUrl }, 'Contour generation failed');
    return imageUrl; // Fallback to original
  }
}

/**
 * Step 2: Generate visualizations (9 images)
 * Generates all combinations of styles × views in parallel for performance
 * Error resilient: if one visualization fails, others continue
 */
async function generateVisualizations(
  segmentation: SegmentationData,
  styles: string[],
  originalPlanUrl: string,
  useComfyUI: boolean
): Promise<Array<{
  style: string;
  viewType: string;
  imageUrl: string;
  thumbnailUrl: string;
}>> {
  const views = ['top', 'isometric', 'perspective'] as const;
  const visualizations = [];

  logger.info(
    { styles, views, useComfyUI },
    'Generating visualizations'
  );

  // Generate all combinations in parallel
  const promises = styles.flatMap((style) =>
    views.map(async (viewType) => {
      try {
        let imageUrl: string;

        if (useComfyUI) {
          // Use ComfyUI for generation (no ControlNet, just text-to-image)
          const prompt = buildVisualizationPrompt(style, viewType);
          imageUrl = await generateWithComfyUI({
            prompt,
            width: 1024,
            height: 1024,
          });
        } else {
          // Use Replicate ControlNet for accurate structure preservation
          const prompt = buildVisualizationPrompt(style, viewType);
          imageUrl = await runControlNetVisualization({
            controlImageUrl: segmentation.contours || originalPlanUrl,
            prompt,
          });
        }

        logger.info({ style, viewType, imageUrl }, 'Visualization generated');

        // TODO: Generate actual thumbnail (resize to 256x256)
        return {
          style,
          viewType,
          imageUrl,
          thumbnailUrl: imageUrl, // TODO: generate actual thumbnail
        };
      } catch (error) {
        logger.error(
          { error, style, viewType },
          'Visualization generation failed'
        );
        throw error;
      }
    })
  );

  // Execute all generations in parallel
  const results = await Promise.allSettled(promises);

  // Collect successful results
  for (const result of results) {
    if (result.status === 'fulfilled') {
      visualizations.push(result.value);
    } else {
      logger.warn({ error: result.reason }, 'Visualization failed, skipping');
    }
  }

  if (visualizations.length === 0) {
    throw new Error('All visualizations failed');
  }

  return visualizations;
}

/**
 * Step 3: Generate 3D model from segmentation
 * Non-critical: if fails, pipeline continues without 3D model
 *
 * TODO: Implement lib/generate-3d.ts and use it here
 * Current implementation returns null placeholder
 */
async function generate3DModel(
  _segmentation: SegmentationData
): Promise<{
  glbUrl: string;
  previewUrl: string;
  viewerUrl: string;
} | null> {
  try {
    logger.info('Generating 3D model');

    // TODO: Implement lib/generate-3d.ts and use it here
    // - Convert segmentation.rooms/walls/doors/windows to Three.js geometry
    // - Generate parametric 3D mesh with proper scale
    // - Export to GLB format
    // - Generate preview image (top-down render)
    // - Return viewer URL for interactive 3D view

    logger.warn('3D generation not implemented yet, returning null');
    return null;
  } catch (error) {
    logger.error({ error }, '3D model generation failed');
    return null; // Non-critical, don't fail entire pipeline
  }
}

/**
 * Retry wrapper with exponential backoff
 * Useful for flaky external API calls (Replicate, ComfyUI)
 *
 * TODO: Use this wrapper for Replicate/ComfyUI API calls in generateVisualizations
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxRetries - 1) throw error;

      const delay = baseDelay * Math.pow(2, attempt);
      logger.warn(
        { attempt, delay, error },
        `Retry attempt ${attempt + 1}/${maxRetries}`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw new Error('Max retries exceeded');
}

/**
 * Get processing status
 */
export async function getProcessingStatus(jobId: string) {
  const job = await getJob(jobId);
  if (!job) {
    throw new Error(`Job ${jobId} not found`);
  }

  return {
    jobId: job.id,
    status: job.status,
    progress: job.progress,
    currentStep: job.currentStep,
    error: job.error,
    results: job.results,
  };
}

/**
 * Get final results
 */
export async function getProcessingResults(jobId: string) {
  const job = await getJob(jobId);
  if (!job) {
    throw new Error(`Job ${jobId} not found`);
  }

  if (job.status !== 'completed') {
    throw new Error(`Job ${jobId} is not completed yet (status: ${job.status})`);
  }

  return job.results;
}
