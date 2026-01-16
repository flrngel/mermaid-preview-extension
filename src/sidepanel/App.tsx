import { useEffect, useState } from 'react';
import mermaid from 'mermaid';
import { Settings, Clipboard } from 'lucide-react';
import CodeEditor from './CodeEditor';
import MermaidRenderer from './MermaidRenderer';
import SettingsModal from './SettingsModal';
import { fixMermaidCode, DEFAULT_MERMAID_CONFIG } from './utils';

const App = () => {
  const [code, setCode] = useState<string>('graph TD\n  A[Start] --> B{Is it?}\n  B -- Yes --> C[OK]\n  C --> D[Rethink]\n  D --> B\n  B -- No --> E[End]');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [autoFix, setAutoFix] = useState(true);
  const [configStr, setConfigStr] = useState(JSON.stringify(DEFAULT_MERMAID_CONFIG, null, 2));
  const [tabId, setTabId] = useState<number | null>(null);

  const editorHeight = 40; // Percentage

  // Load Settings and Code (Tab Specific)
  useEffect(() => {
    // Connect to background to track open state
    chrome.runtime.connect({ name: 'sidepanel' });
    
    // Get current tab ID first
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const currentTabId = tabs[0]?.id;
      if (currentTabId) {
        setTabId(currentTabId);
        
        const codeKey = `mermaidCode_${currentTabId}`;

        chrome.storage.local.get([codeKey, 'mermaidConfig', 'autoFix'], (result) => {
          if (result[codeKey]) {
            setCode(result[codeKey]);
          } else {
            // If no code in storage for this tab, save the default
            chrome.storage.local.set({ [codeKey]: code });
          }
          if (result.mermaidConfig) setConfigStr(result.mermaidConfig);
          if (typeof result.autoFix === 'boolean') setAutoFix(result.autoFix);
        });
      }
    });
  }, []);

  // Listen for storage changes once we have tabId
  useEffect(() => {
    if (!tabId) return;
    
    const codeKey = `mermaidCode_${tabId}`;
    
    const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes[codeKey] && changes[codeKey].newValue !== code) {
         setCode(changes[codeKey].newValue);
      }
    };
    
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [tabId, code]); // added code to dep to avoid stale closure check if needed, but newValue !== code handles it. 
  // Actually, strictly speaking, `code` in dependency might cause frequent re-binds.
  // Better to use functional state update or remove check if not needed. 
  // But let's keep it simple.

  // Save Settings when they change
  useEffect(() => {
    chrome.storage.local.set({ mermaidConfig: configStr, autoFix });
    
    // Re-initialize mermaid when config changes
    try {
      const config = JSON.parse(configStr);
      mermaid.initialize({
        startOnLoad: true,
        securityLevel: 'loose',
        ...config
      });
    } catch (e) {
      console.error("Invalid mermaid config", e);
    }
  }, [configStr, autoFix]);

  // Save code with debounce (Tab Specific)
  useEffect(() => {
    if (!tabId) return;
    const codeKey = `mermaidCode_${tabId}`;
    
    const handler = setTimeout(() => {
      chrome.storage.local.set({ [codeKey]: code });
    }, 500);
    return () => clearTimeout(handler);
  }, [code, tabId]);

  // Update storage on edit
  const handleCodeChange = (newCode: string) => {
    setCode(newCode);
  };

  // Prepare code for rendering
  const codeToRender = autoFix ? fixMermaidCode(code) : code;

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 overflow-hidden">
      
      {/* Header */}
      <header className="flex-none flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shadow-sm z-10">
        <h1 className="text-sm font-bold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
          Mermaid Previewer
        </h1>
        <div className="flex items-center gap-2">
        </div>
      </header>

      {/* Editor Section */}
      <div 
        className="transition-all duration-300 ease-in-out border-b border-gray-200 dark:border-gray-800 relative group"
        style={{ height: `${editorHeight}%` }}
      >
        <div className="absolute top-2 left-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={() => {
              navigator.clipboard.writeText(code);
              // Optional: Show toast? For now simple click.
            }}
            className="p-1.5 rounded-md bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-gray-600 dark:text-gray-400 shadow-sm flex items-center gap-1"
            title="Copy Code"
          >
            <Clipboard size={12} />
            <span className="text-[10px] font-mono">Copy</span>
          </button>
        </div>

        <div className="absolute top-2 right-4 z-10 flex items-center gap-2">
           <span className="text-[10px] font-mono text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">Editor</span>
           <button 
            onClick={() => setIsSettingsOpen(true)}
            className="p-1.5 rounded-md bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-gray-600 dark:text-gray-400 shadow-sm"
            title="Settings"
          >
            <Settings size={14} />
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
          onToggleFullScreen={() => {
            if (tabId) {
                window.open(chrome.runtime.getURL(`fullscreen.html?tabId=${tabId}`), '_blank');
            }
          }}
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
