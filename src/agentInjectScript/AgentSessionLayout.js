import React, { useCallback, useEffect, useRef, useState } from 'react'
import styled, { css, keyframes } from 'styled-components'
import axios from 'axios'
import ENV from '../config.json'
import mainColors from '../constants/mainColors'
import AgentChatPanel from './components/AgentChatPanel/AgentChatPanel'
import AgentVoiceBar from './components/AgentVoiceBar/AgentVoiceBar'
import { createAiDemoController } from './aiDemoController'
import { createAnamAvatar } from './anamAvatar'
import { createLemonSliceAvatar } from './lemonsliceAvatar'
import { startAgentRecording } from './agentRecording'
import { AGENT_THEMES, isGlassTheme } from './agentThemes'
import { ShareAltOutlined, FullscreenOutlined, FullscreenExitOutlined, CalendarOutlined, LogoutOutlined, CloseOutlined } from '@ant-design/icons'
import { toast } from 'react-hot-toast'

// The opening story copy collapses once the player is under ~240px tall.
// Side by side that pane is the frame minus the 50px chrome, so 300px of frame still fits.
// Stacked, the pane is only ~46% of the frame, so it needs ~640px before 240px remains.
function hideStory(narrow, height) {
  if (!(height > 0)) return false
  if (height < 300) return true
  return narrow && height < 640
}

// One layout, two parents (editor right pane + public page). Wide: chat (+ voice
// bar) | player. Narrow (stage < 660px): player on top, chat below — a phone
// embed has no room for the side column. The player is an iframe of the existing
// Story preview URL — the agent app never mounts WalkthroughComponent.
// Embed-only props (livedemo-embed.js modal): pendingQuestion, onClose, onEmbedEvent.
// visitor ({ name, email }) prefills the inline calendar; personalizationVars feeds {{company}} etc.
function AgentSessionLayout({
  agent,
  mode,
  sessionId,
  recordingDisabled = false,
  authToken,
  onHangUp,
  speakWelcome = true,
  pendingQuestion,
  onClose,
  onEmbedEvent,
  visitor,
  personalizationVars = ''
}) {
  const isEditor = mode === 'editor'
  const iframeRef = useRef(null)
  const stageRef = useRef(null)
  const frameRef = useRef(null)
  const demoSlotRef = useRef(null)
  // Stage width, not the viewport: the editor pane can be narrow on a wide window.
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 660)
  const [hideDemo, setHideDemo] = useState(() => typeof window !== 'undefined' && hideStory(window.innerWidth < 660, window.innerHeight))
  const narrowRef = useRef(narrow)
  narrowRef.current = narrow
  const [demoExpanded, setDemoExpanded] = useState(false)
  const controllerRef = useRef(null)
  const chatRef = useRef(null)
  const openedDefaultRef = useRef('')
  const ackedDefaultSessionRef = useRef('')
  const [currentDemo, setCurrentDemo] = useState(null)
  const [soundOn, setSoundOn] = useState(true)
  const [captionsOn, setCaptionsOn] = useState(false)
  const [captionText, setCaptionText] = useState('')
  // No Anam session (e.g. 429 per-IP cap): an empty <video> looks frozen, so drop it
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [avatarPlaying, setAvatarPlaying] = useState(false)
  const [calendarUrl, setCalendarUrl] = useState('')
  const calendarRef = useRef(null)
  const bookedRef = useRef(false)

  const avatarRef = useRef(null)
  const pendingSpeechRef = useRef([])
  const avatarVideoIdRef = useRef(`ld-anam-${Math.random().toString(36).slice(2)}`)

  useEffect(() => {
    const el = stageRef.current
    if (!el) return

    function update() {
      const width = el.clientWidth
      const next = width > 0 && width < 660
      setNarrow((prev) => (prev === next ? prev : next))
      setHideDemo(hideStory(next, el.clientHeight))
      if (!next) setDemoExpanded((open) => (open ? false : open))
    }

    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // The stage div uses backdrop-filter, which swallows taps on an iframe inside
  // it. Keep the story iframe outside that div and pin it over the frame hole.
  useEffect(() => {
    const frame = frameRef.current
    const slot = demoSlotRef.current
    if (!frame || !slot) return

    function place() {
      if (document.fullscreenElement === slot) {
        slot.style.top = '0px'
        slot.style.left = '0px'
        slot.style.width = '100%'
        slot.style.height = '100%'
        slot.style.borderRadius = '0px'
        return
      }
      const rect = frame.getBoundingClientRect()
      slot.style.top = rect.top + 'px'
      slot.style.left = rect.left + 'px'
      slot.style.width = rect.width + 'px'
      slot.style.height = rect.height + 'px'
      slot.style.borderRadius = getComputedStyle(frame).borderRadius
    }

    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    document.addEventListener('fullscreenchange', place)
    let observer
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(place)
      observer.observe(frame)
      if (stageRef.current) observer.observe(stageRef.current)
    }
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      document.removeEventListener('fullscreenchange', place)
    if (observer) observer.disconnect()
  }
}, [narrow, demoExpanded, calendarUrl, hideDemo])

  if (!controllerRef.current) {
    controllerRef.current = createAiDemoController(iframeRef)
  }

  const lemonSlice = agent.avatarProvider === 'lemonslice'
  const avatarOn = !!(agent.avatarsEnabled && (lemonSlice ? agent.lemonsliceAvatarId : agent.anamAvatarId))
  // Editor pane: still image only — no billed avatar session, and it is silent anyway.
  // speakWelcome is false while onboarding overlays are up; don't stream behind them.
  const avatarLive = avatarOn && agent.voiceEnabled && !isEditor && speakWelcome
  const anamVoice = avatarLive && !lemonSlice && agent.avatarVoice === 'anam'

  useEffect(() => {
    if (!avatarLive) return
    setAvatarFailed(false)
    setAvatarPlaying(false)
    const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {}
    const onFailed = () => setAvatarFailed(true)
    const avatar = lemonSlice
      ? createLemonSliceAvatar({
        videoId: avatarVideoIdRef.current,
        onFailed,
        getSession: () => axios.post(`${ENV.STORIES_API}/agents/${agent._id}/lemonslice-session`, {}, { headers })
          .then(res => res.data),
      })
      : createAnamAvatar({
        videoId: avatarVideoIdRef.current,
        mode: anamVoice ? 'talk' : 'passthrough',
        onFailed,
        getSessionToken: () => axios.post(`${ENV.STORIES_API}/agents/${agent._id}/anam-session`, {}, { headers })
          .then(res => res.data.sessionToken),
      })
    avatarRef.current = avatar
    pendingSpeechRef.current.splice(0).forEach(text => avatar.say(text))
    avatar.start()
    return () => {
      avatar.stop()
      avatarRef.current = null
    }
  }, [avatarLive, anamVoice, lemonSlice, agent._id, authToken])

  // Session replay (Session type 'agent'). Editor pane sessions are not analytics.
  // recordingDisabled: the backend excluded this visitor's IP for the workspace.
  useEffect(() => {
    if (isEditor || !sessionId || recordingDisabled || navigator.doNotTrack === '1') return
    return startAgentRecording(
      `${ENV.STORIES_API}/agents/${agent._id}/sessions/${sessionId}/recording-events`,
      authToken ? { Authorization: `Bearer ${authToken}` } : {},
    )
  }, [isEditor, sessionId, recordingDisabled, agent._id, authToken])

  useEffect(() => {
    if (avatarRef.current) avatarRef.current.setMuted(!soundOn)
  }, [soundOn, avatarLive])

  const handleVoiceAudio = useCallback((payload) => {
    if (avatarRef.current) avatarRef.current.pushPcm(payload)
  }, [])

  // The panel's welcome effect runs before this component's effect creates the
  // avatar (child effects fire first), so hold early text until it exists.
  const handleSpeakText = useCallback((text) => {
    if (avatarRef.current) avatarRef.current.say(text)
    else pendingSpeechRef.current.push(text)
  }, [])

  const chatUrl = mode === 'editor'
    ? `${ENV.STORIES_API}/workspaces/${agent.workspaceId}/agents/${agent._id}/chat`
    : `${ENV.STORIES_API}/agents/${agent._id}/chat`

  const ttsUrl = mode === 'editor'
    ? `${ENV.STORIES_API}/workspaces/${agent.workspaceId}/agents/${agent._id}/tts`
    : `${ENV.STORIES_API}/agents/${agent._id}/tts`

  const transcribeUrl = mode === 'editor'
    ? `${ENV.STORIES_API}/workspaces/${agent.workspaceId}/agents/${agent._id}/transcribe`
    : `${ENV.STORIES_API}/agents/${agent._id}/transcribe`

  const getScribeSession = useCallback(async () => {
    const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {}
    const res = await axios.post(transcribeUrl, {}, { headers })
    if (!res.data?.url) throw new Error('Voice session failed')
    return res.data
  }, [authToken, transcribeUrl])

  const handleTranscript = useCallback((text, err) => {
    if (err) {
      const message = String(err.message || '')
      if (err.name === 'NotAllowedError') toast.error('Microphone permission denied')
      else if (message === 'Hold the button a bit longer') toast.error('Hold Push to Talk a bit longer')
      else if (message.includes('timed out') || message.includes('catch')) toast.error('Did not catch that — try again')
      else toast.error('Voice input failed')
      return
    }
    const spoken = String(text || '').trim()
    if (!spoken) {
      toast.error('Did not catch that — try again')
      return
    }
    if (!sessionId) {
      toast.error('Session not ready')
      return
    }
    const sent = chatRef.current?.sendMessage(spoken, 'voice')
    if (!sent) toast.error('Wait for the current reply, then try again')
  }, [sessionId])

  function ack(type, data) {
    if (!sessionId) return
    axios.post(`${ENV.STORIES_API}/agents/${agent._id}/ack`, { sessionId, type, data }, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    }).catch(err => console.log('ack failed', err))
  }

  function handleContentCard(card) {
    const isSameDemo = currentDemo && String(currentDemo.entityId) === String(card.entityId)

    setCalendarUrl('')
    // New personalization (visitor just said their company) needs a reload, not a postMessage
    if (isSameDemo && (card.vars || '') === (currentDemo.vars || '')) {
      controllerRef.current.navigateToStep(card.workspaceId, card.entityId, card.stepNumber)
      ack('step_viewed', { demoId: card.entityId, stepNumber: card.stepNumber })
    } else {
      controllerRef.current.openDemo(card.workspaceId, card.entityId, card.stepNumber, card.vars)
      ack('demo_opened', { demoId: card.entityId, stepNumber: card.stepNumber })
    }

    setCurrentDemo(card)
    onEmbedEvent && onEmbedEvent('ld:demo', { demoId: card.entityId, stepNumber: card.stepNumber })
  }

  // Embed: a question from the host page (data-livedemo-question / LiveDemo('open', { question })).
  // Waits for the session and for onboarding overlays (speakWelcome) before sending.
  useEffect(() => {
    if (!pendingQuestion || !sessionId || !speakWelcome) return
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      if (chatRef.current?.sendMessage(pendingQuestion.text) || tries > 30) clearInterval(timer)
    }, 300)
    return () => clearInterval(timer)
  }, [pendingQuestion, sessionId, speakWelcome])

  // LemonSlice video is portrait: same 3/2 box as Anam, face centered, blurred avatar fills the sides
  function portraitFrame(media) {
    if (!media || !lemonSlice) return media
    return (
      <S.PortraitFrame style={agent.avatarUrl ? { '--ld-avatar-bg': `url(${agent.avatarUrl})` } : undefined}>
        {media}
        {avatarLive && !avatarPlaying && (
          <S.AvatarLoading role="status" aria-label="Loading avatar"><span /></S.AvatarLoading>
        )}
      </S.PortraitFrame>
    )
  }

  function handleShare() {
    const url = `${ENV.SERVER_URL}/agents/${agent._id}`
    navigator.clipboard.writeText(url)
      .then(() => toast.success('Agent link copied'))
      .catch(() => toast.error('Could not copy link'))
  }

  function handleFullscreen() {
    if (demoSlotRef.current && demoSlotRef.current.requestFullscreen) {
      demoSlotRef.current.requestFullscreen()
    }
  }

  function handleExpandDemo() {
    setDemoExpanded((open) => !open)
  }

  function handleHangUp() {
    ack('session_ended', {})
    onHangUp && onHangUp()
  }

  useEffect(() => {
    if (hideDemo) return
    if (!agent?.defaultDemoId) {
      openedDefaultRef.current = ''
      return
    }

    const demoId = String(agent.defaultDemoId?._id || agent.defaultDemoId)
    if (openedDefaultRef.current === demoId) return
    openedDefaultRef.current = demoId

    const workspaceId = String(agent.workspaceId?._id || agent.workspaceId || '')
    if (!workspaceId || !demoId) return
    let frame = 0
    function openDefault() {
      if (!iframeRef.current) {
        frame = requestAnimationFrame(openDefault)
        return
      }
      controllerRef.current.openDemo(workspaceId, demoId, 1, personalizationVars)
      setCurrentDemo({ entityId: demoId, workspaceId, stepNumber: 1, vars: personalizationVars })
    }
    openDefault()
    return () => cancelAnimationFrame(frame)
  }, [agent?.defaultDemoId, agent?.workspaceId, personalizationVars, hideDemo])

  // Visitor clicking through the player moves the step without a content_card
  useEffect(() => {
    function onMessage(event) {
      if (event.source !== iframeRef.current?.contentWindow) return
      if (event.data?.type !== 'step_index_changed') return
      const stepNumber = Number(event.data.state?.stepNumber)
      if (!Number.isInteger(stepNumber) || stepNumber < 1) return
      setCurrentDemo(prev => (prev ? { ...prev, stepNumber } : prev))
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    if (!sessionId || !agent?.defaultDemoId) return
    if (openedDefaultRef.current !== String(agent.defaultDemoId)) return

    const key = `${agent.defaultDemoId}:${sessionId}`
    if (ackedDefaultSessionRef.current === key) return
    ackedDefaultSessionRef.current = key
    ack('demo_opened', { demoId: agent.defaultDemoId, stepNumber: 1 })
  }, [sessionId, agent?.defaultDemoId])

  const glass = isGlassTheme(agent.theme)
  const bookMeetingUrl = agent.cta && agent.cta.bookMeetingUrl
  const inlineBooking = !!(agent.cta && agent.cta.inlineCalendar !== false && isInlineCalendarUrl(bookMeetingUrl))

  function openCalendar(url) {
    setCalendarUrl(calendarSrc(url, visitor))
    // The calendar fills the demo pane. On a phone that pane is the top half, so start expanded.
    if (narrowRef.current) setDemoExpanded(true)
    ack('calendar_opened', {})
    onEmbedEvent && onEmbedEvent('ld:calendar', {})
  }

  function openExternal(type, url) {
    // Embedded: the SDK opens it from the host page (top window)
    if (onEmbedEvent) onEmbedEvent('ld:cta', { cta: type, url })
    else window.open(url, '_blank', 'noopener')
  }

  function handleBookMeeting() {
    ack('cta_clicked', { cta: 'bookMeeting' })
    if (inlineBooking) openCalendar(bookMeetingUrl)
    else openExternal('bookMeeting', bookMeetingUrl)
  }

  // Server-resolved CTA (qualification gate already applied): { type, url, inline }
  const handleAgentAction = useCallback((action) => {
    if (!action || !/^https?:\/\//.test(action.url || '')) return
    ack('cta_clicked', { cta: action.type === 'book_meeting' ? 'bookMeeting' : 'startTrial', via: 'agent' })
    if (action.inline && agent.cta && agent.cta.inlineCalendar !== false) openCalendar(action.url)
    else openExternal(action.type === 'book_meeting' ? 'bookMeeting' : 'startTrial', action.url)
  }, [sessionId, visitor, agent.cta, onEmbedEvent])

  // Calendly: { event: 'calendly.event_scheduled' }. Cal.com embed: { originator: 'CAL', type: 'bookingSuccessful' | 'bookingSuccessfulV2' }
  useEffect(() => {
    if (!calendarUrl) return
    function onMessage(event) {
      if (!calendarRef.current || event.source !== calendarRef.current.contentWindow) return
      if (!/^https:\/\/([a-z0-9-]+\.)*(calendly\.com|cal\.com)$/.test(event.origin)) return
      const data = event.data || {}
      // Cal.com keeps the page hidden in embed mode until the parent acknowledges it (their embed.js does this)
      if (data.originator === 'CAL' && data.type === '__iframeReady') {
        event.source.postMessage({ originator: 'CAL', method: 'parentKnowsIframeReady', arg: {} }, event.origin)
        return
      }
      const booked = data.event === 'calendly.event_scheduled'
        || (data.originator === 'CAL' && /^bookingSuccessful/.test(String(data.type || data.fullType || '')))
      if (!booked || bookedRef.current) return
      bookedRef.current = true
      ack('meeting_booked', { provider: event.origin.includes('calendly') ? 'calendly' : 'cal.com' })
      onEmbedEvent && onEmbedEvent('ld:booked', {})
      if (chatRef.current) chatRef.current.appendAssistant('You are booked! Check your inbox for the invite. Anything else you want to see before the call?')
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [calendarUrl, sessionId])

  const voiceBar = (
    <AgentVoiceBar
      glass={glass}
      voiceEnabled={agent.voiceEnabled}
      soundOn={soundOn}
      onToggleSound={() => setSoundOn(v => !v)}
      ccOn={captionsOn}
      onToggleCaptions={() => setCaptionsOn(v => !v)}
      onHangUp={handleHangUp}
      getSession={getScribeSession}
      onTranscript={handleTranscript}
      onPartial={setCaptionText}
      onTalkStart={() => chatRef.current && chatRef.current.stopSpeaking()}
      disabled={!sessionId}
    />
  )

  const stageClass = narrow
    ? (demoExpanded ? 'ld-narrow ld-demo-expanded' : 'ld-narrow')
    : undefined

  return (
    <React.Fragment>
    <S.Stage ref={stageRef} className={stageClass} style={AGENT_THEMES[agent.theme] || AGENT_THEMES.light}>
      <AgentChatPanel
        ref={chatRef}
        agent={agent}
        chatUrl={chatUrl}
        ttsUrl={ttsUrl}
        authToken={authToken}
        sessionId={sessionId}
        currentDemo={currentDemo}
        onContentCard={handleContentCard}
        onAgentAction={handleAgentAction}
        collapsible
        muted={!soundOn || isEditor}
        speakWelcome={speakWelcome && !isEditor}
        onCaptionChange={setCaptionText}
        onVoiceAudio={avatarLive && !anamVoice ? handleVoiceAudio : undefined}
        onSpeakText={anamVoice ? handleSpeakText : undefined}
        onInterrupt={() => {
          pendingSpeechRef.current.length = 0
          if (avatarRef.current) avatarRef.current.interrupt()
        }}
        avatar={portraitFrame(avatarFailed ? null : avatarLive ? (
          // Chat collapse/expand remounts this element; reattach keeps the live stream
          <S.AvatarVideo
            $portrait={lemonSlice}
            id={avatarVideoIdRef.current}
            ref={(el) => { if (el && avatarRef.current) avatarRef.current.reattach(el) }}
            autoPlay
            playsInline
            onPlaying={() => setAvatarPlaying(true)}
            style={agent.avatarUrl ? { backgroundImage: `url(${agent.avatarUrl})` } : undefined}
          />
        ) : avatarOn && agent.avatarUrl ? (
          <S.AvatarImage $portrait={lemonSlice} src={agent.avatarUrl} alt="" />
        ) : null)}
        glass={glass}
        headerActions={glass ? (
          <React.Fragment>
            {bookMeetingUrl ? (
              <S.GlassPill type="button" onClick={handleBookMeeting}>
                <CalendarOutlined /> Book time
              </S.GlassPill>
            ) : null}
            <S.GlassIcon type="button" onClick={handleShare} title="Share" aria-label="Share">
              <ShareAltOutlined />
            </S.GlassIcon>
          </React.Fragment>
        ) : null}
        composerTools={glass ? voiceBar : null}
        composerEnd={glass ? (
          <S.GlassHangUp type="button" onClick={handleHangUp} title="End session" aria-label="End session">
            <LogoutOutlined />
          </S.GlassHangUp>
        ) : null}
      >
        {glass ? null : voiceBar}
      </AgentChatPanel>

      {hideDemo ? null : (
      <S.Player>
        {glass ? (
          <S.GlassChrome>
            <S.ExpandDemo type="button" onClick={handleExpandDemo} aria-pressed={demoExpanded}>
              {demoExpanded ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
              {demoExpanded ? 'Collapse demo' : 'Expand demo'}
            </S.ExpandDemo>
            <S.ChromeEnd>
              {bookMeetingUrl ? (
                <S.GlassIcon $narrow type="button" onClick={handleBookMeeting} title="Book a demo" aria-label="Book a demo">
                  <CalendarOutlined />
                </S.GlassIcon>
              ) : null}
              <S.GlassIcon $narrow type="button" onClick={handleShare} title="Share" aria-label="Share">
                <ShareAltOutlined />
              </S.GlassIcon>
              <S.GlassIcon $wide type="button" onClick={handleFullscreen} title="Fullscreen" aria-label="Fullscreen">
                <FullscreenOutlined />
              </S.GlassIcon>
              {onClose ? (
                <S.GlassIcon type="button" onClick={onClose} title="Close" aria-label="Close">
                  <CloseOutlined />
                </S.GlassIcon>
              ) : null}
            </S.ChromeEnd>
          </S.GlassChrome>
        ) : (
          <S.PlayerChrome>
            <S.ExpandDemo type="button" onClick={handleExpandDemo} aria-pressed={demoExpanded}>
              {demoExpanded ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
              {demoExpanded ? 'Collapse demo' : 'Expand demo'}
            </S.ExpandDemo>
            <S.ChromeEnd>
              <S.ChromeButton type="button" onClick={handleShare} aria-label="Share">
                <ShareAltOutlined /> <S.WideLabel>Share</S.WideLabel>
              </S.ChromeButton>
              {bookMeetingUrl ? (
                <S.PrimaryButton type="button" onClick={handleBookMeeting} aria-label="Book a demo">
                  <S.NarrowIcon><CalendarOutlined /></S.NarrowIcon>
                  <S.WideLabel>Book a demo</S.WideLabel>
                </S.PrimaryButton>
              ) : null}
              <S.ChromeButton $wide type="button" onClick={handleFullscreen} aria-label="Fullscreen">
                <FullscreenOutlined />
              </S.ChromeButton>
              {onClose ? (
                <S.ChromeButton type="button" onClick={onClose} aria-label="Close">
                  <CloseOutlined />
                </S.ChromeButton>
              ) : null}
            </S.ChromeEnd>
          </S.PlayerChrome>
        )}

        <S.Frame ref={frameRef}>
          {!currentDemo && (
            <S.EmptyState>Ask something to load a demo</S.EmptyState>
          )}
        </S.Frame>
      </S.Player>
      )}
    </S.Stage>
    {hideDemo ? null : (
    <S.DemoSlot ref={demoSlotRef}>
      <S.IFrame
        ref={iframeRef}
        title="Demo player"
        frameBorder="0"
        allow="fullscreen"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
        style={{ visibility: currentDemo ? 'visible' : 'hidden' }}
      />
      {calendarUrl ? (
        <S.CalendarOverlay>
          <S.CalendarClose type="button" onClick={() => setCalendarUrl('')} aria-label="Close calendar">
            <CloseOutlined />
          </S.CalendarClose>
          <S.IFrame ref={calendarRef} title="Book a meeting" src={calendarUrl} frameBorder="0" />
        </S.CalendarOverlay>
      ) : null}
      {captionsOn && captionText ? (
        <S.Caption aria-live="polite">{captionText}</S.Caption>
      ) : null}
    </S.DemoSlot>
    )}
    </React.Fragment>
  )
}

const CALENDAR_RE = /^https:\/\/((www\.)?calendly\.com|(app\.)?cal\.com)\//i

function isInlineCalendarUrl(url) {
  return CALENDAR_RE.test(String(url || ''))
}

// Prefilled so the visitor doesn't retype what they told the agent.
// ponytail: Cal.com only posts booking events in embed mode (?embed=); new Cal.com embed params may need updating.
function calendarSrc(url, visitor = {}) {
  const target = new URL(url)
  if (visitor && visitor.name) target.searchParams.set('name', visitor.name)
  if (visitor && visitor.email) target.searchParams.set('email', visitor.email)
  if (/calendly\.com$/i.test(target.hostname)) {
    target.searchParams.set('embed_domain', window.location.hostname)
    target.searchParams.set('embed_type', 'Inline')
    target.searchParams.set('hide_gdpr_banner', '1')
  } else {
    target.searchParams.set('embed', 'livedemo')
    target.searchParams.set('embedType', 'inline')
  }
  return target.toString()
}

const spin = keyframes`
  to { transform: rotate(360deg); }
`

const avatarBoxCss = css`
  display: block;
  width: 100%;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  border-radius: 12px;

  /* Inside PortraitFrame: 2x3 video at 125% of the box height, top-anchored (bottom 20% cut) */
  ${p => p.$portrait && css`
    position: relative;
    width: auto;
    height: 125%;
    aspect-ratio: 2 / 3;
    margin: 0 auto;
    border-radius: 0;
  `}
`

const S = {
  Stage: styled.div`
    display: flex;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    gap: var(--ld-stage-gap, 0);
    padding: var(--ld-stage-pad, 0);
    background: var(--ld-stage-bg, #ffffff);
    border: var(--ld-stage-border, none);
    box-shadow: var(--ld-stage-shadow, none);
    backdrop-filter: var(--ld-stage-backdrop, none);
    border-radius: var(--ld-stage-radius, 14px);
    overflow: hidden;
    font-family: ${mainColors.fontFamilyOnest};

    button, input, textarea {
      font-family: inherit;
    }

    &.ld-narrow {
      flex-direction: column;
      gap: 0;
      padding: 0;
      border: none;
      border-radius: 0;
      box-shadow: none;
    }
  `,
  Player: styled.div`
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    background: var(--ld-player-bg, #ffffff);
    border-radius: var(--ld-frame-radius, 0);
    overflow: hidden;
    min-height: 0;

    .ld-narrow & {
      order: -1;
      flex: 0 0 46%;
      max-height: 50%;
      border-radius: 0;
    }

    @media (max-height: 700px) {
      .ld-narrow & {
        flex-basis: 42%;
        max-height: 46%;
      }
    }

    .ld-narrow.ld-demo-expanded & {
      flex: 1 1 auto;
      max-height: none;
    }
  `,
  PlayerChrome: styled.div`
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    flex-shrink: 0;
    padding: 10px 12px;

    .ld-narrow & {
      min-height: 44px;
      padding: 4px 8px 4px 12px;
    }
  `,
  GlassChrome: styled.div`
    display: flex;
    align-items: center;
    justify-content: flex-start;
    flex-shrink: 0;
    height: 40px;

    .ld-narrow & {
      height: auto;
      min-height: 44px;
      padding: 0 2px 0 8px;
    }
  `,
  ExpandDemo: styled.button`
    display: none;
    align-items: center;
    gap: 8px;
    margin: 0;
    border: none;
    background: transparent;
    color: var(--ld-fg, #111827);
    font-size: 15px;
    font-weight: 500;
    line-height: 1;
    padding: 8px 4px;
    cursor: pointer;
    white-space: nowrap;

    .ld-narrow & {
      display: flex;
    }
  `,
  ChromeEnd: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
    flex-shrink: 0;

    .ld-narrow & {
      gap: 2px;
    }
  `,
  WideLabel: styled.span`
    .ld-narrow & {
      display: none;
    }
  `,
  NarrowIcon: styled.span`
    display: none;

    .ld-narrow & {
      display: inline-flex;
    }
  `,
  GlassIcon: styled.button`
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--ld-fg-muted);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    cursor: pointer;
    transition: background-color 150ms, color 150ms;

    &:hover {
      background: var(--ld-hover-bg);
      color: var(--ld-fg);
    }

    ${p => p.$narrow && css`
      display: none;

      .ld-narrow & {
        display: flex;
      }
    `}

    ${p => p.$wide && css`
      .ld-narrow & {
        display: none;
      }
    `}
  `,
  GlassPill: styled.button`
    flex-shrink: 0;
    height: 36px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 11px;
    border: 1px solid var(--ld-btn-border);
    border-radius: 999px;
    background: var(--ld-btn-bg);
    color: var(--ld-btn-fg);
    backdrop-filter: blur(4px);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 150ms;

    &:hover {
      background: var(--ld-btn-hover-bg);
    }
  `,
  GlassHangUp: styled.button`
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border: 1px solid transparent;
    border-radius: 50%;
    background: transparent;
    color: var(--ld-fg-muted);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    cursor: pointer;
    transition: background-color 200ms, color 200ms, border-color 200ms;

    &:hover, &:focus-visible {
      background: rgba(232, 94, 88, 0.16);
      border-color: rgba(232, 94, 88, 0.38);
      color: #F08C86;
    }
  `,
  DemoSlot: styled.div`
    position: fixed;
    z-index: 2;
    overflow: hidden;
    pointer-events: none;

    & > * {
      pointer-events: auto;
    }
  `,
  Frame: styled.div`
    position: relative;
    flex: 1;
    min-height: 0;
    background: var(--ld-frame-bg, transparent);
    border: var(--ld-frame-border, none);
    border-radius: var(--ld-frame-radius, 0);
    overflow: hidden;

    .ld-narrow & {
      border-radius: 0;
    }
  `,
  ChromeButton: styled.button`
    display: flex;
    align-items: center;
    gap: 6px;
    border: 1px solid var(--ld-btn-border, #e5e7eb);
    background: var(--ld-btn-bg, #ffffff);
    color: var(--ld-btn-fg, #111827);
    border-radius: var(--ld-btn-radius, 8px);
    padding: 6px 12px;
    font-size: 13px;
    cursor: pointer;

    .ld-narrow & {
      width: 36px;
      height: 36px;
      padding: 0;
      justify-content: center;
    }

    ${p => p.$wide && css`
      .ld-narrow & {
        display: none;
      }
    `}
  `,
  PrimaryButton: styled.button`
    border: none;
    background: ${mainColors.primaryColor};
    color: #ffffff;
    border-radius: var(--ld-btn-radius, 8px);
    padding: 6px 14px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;

    .ld-narrow & {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      padding: 0;
    }
  `,
  EmptyState: styled.div`
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--ld-fg-faint, #6b7280);
    font-size: 14px;
  `,
  AvatarVideo: styled.video`
    ${avatarBoxCss}
    background: #111318 center / cover no-repeat;
  `,
  PortraitFrame: styled.div`
    position: relative;
    width: 100%;
    aspect-ratio: 3 / 2;
    overflow: hidden;
    border-radius: 12px;
    background: #111318;

    &::before {
      content: '';
      position: absolute;
      inset: -24px;
      background: var(--ld-avatar-bg) center / cover no-repeat;
      filter: blur(20px) brightness(0.75);
    }
  `,
  AvatarLoading: styled.div`
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(17, 19, 24, 0.35);

    span {
      width: 32px;
      height: 32px;
      border: 3px solid rgba(255, 255, 255, 0.35);
      border-top-color: #ffffff;
      border-radius: 50%;
      animation: ${spin} 0.8s linear infinite;
    }

    @media (prefers-reduced-motion: reduce) {
      span { animation-duration: 2.4s; }
    }
  `,
  AvatarImage: styled.img`
    ${avatarBoxCss}
  `,
  CalendarOverlay: styled.div`
    position: absolute;
    inset: 0;
    z-index: 3;
    display: flex;
    background: #ffffff;
  `,
  CalendarClose: styled.button`
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 1;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 50%;
    background: rgba(17, 24, 39, 0.08);
    color: #111827;
    cursor: pointer;
  `,
  IFrame: styled.iframe`
    width: 100%;
    height: 100%;
    border: none;
    flex: 1;
  `,
  Caption: styled.div`
    position: absolute;
    left: 50%;
    bottom: 24px;
    transform: translateX(-50%);
    max-width: min(640px, 90%);
    padding: 10px 16px;
    background: rgba(0, 0, 0, 0.78);
    color: #ffffff;
    border-radius: 8px;
    font-size: 15px;
    line-height: 1.45;
    text-align: center;
    z-index: 4;
    pointer-events: none;
    white-space: pre-wrap;
  `,
}

export default AgentSessionLayout
