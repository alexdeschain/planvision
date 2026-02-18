'use client';

import { useRef, useEffect, useState, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import { Spinner } from '@/components/ui/Spinner';

const SAMPLE_SIZE = 40;        // Grid resolution for wall detection
const FLOOR_SIZE = 10;         // 3D scene size in units
const WALL_HEIGHT = 2.2;       // Wall height in units
const CELL = FLOOR_SIZE / SAMPLE_SIZE;
const WALL_THRESHOLD = 110;    // Pixel brightness below this = wall

interface WallCell {
  x: number;
  z: number;
}

async function detectWalls(imageUrl: string): Promise<WallCell[]> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = SAMPLE_SIZE;
      canvas.height = SAMPLE_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve([]); return; }
      ctx.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
      const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
      const walls: WallCell[] = [];
      for (let row = 0; row < SAMPLE_SIZE; row++) {
        for (let col = 0; col < SAMPLE_SIZE; col++) {
          const i = (row * SAMPLE_SIZE + col) * 4;
          const brightness = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
          if (brightness < WALL_THRESHOLD) {
            walls.push({
              x: (col / SAMPLE_SIZE - 0.5) * FLOOR_SIZE + CELL / 2,
              z: (row / SAMPLE_SIZE - 0.5) * FLOOR_SIZE + CELL / 2,
            });
          }
        }
      }
      resolve(walls);
    };
    img.onerror = () => reject(new Error('Failed to load image for analysis'));
    img.src = imageUrl;
  });
}

function Walls({ cells }: { cells: WallCell[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const tempMatrix = useMemo(() => new THREE.Matrix4(), []);

  useEffect(() => {
    if (!meshRef.current || cells.length === 0) return;
    cells.forEach((cell, i) => {
      tempMatrix.makeTranslation(cell.x, WALL_HEIGHT / 2, cell.z);
      meshRef.current!.setMatrixAt(i, tempMatrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [cells, tempMatrix]);

  if (cells.length === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, cells.length]} castShadow receiveShadow>
      <boxGeometry args={[CELL * 1.02, WALL_HEIGHT, CELL * 1.02]} />
      <meshStandardMaterial color="#3d3d5c" roughness={0.7} metalness={0.1} />
    </instancedMesh>
  );
}

function Floor({ imageUrl }: { imageUrl: string }) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      imageUrl,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        setTexture(tex);
      },
      undefined,
      () => setTexture(null)
    );
    return () => { texture?.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
      <meshStandardMaterial
        map={texture ?? undefined}
        color={texture ? '#ffffff' : '#ececec'}
        roughness={0.9}
      />
    </mesh>
  );
}

function Scene({ imageUrl }: { imageUrl: string }) {
  const [walls, setWalls] = useState<WallCell[]>([]);
  const [analyzing, setAnalyzing] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setAnalyzing(true);
    setError(false);
    detectWalls(imageUrl)
      .then((cells) => { setWalls(cells); })
      .catch(() => { setError(true); })
      .finally(() => { setAnalyzing(false); });
  }, [imageUrl]);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[8, 12, 8]}
        intensity={1.4}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={30}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <pointLight position={[-6, 6, -6]} intensity={0.3} color="#a0b4ff" />

      {/* Floor plan as floor texture */}
      <Floor imageUrl={imageUrl} />

      {/* Extruded walls from image analysis */}
      <Walls cells={walls} />

      {/* Status overlay */}
      {(analyzing || error) && (
        <Html center>
          {analyzing ? (
            <div className="flex items-center gap-2 bg-white/90 rounded-lg px-4 py-2 shadow text-slate-700 text-sm">
              <Spinner size="sm" />
              Analyzing floor plan...
            </div>
          ) : (
            <div className="bg-white/90 rounded-lg px-4 py-2 shadow text-red-600 text-sm">
              Could not analyze image
            </div>
          )}
        </Html>
      )}

      <OrbitControls
        enablePan
        enableZoom
        enableRotate
        minDistance={3}
        maxDistance={22}
        maxPolarAngle={Math.PI / 2 - 0.02}
        target={[0, 0, 0]}
      />
    </>
  );
}

interface FloorPlan3DViewerProps {
  imageUrl: string;
  className?: string;
}

export function FloorPlan3DViewer({ imageUrl, className = '' }: FloorPlan3DViewerProps) {
  return (
    <div className={`w-full h-[520px] bg-gradient-to-b from-slate-50 to-slate-200 rounded-xl overflow-hidden relative ${className}`}>
      <Canvas
        shadows
        camera={{ position: [9, 9, 9], fov: 48 }}
        gl={{ antialias: true }}
      >
        <Scene imageUrl={imageUrl} />
      </Canvas>

      {/* Controls hint */}
      <div className="absolute bottom-4 left-4 bg-white/80 backdrop-blur-sm rounded-lg px-3 py-2 text-xs text-slate-500 select-none">
        <span className="font-medium text-slate-700">Controls:</span> Drag to rotate · Scroll to zoom · Shift+Drag to pan
      </div>

      {/* Badge */}
      <div className="absolute top-4 right-4 bg-violet-600/90 backdrop-blur-sm rounded-lg px-3 py-1 text-xs text-white font-medium">
        Interactive 3D
      </div>
    </div>
  );
}
