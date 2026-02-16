import { useCallback, useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Settings, Clipboard } from 'lucide-react';
import CodeEditor from './CodeEditor';
import MermaidRenderer from './MermaidRenderer';
import SettingsModal from './SettingsModal';
import { DEFAULT_MERMAID_CONFIG, fixMermaidCode, svgToPngDataUrl } from './utils';

const DEFAULT_MERMAID_CODE = `graph TD
  A[Start] --> B{Is it?}
  B -- Yes --> C[OK]
  C --> D[Rethink]
  D --> B
  B -- No --> E[End]`;
const ACTIVE_TAB_STORAGE_KEY = 'mermaidActiveTabId';
const SVG_STORAGE_KEY_PREFIX = 'mermaidSVG_';
const IMAGE_STORAGE_KEY_PREFIX = 'mermaidImage_';

const App = () => {
  const [code, setCode] = useState<string>(DEFAULT_MERMAID_CODE);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [autoFix, setAutoFix] = useState(true);
  const [configStr, setConfigStr] = useState(JSON.stringify(DEFAULT_MERMAID_CONFIG, null, 2));
  const [tabId, setTabId] = useState<number | null>(null);
  const currentSvgRef = useRef<string>('');

  const editorHeight = 40; // Percentage

  const loadTabData = useCallback((nextTabId: number) => {
    const codeKey = `mermaidCode_${nextTabId}`;

    chrome.storage.local.get([codeKey, 'mermaidConfig', 'autoFix'], (result) => {
      const storedCode = (result as Record<string, unknown>)[codeKey];
      if (typeof storedCode === 'string') {
        setCode(storedCode);
      } else {
        setCode(DEFAULT_MERMAID_CODE);
        chrome.storage.local.set({ [codeKey]: DEFAULT_MERMAID_CODE });
      }

      const storedConfig = (result as Record<string, unknown>).mermaidConfig;
      if (typeof storedConfig === 'string') {
        setConfigStr(storedConfig);
      }

      const storedAutoFix = (result as Record<string, unknown>).autoFix;
      if (typeof storedAutoFix === 'boolean') {
        setAutoFix(storedAutoFix);
      }
    });
  }, []);

  const resolveActiveTabAndLoad = useCallback(() => {
    chrome.storage.local.get([ACTIVE_TAB_STORAGE_KEY], (result) => {
      const storedTabId = (result as Record<string, unknown>)[ACTIVE_TAB_STORAGE_KEY];
      if (typeof storedTabId === 'number') {
        setTabId(storedTabId);
        loadTabData(storedTabId);
        return;
      }

      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const currentTabId = tabs[0]?.id;
        if (!currentTabId) return;
        setTabId(currentTabId);
        loadTabData(currentTabId);
      });
    });
  }, [loadTabData]);

  // Load settings and code for the active tab.
  useEffect(() => {
    chrome.runtime.connect({ name: 'sidepanel' });
    resolveActiveTabAndLoad();
  }, [resolveActiveTabAndLoad]);

  useEffect(() => {
    const handleStorageChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== 'local') return;

      const activeTabChange = changes[ACTIVE_TAB_STORAGE_KEY];
      const nextTabId = activeTabChange?.newValue;
      if (typeof nextTabId !== 'number' || nextTabId === tabId) {
        return;
      }

      setTabId(nextTabId);
      loadTabData(nextTabId);
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, [tabId, loadTabData]);

  // Listen for storage changes once we have tabId.
  useEffect(() => {
    if (!tabId) return;

    const codeKey = `mermaidCode_${tabId}`;

    const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      const change = changes[codeKey];
      const nextCode = change?.newValue;
      if (typeof nextCode === 'string' && nextCode !== code) {
        setCode(nextCode);
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [tabId, code]);

  useEffect(() => {
    currentSvgRef.current = '';
  }, [tabId]);

  // Save settings when they change.
  useEffect(() => {
    chrome.storage.local.set({ mermaidConfig: configStr, autoFix });

    // Re-initialize mermaid when config changes.
    try {
      const config = JSON.parse(configStr);
      mermaid.initialize({
        startOnLoad: true,
        securityLevel: 'loose',
        ...config
      });
    } catch (e) {
      console.error('Invalid mermaid config', e);
    }
  }, [configStr, autoFix]);

  // Save code with debounce (tab specific).
  useEffect(() => {
    if (!tabId) return;
    const codeKey = `mermaidCode_${tabId}`;

    const handler = setTimeout(() => {
      chrome.storage.local.set({ [codeKey]: code });
    }, 500);

    return () => clearTimeout(handler);
  }, [code, tabId]);

  const handleCodeChange = (newCode: string) => {
    setCode(newCode);
  };

  const codeToRender = autoFix ? fixMermaidCode(code) : code;

  const handleOpenFullscreen = async () => {
    if (!tabId) return;

    const imageKey = `${IMAGE_STORAGE_KEY_PREFIX}${tabId}`;
    const svgKey = `${SVG_STORAGE_KEY_PREFIX}${tabId}`;
    const codeKey = `mermaidCode_${tabId}`;
    const snapshot: Record<string, unknown> = {
      [codeKey]: code,
      autoFix
    };

    if (currentSvgRef.current) {
      snapshot[svgKey] = currentSvgRef.current;
      try {
        const pngDataUrl = await svgToPngDataUrl(currentSvgRef.current);
        snapshot[imageKey] = pngDataUrl;
      } catch (error) {
        console.error('Failed to convert Mermaid SVG to PNG:', error);
        try {
          const parsedConfig = JSON.parse(configStr) as Record<string, unknown>;
          mermaid.initialize({
            startOnLoad: true,
            securityLevel: 'loose',
            ...parsedConfig,
            flowchart: {
              ...((parsedConfig.flowchart as Record<string, unknown> | undefined) ?? {}),
              htmlLabels: false
            }
          });

          const rasterSafeCode = codeToRender.replace(/<br\s*\/?>/gi, '\n');
          const id = `sidepanel-fullscreen-${Math.random().toString(36).slice(2, 9)}`;
          const { svg: fallbackSvg } = await mermaid.render(id, rasterSafeCode);
          snapshot[svgKey] = fallbackSvg;
          snapshot[imageKey] = await svgToPngDataUrl(fallbackSvg);
        } catch (fallbackError) {
          console.error('Failed to build raster-safe fullscreen snapshot:', fallbackError);
        }
      }
    }

    await chrome.storage.local.set(snapshot);
    window.open(chrome.runtime.getURL(`fullscreen.html?tabId=${tabId}`), '_blank');
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 overflow-hidden">
      {/* Header */}
      <header className="hidden flex-none flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shadow-sm z-10">
        <h1 className="text-sm font-bold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
          Mermaid Preview
        </h1>
        <div className="flex items-center gap-2">
        </div>
      </header>

      {/* Editor Section */}
      <div
        className="transition-all duration-300 ease-in-out border-b border-gray-200 dark:border-gray-800 relative group"
        style={{ height: `${editorHeight}%` }}
      >
        <div className="absolute top-2 right-4 z-10 flex items-center gap-2">
          <span className="text-[10px] font-mono text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">Editor</span>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-1.5 rounded-md bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-gray-600 dark:text-gray-400 shadow-sm"
            title="Settings"
          >
            <Settings size={14} />
          </button>
          <button
            onClick={() => {
              navigator.clipboard.writeText(code);
            }}
            className="p-1.5 rounded-md bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-gray-600 dark:text-gray-400 shadow-sm flex items-center gap-1"
            title="Copy Code"
          >
            <Clipboard size={12} />
            <span className="text-[10px] font-mono">Copy</span>
          </button>
        </div>
        <CodeEditor code={code} onChange={handleCodeChange} />

        {/* Resize Handle */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-transparent hover:bg-blue-500/20 cursor-row-resize flex justify-center items-center group/handle">
          <div className="w-8 h-1 bg-gray-300 dark:bg-gray-700 rounded-full group-hover/handle:bg-blue-500 transition-colors"></div>
        </div>
      </div>

      {/* Preview Section */}
      <div className="flex-1 overflow-hidden relative bg-white dark:bg-gray-950">
        <MermaidRenderer
          code={codeToRender}
          onError={() => {}}
          fullScreen={false}
          onRender={(svg) => {
            currentSvgRef.current = svg;
          }}
          onToggleFullScreen={handleOpenFullscreen}
        />
      </div>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        autoFix={autoFix}
        setAutoFix={setAutoFix}
        config={configStr}
        setConfig={setConfigStr}
      />
    </div>
  );
};

export default App;
