import React, { useEffect, useState, useRef } from 'react';
import mermaid from 'mermaid';
import { Maximize2, AlertTriangle, ZoomIn, ZoomOut, RotateCcw, Download } from 'lucide-react';

interface Props {
  code: string;
  onError: (error: string | null) => void;
  fullScreen: boolean;
  onToggleFullScreen: () => void;
  hideControls?: boolean;
  onRender?: (svg: string) => void;
}

const MermaidRenderer: React.FC<Props> = ({ code, onError, fullScreen, onToggleFullScreen, hideControls, onRender }) => {
  const [svg, setSvg] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isMounted = true;
    
    const renderDiagram = async () => {
      if (!code.trim()) {
        setSvg(''); 
        return;
      }
      
      try {
        setRenderError(null);
        onError(null);
        
        // Generate a unique ID for the SVG
        const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;
        
        // Attempt render
        const { svg: svgContent } = await mermaid.render(id, code);
        
        if (isMounted) {
          setSvg(svgContent);
          // Reset transform on new render
          setTransform({ x: 0, y: 0, scale: 1 });
          onRender?.(svgContent);
        }
      } catch (err) {
        console.error('Mermaid render error:', err);
        if (isMounted) {
          const msg = (err as Error).message || 'Failed to render diagram';
          setRenderError(msg);
          onError(msg);
        }
      }
    };

    const timeoutId = setTimeout(renderDiagram, 400); // Debounce typing
    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [code, onError]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheelNative = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const zoomSensitivity = 0.005;
        const delta = -e.deltaY * zoomSensitivity;
        setTransform(prev => ({
           ...prev,
           scale: Math.min(Math.max(0.1, prev.scale + delta), 5)
        }));
      } else {
        // Only prevent default if we're actually panning
        e.preventDefault();
        setTransform(prev => ({
          ...prev,
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY
        }));
      }
    };

    container.addEventListener('wheel', handleWheelNative, { passive: false });
    return () => container.removeEventListener('wheel', handleWheelNative);
  }, []);

  useEffect(() => {
    if (!svg || !containerRef.current) return;
    const svgElement = containerRef.current.querySelector('svg');
    if (svgElement) {
      svgElement.style.maxWidth = '100%';
      svgElement.style.height = 'auto';
    }
  }, [svg]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    setIsDragging(true);
    setLastMousePos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - lastMousePos.x;
    const dy = e.clientY - lastMousePos.y;
    setTransform(prev => ({
      ...prev,
      x: prev.x + dx,
      y: prev.y + dy
    }));
    setLastMousePos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleDownload = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mermaid-diagram-${Date.now()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const adjustScale = (delta: number) => {
    setTransform(prev => ({
      ...prev,
      scale: Math.min(Math.max(0.1, prev.scale + delta), 5)
    }));
  };

  const resetTransform = () => setTransform({ x: 0, y: 0, scale: 1 });

  return (
    <div className={`relative flex flex-col ${fullScreen ? 'fixed inset-0 z-50 bg-white dark:bg-gray-950 p-6' : 'w-full h-full'}`}>
      
      {/* Controls Overlay */}
      {!hideControls && (
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
         <div className="flex gap-2">
            <button
              onClick={handleDownload}
              className="p-2 bg-blue-500 hover:bg-blue-600 shadow-sm rounded-full transition-colors text-white"
              title="Download SVG"
            >
              <Download size={18} />
            </button>
            <div className="w-px h-8 bg-gray-200 dark:bg-gray-700 mx-1"></div>
            <button
              onClick={() => adjustScale(0.1)}
              className="p-2 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm shadow-sm border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-200"
              title="Zoom In"
            >
              <ZoomIn size={18} />
            </button>
            <button
              onClick={() => adjustScale(-0.1)}
              className="p-2 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm shadow-sm border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-200"
              title="Zoom Out"
            >
              <ZoomOut size={18} />
            </button>
            <button
              onClick={resetTransform}
              className="p-2 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm shadow-sm border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-200"
              title="Reset View"
            >
              <RotateCcw size={18} />
            </button>
         </div>
         <div className="flex justify-end">
            <button
              onClick={onToggleFullScreen}
              className="p-2 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm shadow-sm border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-200"
              title="Open in New Tab"
            >
              <Maximize2 size={18} />
            </button>
         </div>
      </div>
      )}

      {/* Diagram Container */}
      <div 
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`flex-1 overflow-hidden flex items-center justify-center p-4 transition-all duration-300 cursor-grab active:cursor-grabbing select-none ${fullScreen ? '' : 'bg-white dark:bg-gray-950'}`}
      >
        {renderError ? (
           <div className="flex flex-col items-center justify-center text-center p-8 max-w-md mx-auto text-red-600 dark:text-red-400">
             <AlertTriangle size={32} className="mb-3 opacity-80" />
             <h3 className="font-semibold mb-1">Syntax Error</h3>
             <p className="text-xs font-mono bg-red-50 dark:bg-red-900/20 p-3 rounded border border-red-100 dark:border-red-800/50 break-all">
               {renderError}
             </p>
           </div>
        ) : svg ? (
          <div 
            className="origin-center transition-transform duration-75 ease-out"
            style={{
              transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`
            }}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="text-gray-400 text-sm">No diagram to display</div>
        )}
      </div>
    </div>
  );
};

export default MermaidRenderer;