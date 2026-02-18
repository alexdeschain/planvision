'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Tab } from '@headlessui/react';
import { ArrowLeft, Download, Grid3X3, Layers, Box, AlertCircle, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { ResultsResponse, Room, Visualization } from '@/types/api';

// Dynamic import for 3D viewer to avoid SSR issues
const Model3DViewer = dynamic(
  () => import('@/components/Model3DViewer').then((mod) => mod.Model3DViewer),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[500px] bg-slate-100 rounded-xl flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    ),
  }
);

export default function ResultsPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [results, setResults] = useState<ResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchResults() {
      try {
        const response = await fetch(`/api/results/${id}`);

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error('Results not found. The job may have expired.');
          }
          throw new Error('Failed to load results');
        }

        const data = await response.json();
        setResults(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
      } finally {
        setLoading(false);
      }
    }

    fetchResults();
  }, [id]);

  const handleStartNew = () => {
    router.push('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Spinner size="lg" className="mx-auto mb-4" />
          <p className="text-slate-600">Loading results...</p>
        </div>
      </div>
    );
  }

  if (error || !results) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-slate-800 mb-2">
              Failed to Load Results
            </h1>
            <p className="text-slate-600 mb-6">{error}</p>
            <Button variant="gradient" onClick={handleStartNew}>
              Start New
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <button
            onClick={handleStartNew}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-800 transition-colors mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>
          <h1 className="text-3xl font-bold text-slate-800">
            Visualization Results
          </h1>
        </div>
        <Button variant="gradient" onClick={handleStartNew}>
          Start New Project
        </Button>
      </div>

      {/* Tabs */}
      <Tab.Group>
        <Tab.List className="flex gap-2 mb-6 bg-slate-100 p-1 rounded-xl">
          <TabButton icon={<Layers className="w-4 h-4" />}>
            Floor Plan Analysis
          </TabButton>
          <TabButton icon={<Grid3X3 className="w-4 h-4" />}>
            Visualizations
          </TabButton>
          <TabButton icon={<Box className="w-4 h-4" />}>
            3D Model
          </TabButton>
        </Tab.List>

        <Tab.Panels>
          {/* Floor Plan Analysis Tab */}
          <Tab.Panel className="animate-in fade-in duration-300">
            <FloorPlanAnalysis
              rooms={results.results.segmentation.roomData}
              maskUrl={results.results.segmentation.maskUrl}
            />
          </Tab.Panel>

          {/* Visualizations Tab */}
          <Tab.Panel className="animate-in fade-in duration-300">
            <VisualizationsGallery
              visualizations={results.results.visualizations}
            />
          </Tab.Panel>

          {/* 3D Model Tab */}
          <Tab.Panel className="animate-in fade-in duration-300">
            {results.results.model3D ? (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-800">
                      Interactive 3D Model
                    </h2>
                    {results.results.model3D.viewerUrl && (
                      <a
                        href={results.results.model3D.viewerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-violet-600 hover:text-violet-700"
                      >
                        Open in Full Viewer
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-4">
                  <Suspense
                    fallback={
                      <div className="w-full h-[500px] bg-slate-100 rounded-xl flex items-center justify-center">
                        <Spinner size="lg" />
                      </div>
                    }
                  >
                    <Model3DViewer glbUrl={results.results.model3D.glbUrl} />
                  </Suspense>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Box className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <h2 className="text-lg font-semibold text-slate-700 mb-2">
                    3D Model Not Available
                  </h2>
                  <p className="text-slate-500">
                    3D model generation was not enabled for this project.
                  </p>
                </CardContent>
              </Card>
            )}
          </Tab.Panel>
        </Tab.Panels>
      </Tab.Group>
    </div>
  );
}

// Tab Button Component
function TabButton({
  children,
  icon,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
}) {
  return (
    <Tab
      className={({ selected }) =>
        `flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 outline-none ${
          selected
            ? 'bg-white text-violet-700 shadow-sm'
            : 'text-slate-600 hover:text-slate-800 hover:bg-slate-50'
        }`
      }
    >
      {icon}
      {children}
    </Tab>
  );
}

// Floor Plan Analysis Component
function FloorPlanAnalysis({
  rooms,
  maskUrl,
}: {
  rooms: Room[];
  maskUrl: string;
}) {
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Segmentation Mask */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-800">
            Segmentation Mask
          </h2>
        </CardHeader>
        <CardContent>
          <div className="relative aspect-square bg-slate-100 rounded-lg overflow-hidden">
            {maskUrl ? (
              <Image
                src={maskUrl}
                alt="Floor plan segmentation"
                fill
                className="object-contain"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400">
                No segmentation data available
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Room Data Table */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-800">
            Detected Rooms
          </h2>
        </CardHeader>
        <CardContent>
          {rooms.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-3 px-2 font-semibold text-slate-700">
                      ID
                    </th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-700">
                      Type
                    </th>
                    <th className="text-right py-3 px-2 font-semibold text-slate-700">
                      Area (px)
                    </th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-700">
                      Bounding Box
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((room) => (
                    <tr
                      key={room.id}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="py-3 px-2 text-slate-600">{room.id}</td>
                      <td className="py-3 px-2">
                        <span className="inline-flex px-2 py-1 rounded-full text-xs font-medium bg-violet-100 text-violet-700 capitalize">
                          {room.class}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right text-slate-600">
                        {room.area.toLocaleString()}
                      </td>
                      <td className="py-3 px-2 text-slate-500 font-mono text-xs">
                        [{room.bbox.join(', ')}]
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-slate-500 text-center py-8">
              No rooms detected
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Visualizations Gallery Component
function VisualizationsGallery({
  visualizations,
}: {
  visualizations: Visualization[];
}) {
  const [selectedImage, setSelectedImage] = useState<Visualization | null>(null);

  // Filter out entries with empty imageUrls (failed predictions)
  const validVisualizations = visualizations.filter((v) => v.imageUrl);

  if (validVisualizations.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <Grid3X3 className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-slate-700 mb-2">
            No Visualizations Available
          </h2>
          <p className="text-slate-500">
            Visualizations are still being generated or failed to produce results.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Group by style (only valid images)
  const groupedByStyle = validVisualizations.reduce((acc, viz) => {
    if (!acc[viz.style]) {
      acc[viz.style] = [];
    }
    acc[viz.style].push(viz);
    return acc;
  }, {} as Record<string, Visualization[]>);

  return (
    <>
      <Card>
        <CardContent className="p-6">
          {Object.entries(groupedByStyle).map(([style, vizs]) => (
            <div key={style} className="mb-8 last:mb-0">
              <h3 className="text-lg font-semibold text-slate-800 mb-4 capitalize">
                {style} Style
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {vizs.map((viz, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(viz)}
                    className="group relative aspect-[4/3] bg-slate-100 rounded-lg overflow-hidden hover:ring-2 hover:ring-violet-500 transition-all"
                  >
                    <Image
                      src={viz.imageUrl}
                      alt={`${viz.style} ${viz.viewType} view`}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="absolute bottom-3 left-3 text-white text-sm font-medium capitalize">
                        {viz.viewType} View
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Lightbox */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-5xl w-full max-h-[90vh]">
            <Image
              src={selectedImage.imageUrl}
              alt={`${selectedImage.style} ${selectedImage.viewType} view`}
              width={1920}
              height={1080}
              className="w-full h-auto max-h-[85vh] object-contain"
            />
            <div className="absolute bottom-4 left-4 bg-black/50 backdrop-blur-sm rounded-lg px-4 py-2 text-white">
              <span className="capitalize">{selectedImage.style}</span>
              <span className="mx-2">-</span>
              <span className="capitalize">{selectedImage.viewType} View</span>
            </div>
            <a
              href={selectedImage.imageUrl}
              download
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-4 right-4 flex items-center gap-2 bg-white/90 hover:bg-white text-slate-800 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
            >
              <Download className="w-4 h-4" />
              Download
            </a>
          </div>
        </div>
      )}
    </>
  );
}
