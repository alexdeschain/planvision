'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { AlertCircle, RefreshCw, Loader2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { StatusResponse } from '@/types/api';

const POLL_INTERVAL = 5000; // 5 seconds

const STEP_LABELS: Record<string, string> = {
  'initializing': 'Initializing pipeline...',
  'uploading': 'Uploading floor plan...',
  'segmentation': 'Analyzing floor plan structure...',
  'generating_visualizations': 'Generating visualizations...',
  'generating_3d': 'Creating 3D model...',
  'finalizing': 'Finalizing results...',
  'completed': 'Processing complete!',
  'failed': 'Processing failed',
};

export default function ProcessingPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(true);

  const fetchStatus = useCallback(async () => {
    try {
      const response = await fetch(`/api/status/${id}`);

      if (!response.ok) {
        if (response.status === 404) {
          setError('Job not found. The processing task may have expired.');
          setIsPolling(false);
          return;
        }
        throw new Error('Failed to fetch status');
      }

      const data: StatusResponse = await response.json();
      setStatus(data);

      if (data.status === 'completed') {
        setIsPolling(false);
        // Short delay before redirect for smooth UX
        setTimeout(() => {
          router.push(`/results/${id}`);
        }, 1000);
      } else if (data.status === 'failed') {
        setIsPolling(false);
        setError(data.error || 'An error occurred during processing');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch status');
      setIsPolling(false);
    }
  }, [id, router]);

  useEffect(() => {
    // Initial fetch
    fetchStatus();

    // Set up polling
    let intervalId: NodeJS.Timeout;

    if (isPolling) {
      intervalId = setInterval(fetchStatus, POLL_INTERVAL);
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [fetchStatus, isPolling]);

  const handleRetry = () => {
    router.push('/');
  };

  const handleRefresh = () => {
    setError(null);
    setIsPolling(true);
    fetchStatus();
  };

  const currentStepLabel = status?.currentStep
    ? STEP_LABELS[status.currentStep] || status.currentStep
    : 'Starting...';

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardContent className="p-8">
          {error ? (
            // Error State
            <div className="text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="w-8 h-8 text-red-600" />
              </div>
              <h1 className="text-2xl font-bold text-slate-800 mb-2">
                Processing Failed
              </h1>
              <p className="text-slate-600 mb-6">{error}</p>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={handleRefresh}>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Retry
                </Button>
                <Button variant="gradient" onClick={handleRetry}>
                  Start New
                </Button>
              </div>
            </div>
          ) : (
            // Processing State
            <div className="text-center">
              <div className="w-16 h-16 bg-violet-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Loader2 className="w-8 h-8 text-violet-600 animate-spin" />
              </div>
              <h1 className="text-2xl font-bold text-slate-800 mb-2">
                Processing Your Floor Plan
              </h1>
              <p className="text-slate-600 mb-8">
                {currentStepLabel}
              </p>

              <ProgressBar
                progress={status?.progress ?? 0}
                size="lg"
                className="mb-6"
              />

              <div className="space-y-3">
                <ProcessingSteps
                  currentStep={status?.currentStep}
                  progress={status?.progress ?? 0}
                />
              </div>

              <p className="mt-8 text-sm text-slate-400">
                This may take a few minutes. Please don&apos;t close this page.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface ProcessingStepsProps {
  currentStep?: string;
  progress: number;
}

function ProcessingSteps({ currentStep, progress }: ProcessingStepsProps) {
  const steps = [
    { id: 'segmentation', label: 'Floor Plan Analysis', threshold: 0 },
    { id: 'generating_visualizations', label: 'Generating Visualizations', threshold: 25 },
    { id: 'generating_3d', label: 'Creating 3D Model', threshold: 60 },
    { id: 'finalizing', label: 'Finalizing', threshold: 90 },
  ];

  return (
    <div className="flex flex-col items-start gap-2 text-left">
      {steps.map((step) => {
        const isActive = currentStep === step.id;
        const isComplete = progress > step.threshold + 20;
        const isPending = progress < step.threshold;

        return (
          <div
            key={step.id}
            className={`flex items-center gap-3 text-sm transition-colors ${
              isActive
                ? 'text-violet-600 font-medium'
                : isComplete
                ? 'text-green-600'
                : isPending
                ? 'text-slate-400'
                : 'text-slate-600'
            }`}
          >
            <div
              className={`w-2 h-2 rounded-full transition-colors ${
                isActive
                  ? 'bg-violet-600 animate-pulse'
                  : isComplete
                  ? 'bg-green-500'
                  : 'bg-slate-300'
              }`}
            />
            {step.label}
          </div>
        );
      })}
    </div>
  );
}
