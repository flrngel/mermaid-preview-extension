import React, { useEffect, useState } from 'react';
import mermaid from 'mermaid';
import { Maximize2, AlertTriangle } from 'lucide-react';

interface Props {
  code: string;
  onError: (error: string | null) => void;
  fullScreen: boolean;
  onToggleFullScreen: () => void;
  hideControls?: boolean;
}

const MermaidRenderer: React.FC<Props> = ({ code, onError, fullScreen, onToggleFullScreen, hideControls }) => {
  const [svg, setSvg] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);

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

  return (
    <div className={`relative flex flex-col ${fullScreen ? 'fixed inset-0 z-50 bg-white dark:bg-gray-950 p-6' : 'w-full h-full'}`}>
      
      {/* Controls Overlay */}
      {!hideControls && (
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <button
          onClick={onToggleFullScreen}
          className="p-2 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm shadow-sm border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-200"
          title="Open in New Tab"
        >
          <Maximize2 size={18} />
        </button>
      </div>
      )}

      {/* Diagram Container */}
      <div className={`flex-1 overflow-auto flex items-center justify-center p-4 transition-all duration-300 ${fullScreen ? '' : 'bg-white dark:bg-gray-950'}`}>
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
            className="w-full h-full flex items-center justify-center"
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