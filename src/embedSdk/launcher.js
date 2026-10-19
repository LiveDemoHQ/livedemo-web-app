// Sticky launchers for livedemo-embed.js: 'bubble' (chat bubble + teaser), 'pill'
// (orb that expands into an email capture pill with a demo preview card above it)
// and 'smartbar' (an "ask anything" search bar that opens the agent with the question).
// Agent strings only ever go through textContent / attributes, never innerHTML.

// ponytail: static free-mail list; swap for a proper free/disposable list if sales asks
const FREE_MAIL = ['gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'aol.com']
const TEASER_DISMISS_MS = 7 * 24 * 60 * 60 * 1000

// Page rules: '*' = every page, '/docs/*' = prefix, '/pricing' = exact (trailing slash ignored),
// '/home#pricing' = that path with that exact hash. Returns the index of the first match, or -1.
export function matchPageRule(rules, pathname, hash = '') {
    const clean = value => value.replace(/\/+$/, '') || '/'
    const path = clean(String(pathname || '/'))
    return (rules || []).findIndex((rule) => {
        const [rawPattern, patternHash] = String((rule && rule.urlPattern) || '').split('#')
        if (patternHash !== undefined && `#${patternHash}` !== hash) return false
        const pattern = clean(rawPattern)
        if (pattern === '*') return true
        if (pattern.endsWith('/*')) {
            const prefix = pattern.slice(0, -2)
            return path === (prefix || '/') || path.startsWith(`${prefix}/`)
        }
        return path === pattern
    })
}

// Custom preview uploads keep their extension (backend postAgentEmbedPreviewImage)
export const isVideoUrl = url => /\.(mp4|webm)(\?|#|$)/i.test(url || '')

export function isAllowedEmail(email, requireWorkEmail) {
    const value = String(email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return false
    return !requireWorkEmail || !FREE_MAIL.includes(value.split('@')[1])
}

const CSS = `
:host {
    all: initial; display: block; position: fixed; z-index: 2147483646; pointer-events: none;
    bottom: calc(24px + env(safe-area-inset-bottom, 0px));
    font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
    --ld-accent: #1070ff;
}
:host([data-pos="right"]) { right: 24px; }
:host([data-pos="left"]) { left: 24px; }
:host([data-pos="center"]) { left: 50%; transform: translateX(-50%); }
* { box-sizing: border-box; }
button { font: inherit; cursor: pointer; }
.ld-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ld-wrap { display: flex; flex-direction: column; gap: 12px; }
.ld-wrap > * { pointer-events: auto; }
:host([data-pos="right"]) .ld-wrap { align-items: flex-end; }
:host([data-pos="left"]) .ld-wrap { align-items: flex-start; }
:host([data-pos="center"]) .ld-wrap { align-items: center; }
.ld-brand { font-size: 11px; color: #6b7280; text-decoration: none; text-align: center; }
.ld-brand:hover { color: #111827; }
.ld-brand strong { font-weight: 600; }

.ld-bubble {
    width: 60px; height: 60px; border: 0; border-radius: 50%; padding: 0; overflow: hidden;
    background: var(--ld-accent); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
    color: #fff; display: grid; place-items: center;
}
.ld-bubble img, .ld-orb img, .ld-orb video { width: 100%; height: 100%; object-fit: cover; display: block; }
/* LemonSlice clips are 2:3 upper-body portraits: crop to the face, then zoom it to fill the circle */
/* Avatar pill position and zoom: the face is shifted by --ld-face-x/y and scaled by --ld-face-zoom */
.ld-orb img, .ld-orb video { transform: translate(var(--ld-face-x, 0%), var(--ld-face-y, 0%)) scale(var(--ld-face-zoom, 1)); }
.ld-bubble img.ld-portrait, .ld-orb img.ld-portrait { object-position: 50% 0%; }
.ld-orb video.ld-portrait {
    object-position: 50% 0%; transform-origin: 50% 35%;
    transform: translate(var(--ld-face-x, 0%), var(--ld-face-y, 0%)) scale(calc(var(--ld-face-zoom, 1) * 1.15));
}
/* Moved or zoomed out: the avatar's own picture, blurred, fills the circle behind it and the face's edges fade into it */
/* inset must exceed the blur radius or the blurred edge turns see-through at the rim */
/* --ld-face-tint: the editor's avatar background color, washed over the blurred picture */
.ld-orb.ld-face-out { position: relative; background: #1c1c1e; }
.ld-orb.ld-face-out::before {
    content: ''; position: absolute; inset: -50%; filter: blur(8px);
    background: linear-gradient(var(--ld-face-tint, transparent), var(--ld-face-tint, transparent)), #1c1c1e var(--ld-face-bg, none) center / cover;
}
.ld-orb.ld-face-out img, .ld-orb.ld-face-out video {
    position: relative;
    -webkit-mask-image: radial-gradient(closest-side, #000 70%, transparent);
    mask-image: radial-gradient(closest-side, #000 70%, transparent);
}
.ld-teaser {
    width: 300px; padding: 14px; border-radius: 14px; background: #fff; color: #111827;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.18); position: relative;
    animation: ld-up 220ms ease-out;
}
.ld-teaser p { margin: 0 24px 10px 0; font-size: 14px; line-height: 1.45; }
.ld-x { position: absolute; top: 6px; right: 6px; width: 24px; height: 24px; border: 0; background: none; color: #9ca3af; font-size: 16px; }
.ld-chips { display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px; }
.ld-chip {
    text-align: left; padding: 8px 10px; border: 1px solid #e5e7eb; border-radius: 10px;
    background: #f9fafb; color: #111827; font-size: 13px;
}
.ld-chip:hover { border-color: var(--ld-accent); }

.ld-card {
    position: relative; width: min(438px, calc(100vw - 24px)); aspect-ratio: 16 / 9;
    border-radius: 14px; overflow: hidden; background: #111318;
    box-shadow: 0 16px 48px rgba(0, 0, 0, 0.28);
    opacity: 0; visibility: hidden; transform: translateY(12px) scale(0.96); transform-origin: bottom center;
    transition: opacity 260ms ease, transform 320ms cubic-bezier(0.22, 1, 0.36, 1), visibility 320ms;
}
.ld-expanded .ld-card { opacity: 1; visibility: visible; transform: none; }
.ld-card-open { position: absolute; inset: 0; border: 0; padding: 0; background: none; }
.ld-card-open img, .ld-card-open video { width: 100%; height: 100%; object-fit: cover; display: block; }
.ld-cursor {
    position: absolute; left: 20%; top: 30%; width: 18px; height: 18px; pointer-events: none;
    border-left: 9px solid transparent; border-right: 9px solid transparent; border-bottom: 18px solid #fff;
    transform: rotate(-30deg); filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.5));
    animation: ld-cursor 4.5s ease-in-out 3;
}
.ld-cursor::after {
    content: ''; position: absolute; left: -14px; top: -6px; width: 28px; height: 28px; border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.8); opacity: 0; animation: ld-ripple 1.5s ease-out 9;
}
.ld-paused .ld-cursor, .ld-paused .ld-cursor::after { animation-play-state: paused; }
.ld-pause {
    position: absolute; right: 8px; bottom: 8px; width: 28px; height: 28px; border: 0; border-radius: 50%;
    background: rgba(0, 0, 0, 0.55); color: #fff; font-size: 11px;
}

/* Size setting only changes the closed icon circle; the open bar, its icon, text and buttons are the same for every size */
.ld-wrap {
    --ld-icon-size: 61px;
    --ld-pill-height: 52px; --ld-pill-open-width: 548px; --ld-pill-font-size: 17px;
    --ld-pill-button-size: 40px; --ld-pill-open-icon-size: 40px;
}
.ld-size-small { --ld-icon-size: 67px; }
.ld-size-large { --ld-icon-size: 98px; }
.ld-pill {
    display: flex; align-items: center; gap: 6px; height: var(--ld-icon-size); width: var(--ld-icon-size); padding: 0;
    border-radius: 999px; overflow: hidden;
    background: rgba(28, 28, 30, 0.55); backdrop-filter: blur(20px) saturate(160%); -webkit-backdrop-filter: blur(20px) saturate(160%);
    box-shadow: 0 8px 28px rgba(0, 0, 0, 0.25), inset 0 0 0 1px rgba(255, 255, 255, 0.14);
    transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1), height 320ms cubic-bezier(0.22, 1, 0.36, 1), padding 320ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ld-expanded .ld-pill {
    width: min(var(--ld-pill-open-width), calc(100vw - 24px));
    height: var(--ld-pill-height);
    padding: 0 6px;
}
.ld-orb {
    flex: 0 0 var(--ld-icon-size); width: var(--ld-icon-size); height: var(--ld-icon-size); border: 0; border-radius: 50%; padding: 0; overflow: hidden;
    background: radial-gradient(circle at 30% 30%, #fff 0, var(--ld-accent) 60%);
    animation: ld-pulse 2.4s ease-in-out infinite;
    transition: flex-basis 320ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1), height 320ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ld-expanded .ld-orb { flex-basis: var(--ld-pill-open-icon-size); width: var(--ld-pill-open-icon-size); height: var(--ld-pill-open-icon-size); }
.ld-expanded .ld-orb { animation: none; }
.ld-pill input {
    flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent;
    font: inherit; font-size: var(--ld-pill-font-size); color: rgba(255, 255, 255, 0.92); caret-color: #fff; opacity: 0; transition: opacity 150ms;
}
.ld-pill input::placeholder { color: rgba(255, 255, 255, 0.5); }
.ld-mic, .ld-go {
    flex: 0 0 var(--ld-pill-button-size); width: var(--ld-pill-button-size); height: var(--ld-pill-button-size); border: 0; border-radius: 50%; padding: 0;
    display: flex; align-items: center; justify-content: center; opacity: 0; transition: opacity 150ms;
}
.ld-mic { background: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.75); }
.ld-go { background: rgba(255, 255, 255, 0.22); color: #fff; transition: opacity 150ms, background 150ms; }
.ld-mic:hover, .ld-go:not(:disabled):hover { background: rgba(255, 255, 255, 0.32); }
.ld-go:disabled { opacity: 0.4 !important; cursor: default; }
.ld-expanded .ld-pill input, .ld-expanded .ld-mic, .ld-expanded .ld-go { opacity: 1; transition-delay: 120ms; }
.ld-pill:not(.ld-x-open) input, .ld-pill:not(.ld-x-open) .ld-mic, .ld-pill:not(.ld-x-open) .ld-go { visibility: hidden; }
.ld-pill:focus-within { box-shadow: 0 8px 28px rgba(0, 0, 0, 0.25), inset 0 0 0 1px rgba(255, 255, 255, 0.32); }
.ld-brand-pill { transition: opacity 200ms; }
.ld-wrap:not(.ld-expanded) .ld-brand-pill { opacity: 0; pointer-events: none; }

.ld-sphere { position: relative; display: block; width: 100%; height: 100%; border-radius: 50%; overflow: hidden; isolation: isolate; }
.ld-sphere::before, .ld-sphere::after, .ld-sphere i { content: ''; position: absolute; inset: 0; border-radius: 50%; }
.ld-sphere::after {
    background: radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.9) 0, rgba(255, 255, 255, 0.3) 16%, transparent 40%);
    box-shadow: inset 0 -4px 10px rgba(0, 0, 0, 0.2), inset 0 2px 6px rgba(255, 255, 255, 0.45);
}
.ld-sphere-orb { background: radial-gradient(circle, #d6e4ff 0, #7aa6ff 45%, #2f55c8 100%); }
.ld-sphere-orb::before {
    inset: -20%; filter: blur(4px); animation: ld-spin 6s linear infinite;
    background: conic-gradient(transparent, rgba(255, 255, 255, 0.8), transparent 35%, rgba(122, 166, 255, 0.85), transparent 70%);
}
.ld-sphere-orb i { inset: 20%; background: radial-gradient(circle, #fff, transparent 70%); filter: blur(3px); animation: ld-breathe 3s ease-in-out infinite; }
.ld-sphere-aurora { background: #0f1d4d; }
.ld-sphere-aurora::before { inset: -25%; background: conic-gradient(#7aa6ff, #2f55c8, #d6e4ff, #1c3580, #7aa6ff); filter: blur(6px); animation: ld-spin 4s linear infinite; }
.ld-sphere-aurora i { inset: 22%; background: radial-gradient(circle, rgba(214, 228, 255, 0.9), transparent 70%); animation: ld-breathe 2.4s ease-in-out infinite; }
.ld-sphere-plasma { background: radial-gradient(circle at 50% 60%, #2f55c8, #0f1d4d 95%); }
.ld-sphere-plasma::before {
    inset: -10%; filter: blur(5px); animation: ld-swirl 5s ease-in-out infinite;
    background: radial-gradient(circle at 30% 35%, rgba(214, 228, 255, 0.75), transparent 30%), radial-gradient(circle at 70% 70%, rgba(122, 166, 255, 0.8), transparent 35%);
}
.ld-sphere-plasma i { inset: -10%; background: radial-gradient(circle at 65% 30%, rgba(122, 166, 255, 0.65), transparent 35%); filter: blur(6px); animation: ld-swirl 7s ease-in-out infinite reverse; }
.ld-sphere-pulse { background: radial-gradient(circle at 35% 30%, #d6e4ff 0, #2f55c8 60%, #0f1d4d 125%); }
.ld-sphere-pulse::before, .ld-sphere-pulse i { inset: 30%; border: 2px solid rgba(214, 228, 255, 0.85); animation: ld-ring 2.2s ease-out infinite; }
.ld-sphere-pulse i { animation-delay: 1.1s; }
.ld-sphere-glow { background: #d6e4ff; }
.ld-sphere-glow::before {
    inset: -30%; filter: blur(7px); animation: ld-spin 5s linear infinite;
    background: conic-gradient(#7aa6ff, #d6e4ff, #2f55c8, #7aa6ff, #1c3580, #d6e4ff, #7aa6ff);
}
.ld-sphere-glow i { inset: 14%; background: radial-gradient(circle, #fff 0, rgba(255, 255, 255, 0.85) 35%, transparent 72%); filter: blur(2px); animation: ld-breathe 3.2s ease-in-out infinite; }
/* Watercolor wash in the LiveDemo primary: matte, so no glossy highlight */
.ld-sphere-blue {
    background: linear-gradient(175deg, #e3e9ff 0%, #b4cbff 16%, #5c9bff 36%, #1070ff 56%, #1a7dff 72%, #74b6ff 88%, #c4e2ff 100%);
}
.ld-sphere-blue::after { display: none; }
.ld-sphere-blue::before {
    inset: -15%; filter: blur(4px); animation: ld-drift 9s ease-in-out infinite;
    background:
        radial-gradient(ellipse 45% 14% at 68% 24%, rgba(227, 233, 255, 0.9), transparent 70%),
        radial-gradient(ellipse 50% 12% at 30% 40%, rgba(11, 79, 200, 0.55), transparent 70%),
        radial-gradient(ellipse 60% 14% at 58% 52%, rgba(122, 176, 255, 0.8), transparent 70%),
        radial-gradient(ellipse 40% 12% at 36% 66%, rgba(11, 79, 200, 0.5), transparent 70%),
        radial-gradient(ellipse 55% 22% at 70% 86%, rgba(214, 236, 255, 0.95), transparent 70%);
}
.ld-sphere-blue i {
    inset: -10%; filter: blur(2px); opacity: 0.6; animation: ld-drift 13s ease-in-out infinite reverse;
    background: repeating-linear-gradient(166deg, transparent 0, rgba(255, 255, 255, 0.4) 5%, transparent 10%, rgba(11, 79, 200, 0.3) 16%, transparent 22%);
}
.ld-smartchips {
    display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; max-width: min(var(--ld-pill-open-width), calc(100vw - 24px));
    transition: opacity 260ms ease, transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ld-smartchips .ld-chip { background: #fff; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08); border-radius: 999px; padding: 6px 12px; }
.ld-wrap:not(.ld-expanded) .ld-smartchips { opacity: 0; transform: translateY(8px); pointer-events: none; }

@keyframes ld-up { from { opacity: 0; transform: translateY(8px); } }
@keyframes ld-pulse { 50% { transform: scale(1.06); } }
@keyframes ld-spin { to { transform: rotate(360deg); } }
@keyframes ld-breathe { 50% { transform: scale(1.2); opacity: 0.7; } }
@keyframes ld-swirl { 50% { transform: rotate(180deg) scale(1.15); } }
@keyframes ld-drift { 50% { transform: translate(4%, -3%) rotate(8deg) scale(1.06); } }
@keyframes ld-ring { from { transform: scale(0.4); opacity: 1; } to { transform: scale(1.7); opacity: 0; } }
@keyframes ld-cursor { 0%, 100% { left: 20%; top: 30%; } 33% { left: 62%; top: 44%; } 66% { left: 40%; top: 70%; } }
@keyframes ld-ripple { 0%, 60% { opacity: 0; transform: scale(0.4); } 70% { opacity: 1; } 100% { opacity: 0; transform: scale(1.4); } }
@media (prefers-reduced-motion: reduce) {
    .ld-orb, .ld-teaser, .ld-sphere::before, .ld-sphere i { animation: none; }
    .ld-cursor, .ld-pause { display: none; }
    .ld-pill, .ld-card, .ld-smartchips { transition: none; }
}
`

const MIC_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/></svg>'
const CHAT_SVG = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>'
const SPHERES = ['orb', 'aurora', 'plasma', 'pulse', 'glow', 'blue']
const ARROW_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'

function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag)
    Object.entries(attrs).forEach(([key, value]) => {
        if (key === 'text') node.textContent = value
        else if (key === 'html') node.innerHTML = value // static SVG constants only
        else if (value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : value)
    })
    children.forEach(child => child && node.appendChild(child))
    return node
}

function brandLink(landingUrl, workspaceId, className) {
    const params = new URLSearchParams({
        utm_source: 'embed',
        utm_medium: 'widget',
        utm_campaign: workspaceId || '',
        utm_content: window.location.hostname
    })
    const link = el('a', {
        class: `ld-brand ${className || ''}`,
        href: `${landingUrl}?${params}`,
        target: '_blank',
        rel: 'noopener'
    })
    link.append('Powered by ', el('strong', { text: 'LiveDemo' }))
    return link
}

function avatarImg(agent) {
    return agent.avatarUrl
        ? el('img', { class: agent.avatarProvider === 'lemonslice' ? 'ld-portrait' : undefined, src: agent.avatarUrl, alt: '' })
        : null
}

// Looping face clip; the still image stays as poster and replaces it if the clip fails
function avatarVideo(agent) {
    if (!agent.avatarVideoUrl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return avatarImg(agent)
    const video = el('video', {
        class: agent.avatarProvider === 'lemonslice' ? 'ld-portrait' : undefined,
        src: agent.avatarVideoUrl,
        poster: agent.avatarUrl || undefined,
        autoplay: true,
        loop: true,
        playsinline: true,
        preload: 'auto',
        'aria-hidden': 'true'
    })
    video.muted = true
    video.addEventListener('error', () => {
        const img = avatarImg(agent)
        if (img) video.replaceWith(img)
        else video.remove()
    })
    return video
}

function teaserDismissed(agentId) {
    try {
        return Date.now() - Number(localStorage.getItem(`ld:teaser-dismissed:${agentId}`) || 0) < TEASER_DISMISS_MS
    } catch (e) {
        return false
    }
}

function buildBubble(agent, embed, ctx) {
    const wrap = el('div', { class: 'ld-wrap' })
    const bubble = el('button', {
        class: 'ld-bubble',
        type: 'button',
        'aria-label': `Chat with ${agent.name || 'our demo agent'}`,
        html: agent.avatarUrl ? '' : CHAT_SVG
    }, [avatarImg(agent)])
    bubble.addEventListener('click', () => ctx.onOpen({ trigger: 'bubble' }))
    bubble.addEventListener('pointerenter', ctx.onPrewarm)

    const teaserText = embed.teaserText === 'off' ? '' : (embed.teaserText || agent.welcomeMessage)
    if (teaserText && !teaserDismissed(agent._id)) {

        const close = el('button', { class: 'ld-x', type: 'button', 'aria-label': 'Dismiss', text: '×' })
        const chips = el('div', { class: 'ld-chips' }, (agent.starterQuestions || []).slice(0, 3).map((question) => {
            const chip = el('button', { class: 'ld-chip', type: 'button', text: question })
            chip.addEventListener('click', () => ctx.onOpen({ question, trigger: 'chip' }))
            chip.addEventListener('pointerenter', ctx.onPrewarm)
            return chip
        }))
        const teaser = el('div', { class: 'ld-teaser', role: 'status' }, [close, el('p', { text: teaserText }), chips, ctx.brand()])
        close.addEventListener('click', () => {
            teaser.remove()
            try {
                localStorage.setItem(`ld:teaser-dismissed:${agent._id}`, String(Date.now()))
            } catch (e) {}
        })
        setTimeout(() => wrap.insertBefore(teaser, bubble), Math.max(0, Number(embed.teaserDelayMs) || 0))
    }

    wrap.appendChild(bubble)
    return wrap
}

// 'pill' asks for an email; 'smartbar' is the same expanding pill asking a question
function buildPill(agent, embed, ctx) {
    const search = embed.launcher === 'smartbar'
    const smartbar = embed.smartbar || {}
    const pillConfig = search ? {} : (embed.pill || {})
    const preview = search ? { source: 'none' } : (embed.preview || {})
    const icon = search ? (smartbar.icon || 'orb') : (pillConfig.icon || 'avatar')
    const touch = window.matchMedia && window.matchMedia('(hover: none)').matches
    const expandMode = pillConfig.expand === 'hover' && touch ? 'click' : (pillConfig.expand || 'hover')
    const requireWork = !!pillConfig.requireWorkEmail
    const emailOptional = !!pillConfig.emailOptional
    const inputId = `ld-email-${Math.random().toString(36).slice(2)}`

    const wrap = el('div', { class: `ld-wrap ld-size-${pillConfig.size || 'medium'}` })
    const orb = el('button', {
        class: 'ld-orb',
        type: 'button',
        'aria-expanded': 'false',
        'aria-label': `Talk to ${agent.name || 'our demo agent'}`
    }, [
        SPHERES.includes(icon)
            ? el('span', { class: `ld-sphere ld-sphere-${icon}`, 'aria-hidden': 'true' }, [el('i')])
            : icon === 'video' ? avatarVideo(agent) : avatarImg(agent)
    ])
    const faceX = Number(pillConfig.faceX) || 0
    const faceY = Number(pillConfig.faceY) || 0
    const faceZoom = Number(pillConfig.faceZoom) || 100
    if (faceX || faceY || faceZoom !== 100) {

        orb.style.setProperty('--ld-face-x', `${faceX}%`)
        orb.style.setProperty('--ld-face-y', `${faceY}%`)
        orb.style.setProperty('--ld-face-zoom', String(faceZoom / 100))
    }
    if ((faceX || faceY || faceZoom < 100) && ['avatar', 'video'].includes(icon)) {

        orb.classList.add('ld-face-out')
        if (agent.avatarUrl) orb.style.setProperty('--ld-face-bg', `url(${JSON.stringify(agent.avatarUrl)})`)
        if (/^#[0-9a-f]{6}$/i.test(pillConfig.faceBg || '')) orb.style.setProperty('--ld-face-tint', `${pillConfig.faceBg}cc`)
    }
    const input = el('input', search
        ? {
            id: inputId,
            type: 'text',
            maxlength: '500',
            autocomplete: 'off',
            placeholder: smartbar.placeholder || `Ask anything about ${agent.name || 'the product'}`
        }
        : {
            id: inputId,
            type: 'email',
            autocomplete: 'email',
            placeholder: pillConfig.placeholder || 'Enter your work email',
            required: !emailOptional
        })
    const mic = !search && pillConfig.showMic !== false && agent.voiceEnabled
        ? el('button', { class: 'ld-mic', type: 'button', 'aria-label': 'Talk with voice', html: MIC_SVG })
        : null
    const go = el('button', { class: 'ld-go', type: 'submit', 'aria-label': search ? 'Ask' : 'Start the demo', disabled: true, html: ARROW_SVG })
    const form = el('form', { class: 'ld-pill', role: search ? 'search' : undefined, novalidate: true }, [
        orb,
        el('label', { class: 'ld-sr', for: inputId, text: search ? 'Ask a question' : 'Work email' }),
        input,
        mic,
        go
    ])

    let card = null
    let img = null
    const previewIsVideo = isVideoUrl(preview.resolvedImageUrl)
    if (preview.source !== 'none' && preview.resolvedImageUrl) {

        img = previewIsVideo
            ? el('video', { 'aria-label': `${agent.name || 'Product'} demo preview`, loop: true, playsinline: true, preload: 'none' })
            : el('img', { alt: `${agent.name || 'Product'} demo preview`, decoding: 'async' })
        // Autoplay is only allowed muted, and the attribute alone isn't enough in Chrome
        if (previewIsVideo) img.muted = true
        const open = el('button', { class: 'ld-card-open', type: 'button', 'aria-label': 'Open the demo' }, [img])
        card = el('div', { class: 'ld-card' }, [open])
        if (preview.animateCursor !== false || previewIsVideo) {

            const pause = el('button', { class: 'ld-pause', type: 'button', 'aria-label': 'Pause animation', text: '❚❚' })
            pause.addEventListener('click', () => {
                const paused = card.classList.toggle('ld-paused')
                pause.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation')
                pause.textContent = paused ? '►' : '❚❚'
                if (previewIsVideo) {

                    if (paused) img.pause()
                    else img.play().catch(() => {})
                }
            })
            card.append(preview.animateCursor !== false ? el('span', { class: 'ld-cursor', 'aria-hidden': 'true' }) : null, pause)
        }
        open.addEventListener('click', () => {
            if (!emailOptional && !input.value) input.focus()
            else submit('preview')
        })
    }

    const chips = search
        ? el('div', { class: 'ld-smartchips' }, (agent.starterQuestions || []).slice(0, 3).map((question) => {
            const chip = el('button', { class: 'ld-chip', type: 'button', text: question })
            chip.addEventListener('click', () => ctx.onOpen({ question, trigger: 'chip' }))
            return chip
        }))
        : null

    const valid = () => search || (emailOptional && !input.value.trim()) || isAllowedEmail(input.value, requireWork)
    let collapseTimer = null

    function expand() {
        clearTimeout(collapseTimer)
        if (wrap.classList.contains('ld-expanded')) return
        wrap.classList.add('ld-expanded')
        form.classList.add('ld-x-open')
        orb.setAttribute('aria-expanded', 'true')
        if (img && !img.src) img.src = preview.resolvedImageUrl
        if (previewIsVideo && !card.classList.contains('ld-paused')) img.play().catch(() => {})
        ctx.onPrewarm()
    }

    // Typed text or a focused input keeps it open unless forced (Esc)
    function collapse(force) {
        if (expandMode === 'always') return
        if (!force && (input.value || ctx.root.activeElement === input)) return
        wrap.classList.remove('ld-expanded')
        orb.setAttribute('aria-expanded', 'false')
        if (previewIsVideo) img.pause()
        setTimeout(() => {
            if (!wrap.classList.contains('ld-expanded')) form.classList.remove('ld-x-open')
        }, 320)
    }

    function submit(trigger) {
        if (!valid()) return
        if (search) {

            ctx.onOpen({ question: input.value.trim() || undefined, trigger, originRect: form.getBoundingClientRect() })
            input.value = ''
            return
        }
        const email = input.value.trim()
        ctx.onOpen({
            trigger,
            email: email || undefined,
            capturedVia: email ? 'embed_pill' : undefined,
            originRect: form.getBoundingClientRect()
        })
    }

    orb.addEventListener('click', () => {
        expand()
        input.focus()
    })
    input.addEventListener('input', () => {
        go.disabled = !valid()
    })
    form.addEventListener('submit', (event) => {
        event.preventDefault()
        submit(search ? 'smartbar' : 'pill')
    })
    if (mic) mic.addEventListener('click', () => ctx.onOpen({ trigger: 'pill_mic', originRect: form.getBoundingClientRect() }))
    wrap.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return
        collapse(true)
        orb.focus()
    })
    wrap.addEventListener('focusout', (event) => {
        if (!event.relatedTarget || wrap.contains(event.relatedTarget)) return
        collapseTimer = setTimeout(() => {
            if (!wrap.matches(':hover')) collapse()
        }, 400)
    })
    if (expandMode === 'hover') {

        wrap.addEventListener('pointerenter', expand)
        wrap.addEventListener('focusin', expand)
        wrap.addEventListener('pointerleave', () => {
            collapseTimer = setTimeout(collapse, 400)
        })
    }
    const onOutside = (event) => {
        if (!event.composedPath().includes(ctx.host)) collapse(true)
    }
    document.addEventListener('pointerdown', onOutside)
    ctx.cleanup.push(() => document.removeEventListener('pointerdown', onOutside))
    if (expandMode === 'always') expand()
    go.disabled = !valid()

    wrap.append(...[card || chips, form, ctx.brand('ld-brand-pill')].filter(Boolean))
    return wrap
}

// `mount` (editor preview) defaults to <body>; a transformed mount makes the fixed host sit inside it
export default function createLauncher({ agent, embed, landingUrl, onOpen, onPrewarm, mount }) {
    const host = document.createElement('div')
    host.setAttribute('data-livedemo-launcher', '')
    host.setAttribute('data-pos', embed.position || (['pill', 'smartbar'].includes(embed.launcher) ? 'center' : 'right'))
    if (embed.accentColor) host.style.setProperty('--ld-accent', embed.accentColor)
    const root = host.attachShadow({ mode: 'closed' })

    const ctx = {
        host,
        root,
        onOpen,
        onPrewarm,
        cleanup: [],
        brand: className => (embed.showBranding !== false ? brandLink(landingUrl, agent.workspaceId, className) : null)
    }
    const build = ['pill', 'smartbar'].includes(embed.launcher) ? buildPill : buildBubble
    const view = build(agent, embed, ctx)
    root.append(el('style', { text: CSS }), view)
    const target = mount || document.body
    target.appendChild(host)

    return {
        show: () => { host.style.display = '' },
        hide: () => { host.style.display = 'none' },
        destroy: () => {
            ctx.cleanup.forEach(fn => fn())
            host.remove()
        }
    }
}
