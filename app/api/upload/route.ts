import { NextRequest, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { uploadFile } from '@/lib/storage';
import { validateImageFile } from '@/lib/utils';
import logger from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    // Validate file
    const validation = validateImageFile(file);
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    // Generate upload ID
    const uploadId = nanoid();

    // Convert File to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to Blob Storage
    const path = `uploads/${uploadId}/${file.name}`;
    const fileUrl = await uploadFile(buffer, path);

    logger.info({ uploadId, fileUrl, fileName: file.name }, 'File uploaded successfully');

    return NextResponse.json(
      {
        uploadId,
        fileUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    logger.error({ error }, 'Upload failed');
    return NextResponse.json(
      { error: 'Upload failed', details: String(error) },
      { status: 500 }
    );
  }
}
