import { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Download, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { DEFAULT_MERMAID_CONFIG, fixMermaidCode, svgToPngDataUrl } from '../sidepanel/utils';

const App = () => {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabId = params.get('tabId');
    const imageKey = tabId ? `mermaidImage_${tabId}` : 'mermaidImage';
    const svgKey = tabId ? `mermaidSVG_${tabId}` : 'mermaidSVG';
    const codeKey = tabId ? `mermaidCode_${tabId}` : 'mermaidCode';

    const loadAndRenderImage = async () => {
      chrome.storage.local.get([imageKey, svgKey, codeKey, 'mermaidConfig', 'autoFix'], async (result) => {
        const record = result as Record<string, unknown>;
        const storedImage = record[imageKey];
        const storedSvg = record[svgKey];

        const isPngDataUrl = (value: string) => /^data:image\/png/.test(value);
        const isSvgDataUrl = (value: string) => /^data:image\/svg\+xml/.test(value);

        const decodeLegacySvgDataUrl = (value: string): string | null => {
          const commaIndex = value.indexOf(',');
          if (commaIndex === -1) return null;

          const header = value.slice(0, commaIndex).toLowerCase();
          const payload = value.slice(commaIndex + 1);
          const base64 = /;base64/.test(header);
          const decodePercent = (input: string) => {
            try {
              return decodeURIComponent(input);
            } catch {
              return input;
            }
          };

          if (base64) {
            try {
              return decodePercent(atob(payload.trim()));
            } catch (error) {
              console.error('Failed to decode base64 SVG image data URL.', error);
              return null;
            }
          }

          return decodePercent(payload);
        };

        const renderFromSvg = async (svgText: string): Promise<boolean> => {
          try {
            const generated = await svgToPngDataUrl(svgText);
            setImageUrl(generated);
            if (imageKey || svgKey) {
              await chrome.storage.local.set({
                [imageKey]: generated,
                [svgKey]: svgText
              });
            }
            return true;
          } catch (error) {
            console.error('Failed to convert stored SVG as image:', error);
            return false;
          }
        };

        if (typeof storedImage === 'string') {
          if (isPngDataUrl(storedImage)) {
            setImageUrl(storedImage);
            return;
          }

          if (isSvgDataUrl(storedImage)) {
            const decodedSvg = decodeLegacySvgDataUrl(storedImage);
            if (decodedSvg) {
              const didRender = await renderFromSvg(decodedSvg);
              if (didRender) return;
            }
          }
        }

        const parseMermaidConfig = () => {
          const configValue = record.mermaidConfig;
          if (typeof configValue === 'string') {
            try {
              return JSON.parse(configValue);
            } catch (error) {
              console.error('Invalid mermaid config, using defaults.', error);
            }
          }
          return DEFAULT_MERMAID_CONFIG;
        };

        const renderFromCode = async (
          sourceCode: string,
          config: Record<string, unknown>,
          autoFixEnabled: boolean,
          rasterSafe = false
        ): Promise<boolean> => {
          try {
            const mermaidConfig = rasterSafe
              ? {
                  ...config,
                  flowchart: {
                    ...((config.flowchart as Record<string, unknown> | undefined) ?? {}),
                    htmlLabels: false
                  }
                }
              : config;

            mermaid.initialize({
              startOnLoad: true,
              securityLevel: 'loose',
              ...mermaidConfig
            });

            const fixedCode = autoFixEnabled ? fixMermaidCode(sourceCode) : sourceCode;
            const codeToRender = rasterSafe
              ? fixedCode.replace(/<br\s*\/?>/gi, '\n')
              : fixedCode;
            const id = `fullscreen-mermaid-${Math.random().toString(36).slice(2, 9)}`;
            const { svg: svgContent } = await mermaid.render(id, codeToRender);
            return renderFromSvg(svgContent);
          } catch (error) {
            console.error('Failed to render code in fullscreen:', error);
            return false;
          }
        };

        if (typeof storedSvg === 'string' && storedSvg.length > 0) {
          const didRender = await renderFromSvg(storedSvg);
          if (didRender) return;
        }

        const storedCode = record[codeKey];
        if (typeof storedCode !== 'string' || !storedCode.trim()) {
          setRenderError('No diagram found for this tab. Open Mermaid Preview and try again.');
          return;
        }

        const config = parseMermaidConfig() as Record<string, unknown>;
        const autoFix = typeof record.autoFix === 'boolean' ? record.autoFix : true;

        const didRenderDefault = await renderFromCode(storedCode, config, autoFix, false);
        if (didRenderDefault) return;

        const didRenderRasterSafe = await renderFromCode(storedCode, config, autoFix, true);
        if (didRenderRasterSafe) return;

        setRenderError('Could not create fullscreen image preview.');
      });
    };

    void loadAndRenderImage();
  }, []);

  useEffect(() => {
    if (!imageUrl || !imageRef.current) return;

    const imageElement = imageRef.current;
    const handleLoad = () => {
      if (!imageElement.naturalWidth || !imageElement.naturalHeight) return;
      const width = imageElement.naturalWidth;
      const height = imageElement.naturalHeight;

      const padding = 60;
      const availableWidth = window.innerWidth - padding;
      const availableHeight = window.innerHeight - padding;

      const scaleX = availableWidth / width;
      const scaleY = availableHeight / height;
      const fitScale = Math.min(scaleX, scaleY, 1.5);

      setTransform({ x: 0, y: 0, scale: fitScale });
    };

    imageElement.addEventListener('load', handleLoad);
    if (imageElement.complete) handleLoad();

    return () => imageElement.removeEventListener('load', handleLoad);
  }, [imageUrl]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey) {
        const zoomSensitivity = 0.005;
        const delta = -e.deltaY * zoomSensitivity;
        setTransform(prev => ({
          ...prev,
          scale: Math.min(Math.max(0.05, prev.scale + delta), 10)
        }));
      } else {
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

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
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
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `mermaid-diagram-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const adjustScale = (delta: number) => {
    setTransform(prev => ({
      ...prev,
      scale: Math.min(Math.max(0.05, prev.scale + delta), 10)
    }));
  };

  const resetTransform = () => {
    setTransform({ x: 0, y: 0, scale: 1 });
  };

  return (
    <div className="w-full h-full bg-white dark:bg-gray-950 relative group select-none">
      {imageUrl ? (
        <div className="absolute top-6 right-6 z-10 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={handleDownload}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-full shadow-lg transition-all"
            title="Download PNG"
          >
            <Download size={18} />
            <span className="text-sm font-medium">Download</span>
          </button>
          <div className="w-px h-10 bg-gray-200 dark:bg-gray-800 mx-1"></div>
          <button
            onClick={() => adjustScale(0.1)}
            className="p-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 rounded-full shadow-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
            title="Zoom In"
          >
            <ZoomIn size={20} />
          </button>
          <button
            onClick={() => adjustScale(-0.1)}
            className="p-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 rounded-full shadow-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
            title="Zoom Out"
          >
            <ZoomOut size={20} />
          </button>
          <button
            onClick={resetTransform}
            className="p-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 rounded-full shadow-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
            title="Reset Zoom"
          >
            <RotateCcw size={20} />
          </button>
        </div>
      ) : null}

      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="w-full h-full overflow-hidden cursor-grab active:cursor-grabbing"
      >
        {imageUrl ? (
          <div className="w-full h-full flex items-center justify-center">
            <img
              ref={imageRef}
              src={imageUrl}
              alt="Mermaid Preview"
              className="origin-center transition-transform duration-75 ease-out"
              style={{
                transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`
              }}
            />
          </div>
        ) : renderError ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-center px-8 text-sm text-gray-500 gap-3">
            <div>Unable to show fullscreen image.</div>
            <div className="text-xs text-red-500 break-all">{renderError}</div>
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400">Loading...</div>
        )}
      </div>
    </div>
  );
};

export default App;
