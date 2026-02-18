// API Request/Response types
export interface UploadRequest {
  file: File;
}

export interface UploadResponse {
  uploadId: string;
  fileUrl: string;
}

export interface ProcessRequest {
  uploadId: string;
  fileUrl?: string;
  styles: string[];
  generate3D: boolean;
  useComfyUI?: boolean;
}

export interface ProcessResponse {
  jobId: string;
  status: 'processing' | 'completed' | 'failed';
  estimatedTime: number;
}

export interface StatusResponse {
  jobId: string;
  status: 'processing' | 'completed' | 'failed';
  progress: number;
  currentStep: string;
  error: string | null;
}

export interface ResultsResponse {
  jobId: string;
  status: string;
  fileUrl?: string;
  results: {
    segmentation: {
      maskUrl: string;
      roomData: Room[];
    };
    visualizations: Visualization[];
    model3D: {
      glbUrl: string;
      viewerUrl: string;
    } | null;
  };
}

export interface Visualization {
  style: string;
  viewType: 'top' | 'isometric' | 'perspective';
  imageUrl: string;
}

export interface Room {
  id: number;
  class: string;
  bbox: [number, number, number, number];
  area: number;
}
