'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Tab } from '@headlessui/react';
import { ArrowLeft, Download, Grid3X3, Layers, Box, AlertCircle, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { ResultsResponse, Room, Visualization } from '@/types/api';

const FloorPlan3DViewer = dynamic(
  () => import('@/components/FloorPlan3DViewer').then((mod) => mod.FloorPlan3DViewer),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[520px] bg-slate-100 rounded-xl flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    ),
  }
);

const STYLE_LABELS: Record<string, string> = {
  modern: 'Modern Organic',
  scandinavian: 'Scandinavian',
  minimalist: 'Minimalist',
};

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
          if (response.status === 404) throw new Error('Results not found. The job may have expired.');
          throw new Error('Failed to load results');
        }
        setResults(await response.json());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
      } finally {
        setLoading(false);
      }
    }
    fetchResults();
  }, [id]);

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
            <h1 className="text-xl font-bold text-slate-800 mb-2">Failed to Load Results</h1>
            <p className="text-slate-600 mb-6">{error}</p>
            <Button variant="gradient" onClick={() => router.push('/')}>Start New</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const vizCount = results.results.visualizations.filter((v) => v.imageUrl).length;

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <button
            onClick={() => router.push('/')}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-800 transition-colors mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>
          <h1 className="text-3xl font-bold text-slate-800">Visualization Results</h1>
          <p className="text-slate-500 mt-1">{vizCount} style{vizCount !== 1 ? 's' : ''} generated</p>
        </div>
        <Button variant="gradient" onClick={() => router.push('/')}>
          New Project
        </Button>
      </div>

      <Tab.Group>
        <Tab.List className="flex gap-2 mb-6 bg-slate-100 p-1 rounded-xl">
          <TabButton icon={<Grid3X3 className="w-4 h-4" />} count={vizCount}>
            Visualizations
          </TabButton>
          <TabButton icon={<Layers className="w-4 h-4" />}>
            Floor Plan
          </TabButton>
          <TabButton icon={<Box className="w-4 h-4" />}>
            3D Model
          </TabButton>
        </Tab.List>

        <Tab.Panels>
          {/* Visualizations Tab */}
          <Tab.Panel className="animate-in fade-in duration-300">
            <VisualizationsGallery visualizations={results.results.visualizations} />
          </Tab.Panel>

          {/* Floor Plan Tab */}
          <Tab.Panel className="animate-in fade-in duration-300">
            <FloorPlanTab fileUrl={results.fileUrl} rooms={results.results.segmentation.roomData} />
          </Tab.Panel>

          {/* 3D Model Tab */}
          <Tab.Panel className="animate-in fade-in duration-300">
            {results.fileUrl ? (
              <Card>
                <CardHeader>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-800">Interactive 3D Floor Plan</h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                      Walls detected from your floor plan · Drag to rotate · Scroll to zoom
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="p-4">
                  <FloorPlan3DViewer imageUrl={results.fileUrl} />
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Box className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <h2 className="text-lg font-semibold text-slate-700 mb-2">3D Not Available</h2>
                  <p className="text-slate-500">Upload a new project to generate the 3D view.</p>
                </CardContent>
              </Card>
            )}
          </Tab.Panel>
        </Tab.Panels>
      </Tab.Group>
    </div>
  );
}

function TabButton({
  children,
  icon,
  count,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  count?: number;
}) {
  return (
    <Tab
      className={({ selected }) =>
        `flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all outline-none flex-1 justify-center ${
          selected ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-600 hover:text-slate-800 hover:bg-slate-50'
        }`
      }
    >
      {icon}
      {children}
      {count !== undefined && count > 0 && (
        <span className="bg-violet-100 text-violet-700 text-xs font-semibold px-1.5 py-0.5 rounded-full">
          {count}
        </span>
      )}
    </Tab>
  );
}

function FloorPlanTab({ fileUrl, rooms }: { fileUrl?: string; rooms: Room[] }) {
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-800">Original Floor Plan</h2>
        </CardHeader>
        <CardContent>
          <div className="relative aspect-square bg-slate-100 rounded-lg overflow-hidden">
            {fileUrl ? (
              <Image src={fileUrl} alt="Floor plan" fill className="object-contain p-4" />
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                No floor plan available
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-800">Room Data</h2>
        </CardHeader>
        <CardContent>
          {rooms.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-3 px-2 font-semibold text-slate-700">ID</th>
                    <th className="text-left py-3 px-2 font-semibold text-slate-700">Type</th>
                    <th className="text-right py-3 px-2 font-semibold text-slate-700">Area</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.map((room) => (
                    <tr key={room.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="py-3 px-2 text-slate-600">{room.id}</td>
                      <td className="py-3 px-2">
                        <span className="inline-flex px-2 py-1 rounded-full text-xs font-medium bg-violet-100 text-violet-700 capitalize">
                          {room.class}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right text-slate-600">{room.area.toLocaleString()} px²</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center">
              <Layers className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">Automatic room detection is not yet available.</p>
              <p className="text-slate-400 text-xs mt-1">Use the 3D tab to explore your floor plan spatially.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function VisualizationsGallery({ visualizations }: { visualizations: Visualization[] }) {
  const [selectedImage, setSelectedImage] = useState<Visualization | null>(null);

  const valid = visualizations.filter((v) => v.imageUrl);

  if (valid.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <Grid3X3 className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-slate-700 mb-2">Generating visualizations...</h2>
          <p className="text-slate-500 text-sm">
            AI is furnishing your rooms. Results appear here as they complete (typically 1–2 min per style).
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {valid.map((viz, i) => (
          <Card key={i} className="overflow-hidden group cursor-pointer hover:shadow-lg transition-shadow" onClick={() => setSelectedImage(viz)}>
            <div className="relative aspect-[4/3] bg-slate-100">
              <Image
                src={viz.imageUrl}
                alt={`${viz.style} style visualization`}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                <div>
                  <span className="text-white font-semibold text-sm capitalize">
                    {STYLE_LABELS[viz.style] ?? viz.style}
                  </span>
                  <p className="text-white/70 text-xs">AI Virtual Staging</p>
                </div>
                <div className="bg-white/20 backdrop-blur-sm rounded-lg p-1.5">
                  <ExternalLink className="w-3.5 h-3.5 text-white" />
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Lightbox */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div className="relative max-w-5xl w-full max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <Image
              src={selectedImage.imageUrl}
              alt={selectedImage.style}
              width={1920}
              height={1080}
              className="w-full h-auto max-h-[85vh] object-contain rounded-lg"
            />
            <div className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-sm rounded-lg px-4 py-2 text-white">
              <span className="font-semibold capitalize">{STYLE_LABELS[selectedImage.style] ?? selectedImage.style}</span>
              <span className="text-white/60 text-sm ml-2">Virtual Staging</span>
            </div>
            <a
              href={selectedImage.imageUrl}
              download
              className="absolute bottom-4 right-4 flex items-center gap-2 bg-white/90 hover:bg-white text-slate-800 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
            >
              <Download className="w-4 h-4" />
              Download
            </a>
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 right-4 bg-black/50 hover:bg-black/70 text-white rounded-full w-8 h-8 flex items-center justify-center transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
