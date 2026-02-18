export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface PredictionMeta {
  predictionId: string;
  style: string;
  viewTypes: string[];
}

export interface Job {
  id: string;
  uploadId: string;
  fileUrl?: string;
  status: JobStatus;
  progress: number;
  currentStep: string;
  createdAt: string;
  updatedAt: string;
  error: string | null;
  results: JobResults | null;
  // Async prediction tracking
  predictions?: PredictionMeta[];
  pendingPredictions?: number;
  completedPredictions?: number;
}

export interface JobResults {
  segmentation: SegmentationResult;
  visualizations: VisualizationResult[];
  model3D: Model3DResult | null;
}

export interface SegmentationResult {
  maskUrl: string;
  contoursUrl: string;
  roomData: Room[];
}

export interface VisualizationResult {
  style: string;
  viewType: string;
  imageUrl: string;
  thumbnailUrl: string;
}

export interface Model3DResult {
  glbUrl: string;
  previewUrl: string;
  viewerUrl: string;
}

export interface Room {
  id: number;
  class: string;
  bbox: [number, number, number, number];
  area: number;
}
