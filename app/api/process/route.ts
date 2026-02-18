import { NextRequest, NextResponse } from 'next/server';
import { createJob, initPredictions, updateJobStatus } from '@/lib/queue';
import { createVirtualStagingPrediction } from '@/lib/replicate';
import logger from '@/lib/logger';

const VIEWS = ['top', 'isometric', 'perspective'];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      uploadId,
      fileUrl,
      styles = ['modern', 'scandinavian', 'minimalist'],
    } = body;

    if (!uploadId || !fileUrl) {
      return NextResponse.json(
        { error: 'uploadId and fileUrl are required' },
        { status: 400 }
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `https://${request.headers.get('host')}`;
    logger.info({ uploadId, fileUrl, styles, baseUrl }, 'Processing request received');

    // Create job synchronously so client can poll immediately
    // Store fileUrl in job for client-side 3D floor plan viewer
    await createJob(uploadId, fileUrl);
    await updateJobStatus(uploadId, 'processing', 5, 'Starting predictions');

    // Launch 1 prediction per style — virtual-staging doesn't differentiate views
    // The same image is used for all viewTypes of a given style
    const predictionMetas: Array<{ predictionId: string; style: string; viewTypes: string[] }> = [];

    await Promise.allSettled(
      (styles as string[]).map(async (style) => {
        try {
          const webhookUrl = `${baseUrl}/api/webhook/replicate?jobId=${uploadId}&style=${style}`;
          const predictionId = await createVirtualStagingPrediction({
            imageUrl: fileUrl,
            style,
            webhookUrl,
          });
          predictionMetas.push({ predictionId, style, viewTypes: VIEWS });
          logger.info({ predictionId, style }, 'Prediction launched');
        } catch (err) {
          logger.error({ err, style }, 'Failed to create prediction');
        }
      })
    );

    if (predictionMetas.length === 0) {
      await updateJobStatus(uploadId, 'failed', 0, 'Failed to start any predictions', 'All predictions failed to launch');
      return NextResponse.json({ error: 'Failed to start predictions' }, { status: 500 });
    }

    // Store prediction metadata in Redis — webhook will update as each completes
    await initPredictions(uploadId, predictionMetas);

    logger.info({ uploadId, predictions: predictionMetas.length }, 'All predictions launched');

    return NextResponse.json(
      {
        message: 'Processing started',
        uploadId,
        predictions: predictionMetas.length,
        estimatedTime: 120,
      },
      { status: 202 }
    );
  } catch (error) {
    logger.error({ error }, 'Failed to start processing');
    return NextResponse.json(
      { error: 'Failed to start processing', details: String(error) },
      { status: 500 }
    );
  }
}
