// Background script

// Track open side panels per tab
const openSidePanels = new Set<number>();

// Listen for connections from side panel to track state
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'sidepanel' && port.sender?.tab?.id) {
    const tabId = port.sender.tab.id;
    openSidePanels.add(tabId);
    
    port.onDisconnect.addListener(() => {
      openSidePanels.delete(tabId);
    });
  }
});

const setupGlobalState = async () => {
  await chrome.sidePanel.setOptions({ enabled: false });
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
};

const enableSidePanelForTab = async (tabId: number) => {
  await chrome.sidePanel.setOptions({
    tabId,
    path: 'sidepanel.html',
    enabled: true
  });
};

chrome.runtime.onInstalled.addListener(async () => {
  await setupGlobalState();
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (tab.id) enableSidePanelForTab(tab.id);
  }

  chrome.contextMenus.create({
    id: "preview-mermaid",
    title: "Preview Mermaid Diagram",
    contexts: ["selection"]
  });

  chrome.contextMenus.create({
    id: "open-sidepanel",
    title: "Toggle Mermaid Previewer",
    contexts: ["all"]
  });
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  enableSidePanelForTab(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete') {
    enableSidePanelForTab(tabId);
  }
});

// Extension icon click handled natively by openPanelOnActionClick: true

// Handle Messages
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === 'RENDER_MERMAID') {
    const tabId = sender.tab?.id;
    if (tabId) {
       const savePromise = chrome.storage.local.set({ [`mermaidCode_${tabId}`]: message.code });
       enableSidePanelForTab(tabId);
       
       // If not open, try to open.
       if (!openSidePanels.has(tabId)) {
           chrome.sidePanel.open({ tabId }).then(() => {
              return savePromise;
           }).catch((err) => {
              console.warn("Side panel open failed, falling back to tab:", err);
              chrome.tabs.create({ url: `fullscreen.html?tabId=${tabId}` });
              return savePromise;
           });
       }
       return true;
    }
  }
});

// Handle Context Menus
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  const tabId = tab.id;

  if (info.menuItemId === "preview-mermaid" && info.selectionText) {
    await chrome.storage.local.set({ [`mermaidCode_${tabId}`]: info.selectionText });
    await enableSidePanelForTab(tabId);
    
    if (!openSidePanels.has(tabId)) {
        chrome.sidePanel.open({ tabId }).catch(console.error);
    }
  } else if (info.menuItemId === "open-sidepanel") {
    // Toggle Logic
    if (openSidePanels.has(tabId)) {
        // Close it: Disable
        await chrome.sidePanel.setOptions({ tabId, enabled: false });
        // Wait a bit to ensure it closes before re-enabling (so it's ready for next click)
        setTimeout(() => {
            chrome.sidePanel.setOptions({ tabId, enabled: true, path: 'sidepanel.html' });
        }, 100);
    } else {
        await enableSidePanelForTab(tabId);
        chrome.sidePanel.open({ tabId }).catch(console.error);
    }
  }
});