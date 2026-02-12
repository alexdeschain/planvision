'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Upload, X, Image as ImageIcon, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';

const STYLES = [
  { id: 'modern', label: 'Modern' },
  { id: 'scandinavian', label: 'Scandinavian' },
  { id: 'minimalist', label: 'Minimalist' },
];

const PROCESSING_OPTIONS = [
  { id: 'replicate', label: 'Use Replicate ControlNet', description: 'Fast, cloud-based processing' },
  { id: 'comfyui', label: 'Use ComfyUI Flux', description: 'Advanced local processing' },
];

interface UploadSettings {
  styles: string[];
  generate3D: boolean;
  processingMode: 'replicate' | 'comfyui';
}

export function UploadZone() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<UploadSettings>({
    styles: ['modern', 'scandinavian', 'minimalist'],
    generate3D: true,
    processingMode: 'replicate',
  });

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    setError(null);

    if (rejectedFiles.length > 0) {
      const rejection = rejectedFiles[0];
      if (rejection.errors[0]?.code === 'file-too-large') {
        setError('File is too large. Maximum size is 10MB.');
      } else if (rejection.errors[0]?.code === 'file-invalid-type') {
        setError('Invalid file type. Please upload a JPEG or PNG image.');
      } else {
        setError('Failed to upload file. Please try again.');
      }
      return;
    }

    if (acceptedFiles.length > 0) {
      const selectedFile = acceptedFiles[0];
      setFile(selectedFile);

      // Create preview
      const reader = new FileReader();
      reader.onload = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(selectedFile);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: false,
  });

  const removeFile = () => {
    setFile(null);
    setPreview(null);
    setError(null);
  };

  const toggleStyle = (styleId: string) => {
    setSettings((prev) => ({
      ...prev,
      styles: prev.styles.includes(styleId)
        ? prev.styles.filter((s) => s !== styleId)
        : [...prev.styles, styleId],
    }));
  };

  const handleSubmit = async () => {
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }

    if (settings.styles.length === 0) {
      setError('Please select at least one style.');
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      // Step 1: Upload file
      const formData = new FormData();
      formData.append('file', file);

      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errorData = await uploadResponse.json();
        throw new Error(errorData.error || 'Failed to upload file');
      }

      const { uploadId, fileUrl } = await uploadResponse.json();

      // Step 2: Start processing
      const processResponse = await fetch('/api/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          uploadId,
          fileUrl,
          styles: settings.styles,
          generate3D: settings.generate3D,
          useComfyUI: settings.processingMode === 'comfyui',
        }),
      });

      if (!processResponse.ok) {
        const errorData = await processResponse.json();
        throw new Error(errorData.error || 'Failed to start processing');
      }

      // Step 3: Redirect to processing page
      router.push(`/processing/${uploadId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      setIsUploading(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6">
      {/* Drop Zone */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {!file ? (
            <div
              {...getRootProps()}
              className={`
                flex flex-col items-center justify-center p-12 cursor-pointer
                border-2 border-dashed rounded-xl m-4 transition-all duration-200
                ${isDragActive
                  ? 'border-violet-500 bg-violet-50'
                  : 'border-slate-300 hover:border-violet-400 hover:bg-slate-50'
                }
              `}
            >
              <input {...getInputProps()} />
              <div className={`p-4 rounded-full mb-4 transition-colors ${isDragActive ? 'bg-violet-100' : 'bg-slate-100'}`}>
                <Upload className={`w-8 h-8 ${isDragActive ? 'text-violet-600' : 'text-slate-500'}`} />
              </div>
              <p className="text-lg font-medium text-slate-700 mb-1">
                {isDragActive ? 'Drop your floor plan here' : 'Drag & drop your floor plan'}
              </p>
              <p className="text-sm text-slate-500 mb-4">
                or click to browse files
              </p>
              <p className="text-xs text-slate-400">
                Supports JPEG and PNG, max 10MB
              </p>
            </div>
          ) : (
            <div className="p-4">
              <div className="relative aspect-video bg-slate-100 rounded-lg overflow-hidden">
                {preview && (
                  <Image
                    src={preview}
                    alt="Floor plan preview"
                    fill
                    className="object-contain"
                  />
                )}
                <button
                  onClick={removeFile}
                  className="absolute top-2 right-2 p-2 bg-white rounded-full shadow-md hover:bg-slate-100 transition-colors"
                  aria-label="Remove file"
                >
                  <X className="w-4 h-4 text-slate-600" />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                <ImageIcon className="w-4 h-4" />
                <span className="truncate">{file.name}</span>
                <span className="text-slate-400">
                  ({(file.size / 1024 / 1024).toFixed(2)} MB)
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Settings */}
      {file && (
        <Card className="animate-in fade-in slide-in-from-bottom-4 duration-300">
          <CardContent className="p-6 space-y-6">
            {/* Style Selection */}
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-3">
                Visualization Styles
              </h3>
              <div className="flex flex-wrap gap-2">
                {STYLES.map((style) => (
                  <button
                    key={style.id}
                    onClick={() => toggleStyle(style.id)}
                    className={`
                      flex items-center gap-2 px-4 py-2 rounded-lg border-2 transition-all duration-200
                      ${settings.styles.includes(style.id)
                        ? 'border-violet-500 bg-violet-50 text-violet-700'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                      }
                    `}
                  >
                    {settings.styles.includes(style.id) && (
                      <CheckCircle className="w-4 h-4" />
                    )}
                    {style.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3D Model Toggle */}
            <div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.generate3D}
                  onChange={(e) => setSettings((prev) => ({ ...prev, generate3D: e.target.checked }))}
                  className="w-5 h-5 text-violet-600 rounded border-slate-300 focus:ring-violet-500"
                />
                <span className="text-sm font-medium text-slate-700">
                  Generate 3D Model
                </span>
              </label>
              <p className="mt-1 ml-8 text-xs text-slate-500">
                Creates an interactive 3D model of your floor plan
              </p>
            </div>

            {/* Processing Mode */}
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-3">
                Processing Engine
              </h3>
              <div className="space-y-2">
                {PROCESSING_OPTIONS.map((option) => (
                  <label
                    key={option.id}
                    className={`
                      flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all duration-200
                      ${settings.processingMode === option.id
                        ? 'border-violet-500 bg-violet-50'
                        : 'border-slate-200 hover:border-slate-300'
                      }
                    `}
                  >
                    <input
                      type="radio"
                      name="processingMode"
                      value={option.id}
                      checked={settings.processingMode === option.id}
                      onChange={() => setSettings((prev) => ({ ...prev, processingMode: option.id as 'replicate' | 'comfyui' }))}
                      className="mt-0.5 w-4 h-4 text-violet-600 border-slate-300 focus:ring-violet-500"
                    />
                    <div>
                      <span className="text-sm font-medium text-slate-700">
                        {option.label}
                      </span>
                      <p className="text-xs text-slate-500">{option.description}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm animate-in fade-in duration-200">
          {error}
        </div>
      )}

      {/* Submit Button */}
      {file && (
        <Button
          variant="gradient"
          size="lg"
          onClick={handleSubmit}
          loading={isUploading}
          disabled={isUploading || settings.styles.length === 0}
          className="w-full animate-in fade-in slide-in-from-bottom-4 duration-300"
        >
          {isUploading ? 'Processing...' : 'Generate Visualizations'}
        </Button>
      )}
    </div>
  );
}
