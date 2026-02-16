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

export const svgToPngDataUrl = async (svgContent: string, scale = 2): Promise<string> => {
  const parseDimension = (value: string | null): number => {
    if (!value) return NaN;
    const trimmed = value.trim();
    if (trimmed.endsWith('%')) return NaN;
    const parsed = parseFloat(trimmed);
    return Number.isFinite(parsed) ? parsed : NaN;
  };

  const svgMatch = svgContent.match(/<svg\b[^>]*>/i);
  if (!svgMatch) {
    throw new Error('No SVG element found.');
  }

  const svgTag = svgMatch[0];
  const widthMatch = svgTag.match(/\bwidth=["']([^"']+)["']/i);
  const heightMatch = svgTag.match(/\bheight=["']([^"']+)["']/i);
  const viewBoxMatch = svgTag.match(/\bviewBox=["']([^"']+)["']/i);

  let width = parseDimension(widthMatch?.[1] ?? null);
  let height = parseDimension(heightMatch?.[1] ?? null);

  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
    const viewBox = viewBoxMatch?.[1].trim().split(/\s+/).map((v) => parseFloat(v));
    if (viewBox && viewBox.length === 4) {
      const viewWidth = Math.abs(viewBox[2] - viewBox[0]);
      const viewHeight = Math.abs(viewBox[3] - viewBox[1]);
      if (Number.isFinite(viewWidth) && viewWidth > 0) width = viewWidth;
      if (Number.isFinite(viewHeight) && viewHeight > 0) height = viewHeight;
    }
  }

  if (!Number.isFinite(width) || width <= 0) width = 1024;
  if (!Number.isFinite(height) || height <= 0) height = 768;

  const upsertSvgAttr = (tag: string, attr: string, value: string) => {
    const attrRegex = new RegExp(`\\b${attr}=["'][^"']*["']`, 'i');
    if (attrRegex.test(tag)) {
      return tag.replace(attrRegex, `${attr}="${value}"`);
    }
    return tag.replace('<svg', `<svg ${attr}="${value}"`);
  };

  let normalizedSvgTag = svgTag;
  if (!/\bxmlns=/.test(normalizedSvgTag)) {
    normalizedSvgTag = normalizedSvgTag.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bxmlns:xlink=/.test(normalizedSvgTag)) {
    normalizedSvgTag = normalizedSvgTag.replace('<svg', '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  }

  normalizedSvgTag = upsertSvgAttr(normalizedSvgTag, 'width', `${width}`);
  normalizedSvgTag = upsertSvgAttr(normalizedSvgTag, 'height', `${height}`);
  const normalizedSvgMarkup = svgContent.replace(svgTag, normalizedSvgTag);

  const loadImageFromSource = (source: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const image = new Image();

      const done = () => {
        resolve(image);
      };

      image.onload = done;
      image.onerror = () => reject(new Error('Failed to load SVG for image conversion.'));
      image.src = source;
    });
  };

  let image: HTMLImageElement;
  const normalizedSvg = `<?xml version="1.0" encoding="UTF-8"?>\n${normalizedSvgMarkup}`;
  const blob = new Blob([normalizedSvg], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  try {
    image = await loadImageFromSource(blobUrl);
  } catch {
    URL.revokeObjectURL(blobUrl);
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(normalizedSvg)}`;
    image = await loadImageFromSource(dataUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }

  const canvas = document.createElement('canvas');
  const naturalWidth = Math.max(1, Math.round(image.naturalWidth || width));
  const naturalHeight = Math.max(1, Math.round(image.naturalHeight || height));
  const finalWidth = Math.max(1, Math.round(naturalWidth * scale));
  const finalHeight = Math.max(1, Math.round(naturalHeight * scale));
  canvas.width = finalWidth;
  canvas.height = finalHeight;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Unable to create canvas context.');
  }

  if (naturalWidth > 0 && naturalHeight > 0) {
    width = Math.min(width, naturalWidth);
    height = Math.min(height, naturalHeight);
  }
  context.drawImage(image, 0, 0, finalWidth, finalHeight);
  return canvas.toDataURL('image/png');
};
