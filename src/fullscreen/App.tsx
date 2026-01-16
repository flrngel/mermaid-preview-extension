import { useEffect, useState } from 'react';
import mermaid from 'mermaid';
import MermaidRenderer from '../sidepanel/MermaidRenderer';
import { fixMermaidCode, DEFAULT_MERMAID_CONFIG } from '../sidepanel/utils';

const App = () => {
  const [code, setCode] = useState<string>('');
  const [autoFix, setAutoFix] = useState(true);
  const [, setConfigStr] = useState(JSON.stringify(DEFAULT_MERMAID_CONFIG, null, 2));

  // Initialize & Load Settings
  useEffect(() => {
    // Get tabId from URL
    const params = new URLSearchParams(window.location.search);
    const tabId = params.get('tabId');
    const codeKey = tabId ? `mermaidCode_${tabId}` : 'mermaidCode'; // Fallback to global if missing

    // Initial config load
    chrome.storage.local.get([codeKey, 'mermaidConfig', 'autoFix'], (result) => {
      if (result[codeKey]) setCode(result[codeKey]);
      if (typeof result.autoFix === 'boolean') setAutoFix(result.autoFix);
      
      const configS = result.mermaidConfig || JSON.stringify(DEFAULT_MERMAID_CONFIG);
      setConfigStr(configS);
      
      // Initialize mermaid
      try {
        const config = JSON.parse(configS);
        mermaid.initialize({
          startOnLoad: true,
          securityLevel: 'loose',
          ...config
        });
      } catch (e) {
        console.error("Invalid mermaid config", e);
        mermaid.initialize({ startOnLoad: true, securityLevel: 'loose' });
      }
    });

    const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes[codeKey]) setCode(changes[codeKey].newValue);
      if (changes.autoFix) setAutoFix(changes.autoFix.newValue);
      if (changes.mermaidConfig) {
         setConfigStr(changes.mermaidConfig.newValue);
         try {
            const config = JSON.parse(changes.mermaidConfig.newValue);
            mermaid.initialize({ startOnLoad: true, securityLevel: 'loose', ...config });
         } catch(e) {}
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  const codeToRender = autoFix ? fixMermaidCode(code) : code;

  return (
    <div className="w-full h-full bg-white dark:bg-gray-950 flex flex-col">
       <div className="flex-1 overflow-hidden relative">
          <MermaidRenderer 
            code={codeToRender} 
            onError={() => {}} 
            fullScreen={false} 
            onToggleFullScreen={() => {}}
            hideControls={true} 
          />
       </div>
    </div>
  );
};

export default App;
