# Mermaid Previewer Sidebar (Rebuilt)

A modern, open-source Chrome Extension that allows you to preview Mermaid diagrams instantly in a sidebar. Perfect for developers, technical writers, and anyone who uses Mermaid.js.

## Features

- **Live Preview:** Real-time rendering of Mermaid diagrams as you type.
- **Site-by-Site Side Panel:** Open the side panel on a specific tab without cluttering your other tabs.
- **Syntax Highlighting:** Integrated code editor with Mermaid syntax highlighting.
- **Auto-Fix:** Automatically wraps node labels in quotes to fix common syntax errors.
- **Full Screen View:** Open diagrams in a dedicated full-screen tab for better visibility.
- **Configurable:** Customize Mermaid configuration (JSON) and toggle features via settings.
- **Dark Mode Support:** Automatically adapts to your system's color scheme.

## Installation

1.  Clone or download this repository.
2.  Open Chrome and navigate to `chrome://extensions/`.
3.  Enable **Developer mode** in the top right corner.
4.  Click **Load unpacked**.
5.  Select the `rebuilt/dist` directory from this project.

## Development

1.  Navigate to the `rebuilt` directory:
    ```bash
    cd rebuilt
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Build the extension:
    ```bash
    npm run build
    ```
    The output will be in the `dist` directory.

## Acknowledgments

This project is a rebuilt and modernized version inspired by the original [Mermaid Previewer Sidebar](https://chromewebstore.google.com/detail/mermaid-previewer-sidebar/lnonkgagpopbfimnmlebdhdchakihdcf).
