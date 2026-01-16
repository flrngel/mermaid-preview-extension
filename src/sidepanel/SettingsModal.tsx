import React, { useState, useEffect } from 'react';
import { X, Save, RotateCcw } from 'lucide-react';
import { DEFAULT_MERMAID_CONFIG } from './utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  autoFix: boolean;
  setAutoFix: (val: boolean) => void;
  config: string;
  setConfig: (val: string) => void;
}

const SettingsModal: React.FC<Props> = ({ isOpen, onClose, autoFix, setAutoFix, config, setConfig }) => {
  const [localConfig, setLocalConfig] = useState(config);
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    setLocalConfig(config);
  }, [config]);

  const handleSave = () => {
    try {
      const parsed = JSON.parse(localConfig);
      setConfig(JSON.stringify(parsed, null, 2));
      setJsonError(null);
      onClose();
    } catch (e) {
      setJsonError((e as Error).message);
    }
  };

  const handleReset = () => {
    setLocalConfig(JSON.stringify(DEFAULT_MERMAID_CONFIG, null, 2));
    setJsonError(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl w-full max-w-md flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
          <h2 className="text-lg font-semibold">Settings</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1 space-y-6">
          
          {/* Auto Fix Option */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-medium">Auto-fix Labels</label>
              <input 
                type="checkbox" 
                checked={autoFix} 
                onChange={(e) => setAutoFix(e.target.checked)}
                className="w-5 h-5 accent-blue-600 rounded"
              />
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Automatically wraps text inside <code>[]</code>, <code>()</code>, <code>{}</code> with double quotes if missing. Fixes syntax errors with special characters.
            </p>
          </div>

          <hr className="border-gray-200 dark:border-gray-800" />

          {/* Config JSON */}
          <div className="space-y-2 flex-1 flex flex-col">
            <div className="flex items-center justify-between">
              <label className="font-medium">Mermaid Config (JSON)</label>
              <button 
                onClick={handleReset}
                className="text-xs flex items-center gap-1 text-gray-500 hover:text-blue-500 transition-colors"
              >
                <RotateCcw size={12} /> Reset Default
              </button>
            </div>
            <textarea 
              value={localConfig}
              onChange={(e) => {
                setLocalConfig(e.target.value);
                setJsonError(null);
              }}
              className={`w-full h-48 font-mono text-xs p-3 bg-gray-50 dark:bg-gray-950 border rounded-md focus:outline-none focus:ring-1 resize-none ${
                jsonError ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 dark:border-gray-700 focus:ring-blue-500'
              }`}
              spellCheck={false}
            />
            {jsonError && (
              <p className="text-xs text-red-500">{jsonError}</p>
            )}
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Configuration passed to <code>mermaid.initialize()</code>.
            </p>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-gray-800 flex justify-end gap-2">
          <button 
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
          >
            Cancel
          </button>
          <button 
            onClick={handleSave}
            className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center gap-2"
          >
            <Save size={16} /> Save Changes
          </button>
        </div>

      </div>
    </div>
  );
};

export default SettingsModal;
