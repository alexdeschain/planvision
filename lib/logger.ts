// Simple logger that works in Next.js serverless environment
// No pino-pretty transport (causes worker thread issues)

const isDev = process.env.NODE_ENV === 'development';

const logger = {
  info: (data: any, message?: string) => {
    if (isDev) {
      console.log(`[INFO] ${message || ''}`, data);
    }
  },
  error: (data: any, message?: string) => {
    console.error(`[ERROR] ${message || ''}`, data);
  },
  warn: (data: any, message?: string) => {
    console.warn(`[WARN] ${message || ''}`, data);
  },
  debug: (data: any, message?: string) => {
    if (isDev) {
      console.debug(`[DEBUG] ${message || ''}`, data);
    }
  },
};

export default logger;
