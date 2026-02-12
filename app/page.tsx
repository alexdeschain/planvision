import { UploadZone } from '@/components/UploadZone';

export default function HomePage() {
  return (
    <div className="container mx-auto px-4 py-16">
      {/* Header */}
      <div className="text-center mb-12">
        <h1 className="text-5xl md:text-6xl font-bold mb-4">
          <span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
            PLANUS
          </span>
        </h1>
        <p className="text-xl md:text-2xl text-slate-700 font-medium mb-3">
          AI Architectural Visualization
        </p>
        <p className="text-slate-500 max-w-xl mx-auto">
          Transform your 2D floor plans into stunning photorealistic visualizations
          and interactive 3D models powered by artificial intelligence.
        </p>
      </div>

      {/* Upload Section */}
      <UploadZone />

      {/* Features */}
      <div className="mt-20 grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
        <div className="text-center">
          <div className="w-12 h-12 bg-violet-100 rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="font-semibold text-slate-800 mb-2">Multiple Styles</h3>
          <p className="text-sm text-slate-500">
            Generate visualizations in Modern, Scandinavian, and Minimalist styles
          </p>
        </div>
        <div className="text-center">
          <div className="w-12 h-12 bg-violet-100 rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10l-2 1m0 0l-2-1m2 1v2.5M20 7l-2 1m2-1l-2-1m2 1v2.5M14 4l-2-1-2 1M4 7l2-1M4 7l2 1M4 7v2.5M12 21l-2-1m2 1l2-1m-2 1v-2.5M6 18l-2-1v-2.5M18 18l2-1v-2.5" />
            </svg>
          </div>
          <h3 className="font-semibold text-slate-800 mb-2">3D Models</h3>
          <p className="text-sm text-slate-500">
            Interactive 3D models you can rotate, zoom, and explore
          </p>
        </div>
        <div className="text-center">
          <div className="w-12 h-12 bg-violet-100 rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h3 className="font-semibold text-slate-800 mb-2">AI-Powered</h3>
          <p className="text-sm text-slate-500">
            Advanced AI models for accurate room detection and visualization
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-20 text-center text-sm text-slate-400">
        <p>Powered by Replicate ControlNet & ComfyUI Flux</p>
        <p className="mt-1">v0.1.0</p>
      </div>
    </div>
  );
}
