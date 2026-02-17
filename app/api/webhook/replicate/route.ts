import { NextRequest, NextResponse } from 'next/server';
import { completePrediction, updateJobStatus } from '@/lib/queue';
import logger from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get('jobId');
    const style = searchParams.get('style');
    const view = searchParams.get('view');

    if (!jobId || !style || !view) {
      return NextResponse.json({ error: 'Missing jobId, style, or view params' }, { status: 400 });
    }

    const body = await request.json();
    logger.info({ jobId, style, view, status: body.status }, 'Replicate webhook received');

    if (body.status === 'failed' || body.error) {
      logger.error({ jobId, style, view, error: body.error }, 'Prediction failed');
      // Still call completePrediction with empty URL to advance counter
      // so job can eventually complete even if some predictions fail
      await completePrediction(jobId, body.id, '');
      return NextResponse.json({ ok: true });
    }

    if (body.status !== 'succeeded') {
      // Only process completed predictions (webhook_events_filter: ['completed'])
      return NextResponse.json({ ok: true });
    }

    // Extract image URL from output
    let imageUrl: string = '';
    if (body.output) {
      if (typeof body.output === 'string') {
        imageUrl = body.output;
      } else if (Array.isArray(body.output)) {
        imageUrl = body.output[0] || '';
      } else if (body.output.image) {
        imageUrl = body.output.image;
      }
    }

    if (!imageUrl) {
      logger.warn({ jobId, style, view, output: body.output }, 'No image URL in prediction output');
      await completePrediction(jobId, body.id, '');
      return NextResponse.json({ ok: true });
    }

    logger.info({ jobId, style, view, imageUrl }, 'Prediction succeeded, saving result');
    await completePrediction(jobId, body.id, imageUrl);

    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error({ error }, 'Webhook processing failed');
    // Return 200 to prevent Replicate from retrying
    return NextResponse.json({ ok: true, error: String(error) });
  }
}
