import { NextRequest, NextResponse } from 'next/server';
import { processFloorplan } from '@/lib/pipeline';
import { createJob } from '@/lib/queue';
import logger from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      uploadId,
      fileUrl,
      styles = ['modern', 'scandinavian', 'minimalist'],
      generate3D = true,
      useComfyUI = false,
    } = body;

    if (!uploadId || !fileUrl) {
      return NextResponse.json(
        { error: 'uploadId and fileUrl are required' },
        { status: 400 }
      );
    }

    logger.info({ uploadId, fileUrl, styles, generate3D, useComfyUI }, 'Processing request received');

    // Create job SYNCHRONOUSLY before returning 202 so client can poll status immediately
    await createJob(uploadId);

    // Start processing asynchronously (fire and forget)
    processFloorplan(uploadId, fileUrl, {
      styles,
      generate3D,
      useComfyUI,
    }).catch((error) => {
      logger.error({ error, uploadId }, 'Async processing failed');
    });

    // Return immediately with 202 Accepted
    // Client should poll /api/status/[uploadId] to check progress
    // Note: Currently returning uploadId as identifier, but processFloorplan
    // creates internal jobId. For MVP, client can poll with uploadId.
    return NextResponse.json(
      {
        message: 'Processing started',
        uploadId,
        estimatedTime: 120, // 2 minutes estimate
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
