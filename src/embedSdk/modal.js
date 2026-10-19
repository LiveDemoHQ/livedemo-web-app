// Modal + player iframe for livedemo-embed.js. Closed shadow root so host-page CSS can't reach it.

const CSS = `
:host { all: initial; }
.ld-root { position: fixed; inset: 0; z-index: 2147483647; display: none; font-family: system-ui, sans-serif; }
.ld-root.ld-open { display: block; }
.ld-backdrop { position: absolute; inset: 0; background: rgba(10, 12, 16, 0.6); opacity: 0; transition: opacity 200ms; }
.ld-open .ld-backdrop { opacity: 1; }
.ld-dialog {
    position: absolute; top: 50%; left: 50%;
    width: min(1200px, 94vw); height: min(780px, 90vh);
    margin-top: calc(min(780px, 90vh) / -2); margin-left: calc(min(1200px, 94vw) / -2);
    border-radius: 16px; overflow: hidden; background: #111318;
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
}
.ld-dialog iframe { width: 100%; height: 100%; border: 0; display: block; }
.ld-spinner {
    position: absolute; top: 50%; left: 50%; width: 36px; height: 36px; margin: -18px 0 0 -18px;
    border: 3px solid rgba(255, 255, 255, 0.25); border-top-color: #fff; border-radius: 50%;
    animation: ld-spin 0.8s linear infinite;
}
.ld-ready .ld-spinner { display: none; }
.ld-close {
    position: absolute; top: 12px; right: 12px; width: 36px; height: 36px; border: 0; border-radius: 50%;
    background: rgba(0, 0, 0, 0.55); color: #fff; font-size: 20px; line-height: 36px; cursor: pointer;
}
.ld-ready .ld-close { display: none; }
.ld-sentinel { position: absolute; width: 1px; height: 1px; overflow: hidden; }
@keyframes ld-spin { to { transform: rotate(360deg); } }
@media (max-width: 767px), (max-height: 560px) and (max-width: 900px) {
    .ld-dialog { top: 0; left: 0; width: 100%; height: 100%; margin: 0; border-radius: 0; }
}
@media (prefers-reduced-motion: reduce) {
    .ld-backdrop { transition: none; }
    .ld-spinner { animation-duration: 2.4s; }
}
`

// Visitor context goes in the fragment: browsers never send it to the server or CDN logs
export function playerSrc(api, agentId, { host, demoId, fragment }) {
    const query = new URLSearchParams({ embed: '1', host })
    if (demoId) query.set('demo', demoId)
    const hash = new URLSearchParams()
    Object.entries(fragment || {}).forEach(([key, value]) => {
        if (value) hash.set(key, value)
    })
    return `${api}/agents/${encodeURIComponent(agentId)}/player?${query}#${hash}`
}

export default function createModal({ api, agentName, onMessage }) {
    const apiOrigin = new URL(api).origin
    const host = document.createElement('div')
    host.setAttribute('data-livedemo-modal', '')
    const shadow = host.attachShadow({ mode: 'closed' })

    const style = document.createElement('style')
    style.textContent = CSS
    const root = document.createElement('div')
    root.className = 'ld-root'
    const backdrop = document.createElement('div')
    backdrop.className = 'ld-backdrop'
    const dialog = document.createElement('div')
    dialog.className = 'ld-dialog'
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('aria-modal', 'true')
    dialog.setAttribute('aria-label', agentName || 'Demo agent')
    const spinner = document.createElement('div')
    spinner.className = 'ld-spinner'
    const closeButton = document.createElement('button')
    closeButton.className = 'ld-close'
    closeButton.type = 'button'
    closeButton.setAttribute('aria-label', 'Close')
    closeButton.textContent = '×'
    // Tab out of the iframe lands on a sentinel that sends focus back in
    const sentinelStart = document.createElement('span')
    const sentinelEnd = document.createElement('span')
    sentinelStart.className = sentinelEnd.className = 'ld-sentinel'
    sentinelStart.tabIndex = sentinelEnd.tabIndex = 0

    dialog.append(spinner, closeButton)
    root.append(backdrop, sentinelStart, dialog, sentinelEnd)
    shadow.append(style, root)

    let iframe = null
    let currentDemoId = ''
    let returnFocus = null
    let previousOverflow = ''
    const isOpen = () => root.classList.contains('ld-open')

    function post(type, data = {}) {
        if (iframe && iframe.contentWindow) iframe.contentWindow.postMessage({ type, ...data }, apiOrigin)
    }

    function focusFrame() {
        (iframe || closeButton).focus()
    }

    function onKeyDown(event) {
        if (event.key === 'Escape' && isOpen()) close()
    }

    function onWindowMessage(event) {
        if (!iframe || event.origin !== apiOrigin || event.source !== iframe.contentWindow) return
        const data = event.data || {}
        if (typeof data.type !== 'string') return
        if (data.type === 'ld:ready') root.classList.add('ld-ready')
        onMessage(data.type, data)
    }

    function animateFrom(originRect) {
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (!originRect || reduced) return
        const end = dialog.getBoundingClientRect()
        dialog.style.transformOrigin = '0 0'
        dialog.style.transition = 'none'
        dialog.style.transform = `translate(${originRect.left - end.left}px, ${originRect.top - end.top}px) ` +
            `scale(${originRect.width / end.width}, ${originRect.height / end.height})`
        dialog.getBoundingClientRect()
        dialog.style.transition = 'transform 280ms cubic-bezier(0.2, 0.8, 0.2, 1)'
        dialog.style.transform = ''
    }

    function open({ src, demoId, question, originRect, trigger }) {
        if (!host.isConnected) document.body.appendChild(host)
        if (iframe && demoId && demoId !== currentDemoId) reset()

        if (!iframe) {

            iframe = document.createElement('iframe')
            iframe.title = agentName || 'Demo agent'
            iframe.allow = 'microphone; autoplay; clipboard-write; fullscreen'
            iframe.src = src
            currentDemoId = demoId || ''
            dialog.appendChild(iframe)
        } else if (question) {

            post('ld:ask', { question })
        }

        if (isOpen()) return
        returnFocus = trigger || document.activeElement
        previousOverflow = document.documentElement.style.overflow
        document.documentElement.style.overflow = 'hidden'
        root.classList.add('ld-open')
        animateFrom(originRect)
        document.addEventListener('keydown', onKeyDown)
        focusFrame()
    }

    function close() {
        if (!isOpen()) return
        root.classList.remove('ld-open')
        document.documentElement.style.overflow = previousOverflow
        document.removeEventListener('keydown', onKeyDown)
        if (returnFocus && returnFocus.focus) returnFocus.focus()
    }

    // Hang-up: next open starts a fresh session
    function reset() {
        if (iframe) iframe.remove()
        iframe = null
        root.classList.remove('ld-ready')
    }

    backdrop.addEventListener('click', () => onMessage('ld:close', {}))
    closeButton.addEventListener('click', () => onMessage('ld:close', {}))
    sentinelStart.addEventListener('focus', focusFrame)
    sentinelEnd.addEventListener('focus', focusFrame)
    window.addEventListener('message', onWindowMessage)

    return {
        open,
        close,
        reset,
        post,
        isLoaded: () => !!iframe
    }
}
