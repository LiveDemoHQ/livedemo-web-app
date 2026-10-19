// livedemo-embed.js — runs a LiveDemo AI Demo Agent on a customer's site.
// <script src=".../static/livedemo-embed.js" data-agent-id="…" async></script>
// Vanilla JS on purpose: this ships on every page view of every customer page.
import ENV from '../config.json'
import createLauncher, { matchPageRule } from './launcher.js'
import createModal, { playerSrc } from './modal.js'

const API = ENV.STORIES_API
const LANDING_URL = ENV.LANDING_URL

// Agent player messages that become analytics events. ld:lead carries an email, which GA forbids, so only ids go out.
const ANALYTICS_EVENTS = {
    'ld:ready': 'livedemo_agent_open',
    'ld:lead': 'livedemo_lead_captured',
    'ld:demo': 'livedemo_agent_demo_open',
    'ld:calendar': 'livedemo_agent_calendar_open',
    'ld:booked': 'livedemo_meeting_booked',
    'ld:cta': 'livedemo_cta_click'
}

const analyticsProps = (agentId, data) => ({
    agent_id: agentId,
    ...(data.sessionId ? { session_id: data.sessionId } : {}),
    ...(data.demoId ? { demo_id: data.demoId } : {}),
    ...(data.stepNumber ? { step_number: data.stepNumber } : {}),
    ...(data.cta ? { cta: data.cta } : {})
})

// SPA routers navigate with pushState/replaceState, which fire no event; back/forward fires popstate,
// #anchor links fire hashchange
function onPathChange(fn) {
    const current = () => window.location.pathname + window.location.hash
    let path = current()
    const check = () => {
        if (current() === path) return
        path = current()
        fn()
    }
    for (const method of ['pushState', 'replaceState']) {
        const original = history[method]
        history[method] = function (...args) {
            const result = original.apply(this, args)
            check()
            return result
        }
    }
    window.addEventListener('popstate', check)
    window.addEventListener('hashchange', check)
}

function boot() {
    if (window.LiveDemo && window.LiveDemo.loaded) return

    const script = document.currentScript || document.querySelector('script[data-agent-id]')
    const mainAgentId = script && script.getAttribute('data-agent-id')
    const queued = (window.LiveDemo && window.LiveDemo.q) || []
    const listeners = {}
    const modals = {}
    const identity = {}
    let mainAgent = null
    let launcher = null
    let launcherHidden = false
    let prewarmed = false
    let pageRule = -1

    function emit(event, data) {
        (listeners[event] || []).forEach((fn) => {
            try {
                fn(data)
            } catch (err) {
                console.error('[LiveDemo]', err)
            }
        })
    }

    function prewarm() {
        if (prewarmed) return
        prewarmed = true
        const link = document.createElement('link')
        link.rel = 'preconnect'
        link.href = new URL(API).origin
        document.head.appendChild(link)
    }

    function pageContext() {
        const utm = {}
        new URLSearchParams(window.location.search).forEach((value, key) => {
            if (key.startsWith('utm_')) utm[key] = value
        })
        return {
            pageUrl: window.location.href,
            referrer: document.referrer,
            ...utm
        }
    }

    // Host page's own GA4 / Segment, so demo events join the visitor's existing session. data-analytics="off" opts out.
    function forwardToAnalytics(name, properties) {
        emit('event', { name, properties })
        if (script && script.getAttribute('data-analytics') === 'off') return
        if (typeof window.gtag === 'function') window.gtag('event', name, properties)
        else if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: name, ...properties })
        if (window.analytics && typeof window.analytics.track === 'function') window.analytics.track(name, properties)
    }

    function onPlayerMessage(agentId, type, data) {
        const modal = modals[agentId]
        if (type === 'livedemo:event' && typeof data.name === 'string' && /^livedemo_[a-z_]{1,40}$/.test(data.name)) {

            forwardToAnalytics(data.name, { ...(data.properties || {}), agent_id: agentId })
        }
        if (ANALYTICS_EVENTS[type]) forwardToAnalytics(ANALYTICS_EVENTS[type], analyticsProps(agentId, data))
        if (type === 'ld:ready') emit('session', { agentId, sessionId: data.sessionId })
        if (type === 'ld:close') close(agentId)
        if (type === 'ldAgentHangUp') {

            close(agentId)
            modal.reset()
        }
        if (type === 'ld:lead') emit('lead', {
            agentId,
            name: data.name,
            email: data.email,
            leadId: data.leadId
        })
        if (type === 'ld:demo') emit('demo', {
            agentId,
            demoId: data.demoId,
            stepNumber: data.stepNumber
        })
        if (type === 'ld:calendar') emit('calendar', { agentId })
        if (type === 'ld:booked') emit('booked', { agentId })
        // Inline calendars (Calendly / Cal.com) stay in the player and never reach this
        if (type === 'ld:cta') {

            emit('cta', { type: data.cta, url: data.url })
            // The click inside the iframe gives this frame user activation, so the popup is allowed
            if (/^https?:\/\//i.test(String(data.url || ''))) {

                if (!window.open(data.url, '_blank', 'noopener')) window.location.href = data.url
            }
        }
    }

    function open(options = {}) {
        const agentId = options.agentId || mainAgentId
        if (!agentId) return console.warn('[LiveDemo] missing data-agent-id')
        if (!modals[agentId]) {

            const name = agentId === mainAgentId && mainAgent ? mainAgent.name : ''
            modals[agentId] = createModal({
                api: API,
                agentName: name,
                onMessage: (type, data) => onPlayerMessage(agentId, type, data)
            })
        }
        const email = options.email || identity.email
        const fragment = {
            email,
            name: identity.name,
            company: identity.company,
            rule: agentId === mainAgentId && pageRule >= 0 ? String(pageRule) : '',
            q: options.question,
            trigger: options.trigger || 'api',
            capturedVia: options.capturedVia || (email ? 'embed_identify' : ''),
            ...pageContext()
        }
        modals[agentId].open({
            src: playerSrc(API, agentId, {
                host: window.location.origin,
                demoId: options.demoId,
                fragment
            }),
            demoId: options.demoId,
            question: options.question,
            originRect: options.originRect,
            trigger: options.returnFocus
        })
        emit('open', { agentId, trigger: fragment.trigger })
    }

    function close(agentId) {
        Object.keys(modals).forEach((id) => {
            if (agentId && id !== agentId) return
            modals[id].close()
            emit('close', { agentId: id })
        })
    }

    const commands = {
        open,
        close: () => close(),
        identify: ({ email, name, company } = {}) => {
            if (email) identity.email = String(email)
            if (name) identity.name = String(name)
            if (company) identity.company = String(company).slice(0, 80)
            Object.values(modals).forEach(modal => modal.post('ld:identify', identity))
        },
        on: (event, fn) => {
            if (typeof fn === 'function') (listeners[event] = listeners[event] || []).push(fn)
        },
        hideLauncher: () => {
            launcherHidden = true
            if (launcher) launcher.hide()
        },
        showLauncher: () => {
            launcherHidden = false
            if (launcher) launcher.show()
        }
    }

    const LiveDemo = function (command, ...args) {
        if (!commands[command]) return console.warn(`[LiveDemo] unknown command "${command}"`)
        return commands[command](...args)
    }
    LiveDemo.loaded = true
    window.LiveDemo = LiveDemo

    // Delegated, capture phase: SPA buttons rendered later work without re-init
    document.addEventListener('click', (event) => {
        const trigger = event.target && event.target.closest && event.target.closest('[data-livedemo-open]')
        if (!trigger) return
        event.preventDefault()
        open({
            question: trigger.getAttribute('data-livedemo-question') || undefined,
            demoId: trigger.getAttribute('data-livedemo-demo') || undefined,
            agentId: trigger.getAttribute('data-livedemo-agent') || undefined,
            trigger: 'button',
            returnFocus: trigger
        })
    }, true)
    document.addEventListener('pointerdown', (event) => {
        if (event.target && event.target.closest && event.target.closest('[data-livedemo-open]')) prewarm()
    }, true)

    queued.forEach(args => LiveDemo(...args))

    if (!mainAgentId) return
    fetch(`${API}/agents/${encodeURIComponent(mainAgentId)}/preview`)
        .then(res => (res.ok ? res.json() : Promise.reject(new Error(`agent ${res.status}`))))
        .then(({ agent }) => {
            mainAgent = agent
            const embed = { ...(agent.embed || {}) }
            if (!embed.enabled) return console.warn('[LiveDemo] website embed is turned off for this agent')

            // Per-page overrides on the script tag win over saved settings and page rules
            const attr = name => script.getAttribute(`data-${name}`)
            if (attr('launcher')) embed.launcher = attr('launcher')
            if (attr('position')) embed.position = attr('position')
            if (attr('preview') === 'off') embed.preview = { ...embed.preview, source: 'none' }
            if (attr('expand')) embed.pill = { ...embed.pill, expand: attr('expand') }

            const autoKey = `ld:auto-opened:${mainAgentId}`
            let autoTimer = null
            let applied = false

            // Re-run on every path change; the launcher is only rebuilt when the matching rule changes
            function applyPage() {
                const index = matchPageRule(embed.rules, window.location.pathname, window.location.hash)
                if (applied && index === pageRule) return
                applied = true
                pageRule = index
                const rule = index >= 0 ? embed.rules[index] : null
                const pageEmbed = { ...embed }
                const pageAgent = rule && rule.starterQuestions && rule.starterQuestions.length
                    ? { ...agent, starterQuestions: rule.starterQuestions }
                    : agent
                if (rule && rule.teaserText) pageEmbed.teaserText = rule.teaserText
                if (attr('teaser')) pageEmbed.teaserText = attr('teaser')

                clearTimeout(autoTimer)
                if (rule && rule.hidden) {

                    if (launcher) launcher.destroy()
                    launcher = null
                    return
                }
                let autoOpened = false
                try {
                    autoOpened = !!sessionStorage.getItem(autoKey)
                } catch (e) {}
                if (rule && rule.autoOpenAfterMs > 0 && !autoOpened) {

                    autoTimer = setTimeout(() => {
                        if (Object.keys(modals).length) return
                        try {
                            sessionStorage.setItem(autoKey, '1')
                        } catch (e) {}
                        open({ trigger: 'auto' })
                    }, rule.autoOpenAfterMs)
                }

                if (!['bubble', 'pill', 'smartbar'].includes(pageEmbed.launcher)) return
                if (launcher) launcher.destroy()
                launcher = createLauncher({
                    agent: pageAgent,
                    embed: pageEmbed,
                    landingUrl: LANDING_URL,
                    onOpen: open,
                    onPrewarm: prewarm
                })
                if (launcherHidden) launcher.hide()
            }

            const start = () => {
                applyPage()
                onPathChange(applyPage)
            }
            if (document.body) start()
            else document.addEventListener('DOMContentLoaded', start)
            emit('ready', { agentId: mainAgentId })
        })
        .catch(err => console.warn('[LiveDemo] could not load agent', err.message))
}

boot()
