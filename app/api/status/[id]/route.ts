import { NextRequest, NextResponse } from 'next/server';
import { getProcessingStatus } from '@/lib/pipeline';
import logger from '@/lib/logger';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const jobId = params.id;

    logger.info({ jobId }, 'Status check requested');

    const status = await getProcessingStatus(jobId);

    return NextResponse.json(status, { status: 200 });
  } catch (error) {
    const errorMessage = String(error);
    logger.error({ error, jobId: params.id }, 'Failed to get status');

    // Check for specific error types
    if (errorMessage.includes('not found')) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to get status', details: errorMessage },
      { status: 500 }
    );
  }
}
