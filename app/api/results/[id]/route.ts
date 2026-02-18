import { NextRequest, NextResponse } from 'next/server';
import { getProcessingResults } from '@/lib/pipeline';
import logger from '@/lib/logger';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const jobId = params.id;

    logger.info({ jobId }, 'Results fetch requested');

    const { results, fileUrl } = await getProcessingResults(jobId);

    return NextResponse.json(
      {
        jobId,
        status: 'completed',
        results,
        fileUrl,
      },
      { status: 200 }
    );
  } catch (error) {
    const errorMessage = String(error);
    logger.error({ error, jobId: params.id }, 'Failed to get results');

    // Check for specific error types
    if (errorMessage.includes('not found')) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    if (errorMessage.includes('not completed')) {
      return NextResponse.json(
        { error: 'Job is not completed yet', message: 'Please check status endpoint first' },
        { status: 425 } // 425 Too Early - standard HTTP status for premature requests
      );
    }

    return NextResponse.json(
      { error: 'Failed to get results', details: errorMessage },
      { status: 500 }
    );
  }
}
