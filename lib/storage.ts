import { put, del, list } from '@vercel/blob';
import logger from './logger';

const USE_BLOB_STORAGE = !!process.env.BLOB_READ_WRITE_TOKEN;

// Blob Storage is required in production
function checkBlobStorage() {
  if (!USE_BLOB_STORAGE) {
    throw new Error(
      'BLOB_READ_WRITE_TOKEN is not configured. Please link Vercel Blob Storage to this project. Visit: https://vercel.com/dashboard → Storage → Create Blob Store'
    );
  }
}

export async function uploadFile(
  file: string | ReadableStream | Blob | ArrayBuffer | Buffer,
  filePath: string
): Promise<string> {
  try {
    checkBlobStorage();

    // Convert Buffer to Blob for Vercel Blob compatibility
    let fileData: string | ReadableStream | Blob | ArrayBuffer;
    if (Buffer.isBuffer(file)) {
      fileData = new Blob([new Uint8Array(file)]);
    } else {
      fileData = file;
    }

    const blob = await put(filePath, fileData, {
      access: 'public',
      addRandomSuffix: false,
    });

    logger.info({ url: blob.url, path: filePath }, 'File uploaded to Blob storage');
    return blob.url;
  } catch (error) {
    logger.error({ error, path: filePath }, 'Failed to upload file');
    throw new Error(`Failed to upload file: ${error}`);
  }
}

export async function deleteFile(url: string): Promise<void> {
  try {
    checkBlobStorage();
    await del(url);
    logger.info({ url }, 'File deleted from Blob storage');
  } catch (error) {
    logger.error({ error, url }, 'Failed to delete file');
    throw new Error(`Failed to delete file: ${error}`);
  }
}

export async function listFiles(prefix: string): Promise<string[]> {
  try {
    checkBlobStorage();
    const { blobs } = await list({ prefix });
    return blobs.map((blob) => blob.url);
  } catch (error) {
    logger.error({ error, prefix }, 'Failed to list files');
    throw new Error(`Failed to list files: ${error}`);
  }
}

// Helper для конвертации File в Buffer (для server-side)
export async function fileToBuffer(file: File): Promise<Buffer> {
  const arrayBuffer = await file.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
