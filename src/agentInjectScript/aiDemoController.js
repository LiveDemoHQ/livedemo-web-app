import ENV from '../config.json'

// The agent never mounts WalkthroughComponent. It iframes the same preview URL
// ShareDropdown already generates, and steps inside one demo via the
// `changeStep` postMessage the player already listens for.
// vars: base64url personalization from the backend ({{company}}, {{firstName}}…), passed through as-is
export function storyEmbedSrc(workspaceId, storyId, stepNumber = 1, vars = '') {
  const ws = String(workspaceId?._id || workspaceId || '')
  const story = String(storyId?._id || storyId || '')
  // inAgent: the demo skips its own rrweb session — the agent page records it
  return `${ENV.STORIES_API}/workspaces/${ws}/stories/${story}/preview?step=${stepNumber}&embed&disableAudio=true&inAgent=true${vars ? `&vars=${encodeURIComponent(vars)}` : ''}`
}

export function createAiDemoController(iframeRef) {
  return {
    openDemo(workspaceId, storyId, stepNumber = 1, vars = '') {
      if (iframeRef.current) {
        iframeRef.current.src = storyEmbedSrc(workspaceId, storyId, stepNumber, vars)
      }
    },
    navigateToStep(_workspaceId, _storyId, stepNumber) {
      const win = iframeRef.current && iframeRef.current.contentWindow
      if (!win) return
      win.postMessage({ type: 'changeStep', stepNumber }, '*')
    },
  }
}
