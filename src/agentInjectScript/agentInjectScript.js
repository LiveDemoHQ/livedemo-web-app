import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import axios from 'axios'
import { Toaster } from 'react-hot-toast'
import AgentSessionLayout from './AgentSessionLayout.js'
import AgentConnectModal from '../pages/AIDemoAgentPage/components/AgentConnectModal/AgentConnectModal'
import AgentHowItWorksModal from '../pages/AIDemoAgentPage/components/AgentHowItWorksModal/AgentHowItWorksModal'
import ENV from '../config.json'
import '@fontsource/onest/latin-400'
import '@fontsource/onest/latin-500'
import '@fontsource/onest/latin-600'
import '@fontsource/onest/latin-700'

// Standalone bootstrap for the agent player HTML shell (getAgentPlayer.js).
// Same two-consumer pattern as injectScript.js/WalkthroughComponent: the SPA
// imports AgentSessionLayout directly; this bundle mounts it from window.config.
try {
    document.domain = ENV.URL_COMMON_DOMAIN
} catch (e) {
    // cross-origin dev setups only
}

// livedemo-embed.js puts visitor context in the URL fragment so it never reaches
// server/CDN logs. Read once, then drop it from the URL.
function readEmbedFragment() {
    const params = new URLSearchParams(window.location.hash.slice(1))
    if (window.location.hash) {

        history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    const utm = {}
    params.forEach((value, key) => {
        if (key.startsWith('utm_')) utm[key] = value
    })
    return {
        email: params.get('email') || '',
        name: params.get('name') || '',
        question: params.get('q') || '',
        trigger: params.get('trigger') || '',
        capturedVia: params.get('capturedVia') || '',
        pageUrl: params.get('pageUrl') || '',
        referrer: params.get('referrer') || '',
        company: params.get('company') || '',
        rule: params.get('rule') || '',
        utm
    }
}

// ?acct=acme.com on a shared link personalizes the demos ({{company}}, logo)
const ACCT = new URLSearchParams(window.location.search).get('acct') || ''

// host is validated server-side against embed.allowedDomains; null = can't talk to the page
function postToHost(embed, type, data = {}) {
    if (!embed || !embed.host || window.parent === window) return
    window.parent.postMessage({ type, ...data }, embed.host)
}

// Handler ships no session (keeps the HTML cacheable + no session per crawler
// hit). Mint one here via the existing public route, same as the SPA page does.
function AgentPlayerApp({ agent, mode, sessionId: initialSessionId, authToken, speakWelcome, embed }) {
    const [sessionId, setSessionId] = useState(initialSessionId || null)
    const [recordingDisabled, setRecordingDisabled] = useState(false)
    const [ended, setEnded] = useState(false)
    const [recapUrl, setRecapUrl] = useState('')
    const [personalizationVars, setPersonalizationVars] = useState('')
    const [visitor, setVisitor] = useState(null)
    const companyRef = useRef(embed && embed.company ? embed.company : '')
    const visitorRef = useRef(embed && embed.email ? { name: embed.name, email: embed.email } : null)
    const capture = agent.visitorCapture || {}
    const knownVisitor = !!(visitorRef.current && (!capture.requireName || visitorRef.current.name))
    const needsConnect = !initialSessionId && !!capture.enabled && !knownVisitor
    const [showConnect, setShowConnect] = useState(needsConnect)
    // The "Get started" / "Start instant session" click is the user gesture
    // inside this frame that browsers require before the avatar/TTS may play audio.
    const [showIntro, setShowIntro] = useState(!needsConnect)
    const [pendingQuestion, setPendingQuestion] = useState(embed && embed.question ? { text: embed.question } : null)
    const canTalkToHost = !!(embed && embed.host)

    function startSession(visitor) {
        const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {}
        const who = visitor || visitorRef.current
        const payload = who ? { visitor: who } : {}
        if (ACCT || companyRef.current) payload.personalization = { acct: ACCT, company: companyRef.current }
        if (embed) {

            payload.source = {
                channel: 'embed',
                trigger: embed.trigger,
                pageUrl: embed.pageUrl,
                referrer: embed.referrer,
                utm: embed.utm
            }
            if (!visitor || (visitorRef.current && visitor.email === visitorRef.current.email)) payload.capturedVia = embed.capturedVia
        }
        axios.post(`${ENV.STORIES_API}/agents/${agent._id}/session`, payload, { headers })
            .then((res) => {
                setRecapUrl(res.data.recapUrl || '')
                setPersonalizationVars(res.data.personalizationVars || '')
                setVisitor(who || null)
                setRecordingDisabled(!!res.data.recordingDisabled)
                setSessionId(res.data._id)
                postToHost(embed, 'ld:ready', { sessionId: res.data._id })
                if (res.data.leadId) {

                    postToHost(embed, 'ld:lead', { name: who.name, email: who.email, leadId: res.data.leadId })
                }
            })
            .catch(err => console.log('session failed', err))
    }

    useEffect(() => {
        if (sessionId || needsConnect) return
        startSession()
    }, [])

    useEffect(() => {
        if (!canTalkToHost) return
        function onMessage(event) {
            if (event.origin !== embed.host || event.source !== window.parent) return
            const data = event.data || {}
            if (data.type === 'ld:ask' && data.question) setPendingQuestion({ text: String(data.question).slice(0, 500) })
            if (data.type === 'ld:identify') {

                visitorRef.current = { name: String(data.name || ''), email: String(data.email || '') }
                if (data.company) companyRef.current = String(data.company).slice(0, 80)
            }
        }
        window.addEventListener('message', onMessage)
        return () => window.removeEventListener('message', onMessage)
    }, [])

    // The demo iframe's analytics events stop here (livedemo-embed.js only trusts this frame), so relay them
    useEffect(() => {
        if (!canTalkToHost) return
        const apiOrigin = new URL(ENV.STORIES_API).origin
        function onStoryEvent(event) {
            const data = event.data || {}
            if (event.origin !== apiOrigin || event.source === window.parent || data.type !== 'livedemo:event') return
            postToHost(embed, 'livedemo:event', { name: data.name, properties: data.properties })
        }
        window.addEventListener('message', onStoryEvent)
        return () => window.removeEventListener('message', onStoryEvent)
    }, [])

    function handleConnectSubmit(visitor) {
        setShowConnect(false)
        startSession(visitor)
    }

    // When framed by the SPA (AIDemoAgentPreviewPage) let the parent render its
    // ended card; standalone we show our own.
    function handleHangUp() {
        if (window.parent !== window) {
            window.parent.postMessage({ type: 'ldAgentHangUp' }, '*')
        }
        setEnded(true)
    }

    if (ended) {
        return (
            <div style={{
                width: '100%', height: '100%', display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                background: '#111318', color: '#ffffff',
                fontFamily: 'Onest, sans-serif', fontSize: 16,
            }}>
                <div style={{ textAlign: 'center', lineHeight: 1.6 }}>
                    Session ended. Thanks for stopping by!
                    {recapUrl ? (
                        <div style={{ marginTop: 12 }}>
                            <a href={recapUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#8ab4ff' }}>
                                Get a shareable recap of this conversation
                            </a>
                        </div>
                    ) : null}
                </div>
            </div>
        )
    }

    return (
        <React.Fragment>
            {/* SPA mounts Toaster in App.js; standalone shell has to bring its own */}
            <Toaster position="top-center" />
            <AgentSessionLayout
                agent={withPageRule(agent, embed)}
                visitor={visitor}
                personalizationVars={personalizationVars}
                mode={mode || 'published'}
                sessionId={sessionId}
                recordingDisabled={recordingDisabled}
                authToken={authToken || null}
                onHangUp={handleHangUp}
                speakWelcome={speakWelcome !== false && !showIntro && !showConnect}
                pendingQuestion={pendingQuestion}
                onClose={canTalkToHost ? () => postToHost(embed, 'ld:close') : undefined}
                onEmbedEvent={canTalkToHost ? (type, data) => postToHost(embed, type, data) : undefined}
            />
            {(showIntro || showConnect) && (
                <div style={{
                    position: 'fixed', inset: 0, zIndex: 20,
                    background: 'rgba(0, 0, 0, 0.55)', backdropFilter: 'blur(8px)',
                    display: 'flex', overflowY: 'auto', padding: 12,
                }}>
                    {showConnect
                        ? (
                            <AgentConnectModal
                                visitorCapture={agent.visitorCapture}
                                onSubmit={handleConnectSubmit}
                                theme={agent.theme}
                                agentName={agent.name}
                                showBranding={!embed || embed.showBranding !== false}
                                known={visitorRef.current || {}}
                            />
                        )
                        : <AgentHowItWorksModal onGetStarted={() => setShowIntro(false)} />}
                </div>
            )}
        </React.Fragment>
    )
}

// The SDK sends the index of the page rule that matched the host URL
function withPageRule(agent, embed) {
    const rule = embed && embed.rule !== '' ? (agent.embedRules || [])[Number(embed.rule)] : null
    if (!rule || !rule.starterQuestions || !rule.starterQuestions.length) return agent
    return { ...agent, starterQuestions: rule.starterQuestions }
}

function setupReact() {
    const cfg = window.config
    if (!cfg || !cfg.agent) return

    const container = document.getElementById('reactAgentApp')
    if (!container) return

    createRoot(container).render(
        <AgentPlayerApp
            agent={cfg.agent}
            mode={cfg.mode}
            sessionId={cfg.sessionId}
            authToken={cfg.authToken}
            speakWelcome={cfg.speakWelcome}
            embed={cfg.embed ? { ...cfg.embed, ...readEmbedFragment() } : null}
        />
    )
}

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', setupReact)
} else {
    setupReact()
}
