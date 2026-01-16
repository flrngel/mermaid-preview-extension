import React from 'react';
import Editor from 'react-simple-code-editor';
import { highlight, languages } from 'prismjs';
import 'prismjs/components/prism-mermaid';
import 'prismjs/themes/prism.css'; // Basic theme, we'll override for dark mode

// Manual definition for mermaid if prismjs doesn't load it automatically via the component import
// (Prism's mermaid support can be flaky in some bundles, so we ensure a basic fallback)
if (!languages.mermaid) {
  languages.mermaid = {
    'comment': /%%.*/,
    'string': /"[^"]*"/,
    'keyword': /\b(graph|flowchart|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|pie|gitGraph|journey|mindmap)\b/,
    'arrow': /-->|---|==>|-.->|\.\.>/,
  };
}

interface Props {
  code: string;
  onChange: (code: string) => void;
}

const CodeEditor: React.FC<Props> = ({ code, onChange }) => {
  return (
    <div className="font-mono text-sm h-full overflow-auto bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
      <Editor
        value={code}
        onValueChange={onChange}
        highlight={(code) => highlight(code, languages.mermaid || languages.text, 'mermaid')}
        padding={16}
        className="font-mono min-h-full"
        style={{
          fontFamily: '"Fira Code", "Fira Mono", monospace',
          fontSize: 13,
          backgroundColor: 'transparent', 
        }}
        textareaClassName="focus:outline-none"
      />
      <style>{`
        /* Dark mode overrides for Prism */
        @media (prefers-color-scheme: dark) {
          code[class*="language-"],
          pre[class*="language-"] {
            color: #f8f8f2;
            text-shadow: 0 1px rgba(0, 0, 0, 0.3);
          }
          .token.comment,
          .token.prolog,
          .token.doctype,
          .token.cdata {
            color: #6272a4;
          }
          .token.punctuation {
            color: #f8f8f2;
          }
          .token.property,
          .token.tag,
          .token.constant,
          .token.symbol,
          .token.deleted {
            color: #ff79c6;
          }
          .token.boolean,
          .token.number {
            color: #bd93f9;
          }
          .token.selector,
          .token.attr-name,
          .token.string,
          .token.char,
          .token.builtin,
          .token.inserted {
            color: #50fa7b;
          }
          .token.operator,
          .token.entity,
          .token.url,
          .language-css .token.string,
          .style .token.string {
            color: #f8f8f2;
          }
          .token.atrule,
          .token.attr-value,
          .token.function,
          .token.class-name {
            color: #f1fa8c;
          }
          .token.keyword {
            color: #8be9fd;
          }
          .token.regex,
          .token.important {
            color: #ffb86c;
          }
        }
      `}</style>
    </div>
  );
};

export default CodeEditor;
