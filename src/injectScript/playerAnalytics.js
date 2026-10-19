// Analytics events for the story player (injectScript) and the agent player (agentInjectScript).
// Framed on a customer page: events go to the host via postMessage and livedemo-embed.js / the docs snippet
// forwards them into the host's own GA / Segment. Server-side GA4 / Segment is the webhooks' job (backend).

let stepNumber = 0
let completed = false

function context() {
    const cfg = window.config || {}
    return {
        demo_id: cfg.storyId,
        demo_name: cfg.storyDemo && cfg.storyDemo.name,
        step_count: cfg.STEPS && cfg.STEPS.length,
        ...(stepNumber ? { step_number: stepNumber } : {}),
        ...(cfg.sessionId ? { session_id: cfg.sessionId } : {})
    }
}

// Same double-post as step_index_changed: the agent player frames the story player and may itself be framed
function post(name, properties) {
    const message = { type: 'livedemo:event', name, properties }
    const top = window.top || window
    if (top !== window) top.postMessage(message, '*')
    if (window.parent !== window && window.parent !== top) window.parent.postMessage(message, '*')
}

export default function emitPlayerEvent(name, properties = {}) {
    if (name === 'livedemo_step_view') stepNumber = properties.step_number
    const payload = { ...context(), ...properties }
    post(name, payload)

    const stepCount = payload.step_count
    if (name === 'livedemo_step_view' && stepCount && stepNumber === stepCount && !completed) {

        completed = true
        emitPlayerEvent('livedemo_demo_complete', {})
    }
}
