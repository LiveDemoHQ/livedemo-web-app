import { useEffect, useMemo, useState } from 'react'

const POLL_MS = 100
const GIVE_UP_MS = 1500

// beacon-less tooltips point at the node's edge on their placement side
export function anchorPoint(rect, placement, hideBeacon) {
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const side = hideBeacon && placement ? placement.split('-')[0] : null
  const edges = {
    left: [rect.left, y],
    right: [rect.left + rect.width, y],
    top: [x, rect.top],
    bottom: [x, rect.top + rect.height]
  }
  const [frameX, frameY] = edges[side] || [x, y]
  return { frameX: Math.round(frameX), frameY: Math.round(frameY) }
}

function rectOf(mirror, nodeId) {
  const node = mirror && nodeId != null ? mirror.getNode(nodeId) : null
  const rect = node && node.getBoundingClientRect ? node.getBoundingClientRect() : null
  return rect && (rect.width || rect.height) ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null
}

/**
 * AI-edited pages can move the clicked element, so a hotspot with an rrwebNodeId
 * sits on that node's centre (or edge, for hideBeacon) in the replayer; otherwise
 * (or if the node never shows up) it keeps its recorded frameX/frameY.
 * hideBeacon or spotlightShadow also gets anchorRect (the node's box); hideBeacon with clickNodeId gets clickRect (the node that advances the step).
 * ponytail: one lookup after the screen renders; no tracking of later layout changes.
 */
export default function useAnchoredHotspot(view) {
  const nodeId = view && view.hotspot ? view.hotspot.rrwebNodeId : null
  const clickNodeId = view && view.hotspot ? view.hotspot.clickNodeId : null
  const placement = view && view.hotspot ? view.hotspot.placement : null
  const hideBeacon = !!(view && view.hotspot && view.hotspot.hideBeacon)
  const spotlight = !!(view && view.hotspot && view.hotspot.spotlightShadow)
  const [anchor, setAnchor] = useState(null)

  useEffect(() => {
    setAnchor(null)
    if (nodeId == null) {
      return undefined
    }
    const startedAt = Date.now()
    const timer = setInterval(() => {
      const replayer = window.__livedemoActiveReplayer
      const mirror = replayer && replayer.getMirror ? replayer.getMirror() : null
      const rect = rectOf(mirror, nodeId)
      if (rect) {
        const clickRect = hideBeacon ? rectOf(mirror, clickNodeId) : null
        setAnchor({
          ...anchorPoint(rect, placement, hideBeacon),
          ...((hideBeacon || spotlight) && { anchorRect: rect }),
          ...(clickRect && { clickRect })
        })
        clearInterval(timer)
      } else if (Date.now() - startedAt > GIVE_UP_MS) {
        clearInterval(timer)
      }
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [nodeId, clickNodeId, placement, hideBeacon, spotlight])

  return useMemo(() => (anchor && view && view.hotspot
    ? { ...view, hotspot: { ...view.hotspot, ...anchor } }
    : view), [view, anchor])
}
