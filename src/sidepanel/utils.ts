export const fixMermaidCode = (code: string): string => {
  // Heuristic: Automatically double quote content inside [], (), {} if it's not already quoted.
  // This handles complex cases including newlines and nested parenthesis by matching explicitly.
  
  // Regex Explanation:
  // Match ID (alphanumeric+underscore) followed by optional whitespace.
  // Then match one of three groups:
  // 1. [...] -> Group 2=[, Group 3=Content, Group 4=]
  // 2. (...) -> Group 5=(, Group 6=Content, Group 7=)
  // 3. {...} -> Group 8={, Group 9=Content, Group 10=}
  // Using [\s\S]*? for non-greedy match across lines until the closing bracket.
  
  const regex = /([a-zA-Z0-9_]+)\s*(?:(\[)([\s\S]*?)(\])|(\()([\s\S]*?)(\))|(\{)([\s\S]*?)(\}))/g;

  return code.replace(regex, (match, id, sqOpen, sqContent, sqClose, rndOpen, rndContent, rndClose, curlOpen, curlContent, curlClose) => {
      
      let open, content, close;

      if (sqOpen) {
          open = sqOpen; content = sqContent; close = sqClose;
      } else if (rndOpen) {
          open = rndOpen; content = rndContent; close = rndClose;
      } else if (curlOpen) {
          open = curlOpen; content = curlContent; close = curlClose;
      } else {
          return match;
      }

      if (!content || !content.trim()) return match;
      
      // If already quoted, leave it (simple check for leading quote)
      if (content.trim().startsWith('"')) return match;

      return `${id}${open}"${content}"${close}`;
  });
};

export const DEFAULT_MERMAID_CONFIG = {
  theme: "default",
  themeVariables: {
    fontFamily: "arial"
  },
  flowchart: {
    curve: "basis"
  }
};