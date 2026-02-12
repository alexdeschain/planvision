'use client';

import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF, Environment, Center, Html } from '@react-three/drei';
import { AlertCircle, RotateCw } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

interface Model3DViewerProps {
  glbUrl: string;
  className?: string;
}

function LoadingFallback() {
  return (
    <Html center>
      <div className="flex flex-col items-center gap-2">
        <Spinner size="lg" />
        <p className="text-sm text-slate-500">Loading 3D model...</p>
      </div>
    </Html>
  );
}

function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  return (
    <Html center>
      <div className="flex flex-col items-center gap-3 text-center p-4">
        <AlertCircle className="w-8 h-8 text-red-500" />
        <p className="text-sm text-slate-600">Failed to load 3D model</p>
        <button
          onClick={onRetry}
          className="flex items-center gap-2 text-sm text-violet-600 hover:text-violet-700"
        >
          <RotateCw className="w-4 h-4" />
          Try again
        </button>
      </div>
    </Html>
  );
}

interface ModelProps {
  url: string;
  onError: () => void;
}

function Model({ url, onError }: ModelProps) {
  // Call useGLTF unconditionally to satisfy React Hooks rules
  let scene;
  try {
    const gltf = useGLTF(url);
    scene = gltf.scene;
  } catch (error) {
    onError();
    return null;
  }

  if (!scene) {
    onError();
    return null;
  }

  return (
    <Center>
      <primitive object={scene} scale={1} />
    </Center>
  );
}

export function Model3DViewer({ glbUrl, className = '' }: Model3DViewerProps) {
  const [hasError, setHasError] = useState(false);
  const [key, setKey] = useState(0);

  const handleError = () => {
    setHasError(true);
  };

  const handleRetry = () => {
    setHasError(false);
    setKey((prev) => prev + 1);
  };

  return (
    <div className={`w-full h-[500px] bg-gradient-to-b from-slate-100 to-slate-200 rounded-xl overflow-hidden ${className}`}>
      <Canvas
        key={key}
        camera={{ position: [5, 5, 5], fov: 50 }}
        className="w-full h-full"
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <Suspense fallback={<LoadingFallback />}>
          {hasError ? (
            <ErrorFallback onRetry={handleRetry} />
          ) : (
            <>
              <Model url={glbUrl} onError={handleError} />
              <Environment preset="apartment" />
            </>
          )}
        </Suspense>
        <OrbitControls
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minDistance={2}
          maxDistance={20}
        />
      </Canvas>

      {/* Controls hint */}
      <div className="absolute bottom-4 left-4 bg-white/80 backdrop-blur-sm rounded-lg px-3 py-2 text-xs text-slate-600">
        <span className="font-medium">Controls:</span> Drag to rotate, Scroll to zoom, Shift+Drag to pan
      </div>
    </div>
  );
}

// Preload hook for optimization
export function preloadModel(url: string) {
  useGLTF.preload(url);
}
