// Background script

// 1. Disable side panel globally to prevent "sticky" global behavior.
// 2. Enable side panel PER TAB (Locally) to ensure independent open/closed state.
// 3. Handle open events manually.
const ACTIVE_TAB_STORAGE_KEY = 'mermaidActiveTabId';
const FULLSCREEN_PAGE_URL = chrome.runtime.getURL('fullscreen.html');

const setupGlobalState = async () => {
  // Disable globally
  await chrome.sidePanel.setOptions({ enabled: false });
  // Enable default click behavior to get native toggle functionality via icon
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
};

const enableSidePanelForTab = async (tabId: number) => {
  // Enable the side panel specifically for this tab.
  // This creates a "Local" side panel state for this tab.
  await chrome.sidePanel.setOptions({
    tabId,
    path: 'sidepanel.html',
    enabled: true
  });
};

const disableSidePanelForTab = async (tabId: number) => {
  await chrome.sidePanel.setOptions({
    tabId,
    enabled: false
  });
};

const isFullscreenTab = (tab: chrome.tabs.Tab) => {
  const tabUrl = tab.pendingUrl ?? tab.url;
  return typeof tabUrl === 'string' && tabUrl.startsWith(FULLSCREEN_PAGE_URL);
};

const syncSidePanelStateForTab = async (tab: chrome.tabs.Tab) => {
  const tabId = tab.id;
  if (!tabId) return;

  if (isFullscreenTab(tab)) {
    await disableSidePanelForTab(tabId);
    return;
  }

  await enableSidePanelForTab(tabId);
  if (tab.active) {
    await setActiveTabId(tabId);
  }
};

const setActiveTabId = async (tabId: number) => {
  await chrome.storage.local.set({ [ACTIVE_TAB_STORAGE_KEY]: tabId });
};

chrome.runtime.onInstalled.addListener(async () => {
  await setupGlobalState();
  
  // Enable for all existing tabs on install
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    await syncSidePanelStateForTab(tab);
  }
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab?.id && !isFullscreenTab(activeTab)) {
    await setActiveTabId(activeTab.id);
  }

  // Context Menus
  chrome.contextMenus.create({
    id: "preview-mermaid",
    title: "Preview Mermaid Diagram",
    contexts: ["selection"]
  });

  chrome.contextMenus.create({
    id: "open-sidepanel",
    title: "Open Mermaid Preview",
    contexts: ["all"]
  });
});

// Ensure side panel is enabled for new/active tabs
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    await syncSidePanelStateForTab(tab);
  } catch (error) {
    console.warn('Failed to sync side panel for activated tab:', error);
  }
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    void syncSidePanelStateForTab(tab).catch((error) => {
      console.warn('Failed to sync side panel for updated tab:', error);
    });
  }
});

// Handle Messages
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === 'RENDER_MERMAID') {
    const tabId = sender.tab?.id;
    if (tabId) {
      setActiveTabId(tabId);
       // Save code
       const savePromise = chrome.storage.local.set({ [`mermaidCode_${tabId}`]: message.code });
       
       // Ensure enabled
       enableSidePanelForTab(tabId);

       // Attempt to open side panel
       chrome.sidePanel.open({ tabId }).then(() => {
          return savePromise;
       }).catch((err) => {
          console.warn("Side panel open failed (gesture limitation), falling back to tab:", err);
          chrome.tabs.create({ url: `fullscreen.html?tabId=${tabId}` });
          return savePromise;
       });
       
       return true;
    }
  }
});

// Handle Context Menus
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  const tabId = tab.id;
  setActiveTabId(tabId);

  // 1. Attempt to open side panel IMMEDIATELY to satisfy user gesture requirements.
  // We do not await storage or enable calls here.
  chrome.sidePanel.open({ tabId }).catch((err) => {
      console.error("Failed to open side panel from context menu:", err);
  });

  // 2. Perform logic (save code, ensure enabled) in parallel
  enableSidePanelForTab(tabId);

  if (info.menuItemId === "preview-mermaid" && info.selectionText) {
    chrome.storage.local.set({ [`mermaidCode_${tabId}`]: info.selectionText });
  }
});
