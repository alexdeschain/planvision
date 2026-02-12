import { put, del, list } from '@vercel/blob';
import * as fs from 'fs/promises';
import * as path from 'path';
import logger from './logger';

const USE_LOCAL_STORAGE = !process.env.BLOB_READ_WRITE_TOKEN;

// Local storage for development
async function uploadFileLocal(
  file: string | ReadableStream | Blob | ArrayBuffer | Buffer,
  filePath: string
): Promise<string> {
  const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
  await fs.mkdir(uploadsDir, { recursive: true });

  const fileName = filePath.replace(/^uploads\//, '');
  const localPath = path.join(uploadsDir, fileName);

  // Ensure subdirectories exist
  await fs.mkdir(path.dirname(localPath), { recursive: true });

  // Convert to Buffer
  let buffer: Buffer;
  if (Buffer.isBuffer(file)) {
    buffer = file;
  } else if (file instanceof ArrayBuffer) {
    buffer = Buffer.from(file);
  } else if (file instanceof Blob) {
    const arrayBuffer = await file.arrayBuffer();
    buffer = Buffer.from(arrayBuffer);
  } else {
    throw new Error('Unsupported file type for local storage');
  }

  await fs.writeFile(localPath, buffer);

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  const url = `${baseUrl}/uploads/${fileName}`;

  logger.info({ url, path: filePath }, 'File uploaded to local storage');
  return url;
}

export async function uploadFile(
  file: string | ReadableStream | Blob | ArrayBuffer | Buffer,
  filePath: string
): Promise<string> {
  try {
    if (USE_LOCAL_STORAGE) {
      return await uploadFileLocal(file, filePath);
    }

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
    if (USE_LOCAL_STORAGE) {
      // Extract file path from URL
      const urlObj = new URL(url);
      const filePath = path.join(process.cwd(), 'public', urlObj.pathname);
      await fs.unlink(filePath);
      logger.info({ url }, 'File deleted from local storage');
      return;
    }

    await del(url);
    logger.info({ url }, 'File deleted from Blob storage');
  } catch (error) {
    logger.error({ error, url }, 'Failed to delete file');
    throw new Error(`Failed to delete file: ${error}`);
  }
}

export async function listFiles(prefix: string): Promise<string[]> {
  try {
    if (USE_LOCAL_STORAGE) {
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads', prefix);
      try {
        const files = await fs.readdir(uploadsDir, { recursive: true });
        const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
        return files
          .filter((f: any) => typeof f === 'string')
          .map((f: string) => `${baseUrl}/uploads/${prefix}/${f}`);
      } catch {
        return [];
      }
    }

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
