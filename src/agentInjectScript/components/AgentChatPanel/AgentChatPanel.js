import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import styled, { css } from 'styled-components'
import axios from 'axios'
import mainColors from '../../../constants/mainColors'
import { SendOutlined, ArrowUpOutlined, MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons'
import { createPcmCollector, isPcmAudio, playPcm } from '../../anamAvatar'

// Chat column of the split session (§7.4). Welcome message, starter chips,
// stacked message blocks, composer. Streams the turn over SSE and forwards
// content_card to the parent (which drives the player iframe).

// Minimal SSE-over-fetch parser: "event: X\ndata: {json}\n\n" frames.
async function streamSse(url, { headers, body, onEvent }) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })

  if (!response.ok || !response.body) {
    throw new Error(`Chat request failed (${response.status})`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let sep
    while ((sep = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, sep)
      buffer = buffer.slice(sep + 2)

      let event = 'message'
      let data = ''
      frame.split('\n').forEach((line) => {
        if (line.startsWith('event: ')) event = line.slice(7).trim()
        else if (line.startsWith('data: ')) data += line.slice(6)
      })

      if (data) {
        try {
          onEvent(event, JSON.parse(data))
        } catch (err) {
          console.log('sse parse failed', err)
        }
      }
    }
  }
}

function stopAudio(audioRef) {
  const audio = audioRef.current
  if (!audio) return
  audio.pause()
  if (audio._blobUrl) {
    URL.revokeObjectURL(audio._blobUrl)
    audio._blobUrl = null
  }
  audioRef.current = null
}

// PCM = avatar agent: the face plays it (and mutes its own <video>). Without a
// live face (e.g. avatar just switched on) play it raw so the visitor still hears it.
const rawPcm = createPcmCollector()

function playVoice(audioRef, payload, muted, skipTtsRef, onVoiceAudio) {
  if (!isPcmAudio(payload)) return playBase64Audio(audioRef, payload, muted, skipTtsRef)
  // Muted = the avatar doesn't talk at all (no silent lip-sync)
  if (muted || skipTtsRef?.current || !payload.audioBase64) return rawPcm.reset()
  if (onVoiceAudio) return onVoiceAudio(payload)
  const full = rawPcm.push(payload)
  if (!full) return
  stopAudio(audioRef)
  audioRef.current = playPcm(full)
}

function playBase64Audio(audioRef, { audioBase64, mimeType }, muted, skipTtsRef) {
  if (muted || skipTtsRef?.current || !audioBase64) return
  stopAudio(audioRef)
  const bytes = Uint8Array.from(atob(audioBase64), c => c.charCodeAt(0))
  const blob = new Blob([bytes], { type: mimeType || 'audio/mpeg' })
  const url = URL.createObjectURL(blob)
  const audio = new Audio(url)
  audio._blobUrl = url
  audioRef.current = audio
  audio.onended = () => {
    URL.revokeObjectURL(url)
    audio._blobUrl = null
  }
  audio.play().catch(err => console.log('audio play failed', err))
}

function AgentChatPanel({
  agent, chatUrl, ttsUrl, authToken, sessionId, currentDemo, onContentCard, onAgentAction, collapsible, muted, speakWelcome,
  onCaptionChange, onVoiceAudio, onSpeakText, onInterrupt, avatar, children,
  glass, headerActions, composerTools, composerEnd,
}, ref) {
  const [messages, setMessages] = useState([])
  const [chips, setChips] = useState(agent.starterQuestions || [])
  const [input, setInput] = useState('')
  const [inFlight, setInFlight] = useState(false)
  const [status, setStatus] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const scrollRef = useRef(null)
  const audioRef = useRef(null)
  const skipTtsRef = useRef(false)
  // Counts sent questions; late audio from an earlier turn (the welcome) is dropped
  const turnRef = useRef(0)
  const welcomeSpokenRef = useRef(false)
  const mutedRef = useRef(muted)
  const onVoiceAudioRef = useRef(onVoiceAudio)
  const onSpeakTextRef = useRef(onSpeakText)
  const onInterruptRef = useRef(onInterrupt)
  onInterruptRef.current = onInterrupt

  // Silencing mid-reply stops the avatar; the rest of that reply stays silent after unmute
  useEffect(() => {
    mutedRef.current = muted
    if (muted) stopSpeaking()
  }, [muted])

  useEffect(() => {
    onVoiceAudioRef.current = onVoiceAudio
  }, [onVoiceAudio])

  useEffect(() => {
    onSpeakTextRef.current = onSpeakText
  }, [onSpeakText])

  // Anam voice: the avatar reads the text itself, no /tts or voice_audio
  const speakText = (text) => {
    if (onSpeakTextRef.current && !skipTtsRef.current && !mutedRef.current) onSpeakTextRef.current(text)
  }

  useEffect(() => {
    if (!speakWelcome) return
    const welcome = String(agent.welcomeMessage || '').trim()
    if (!welcome) return

    onCaptionChange && onCaptionChange(welcome)

    if (!agent.voiceEnabled || !ttsUrl || welcomeSpokenRef.current) return

    welcomeSpokenRef.current = true
    if (onSpeakTextRef.current) return speakText(welcome)
    const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {}
    const turn = turnRef.current
    axios.post(ttsUrl, { text: welcome }, { headers })
      .then((res) => {
        if (turn === turnRef.current) playVoice(audioRef, res.data, mutedRef.current, skipTtsRef, onVoiceAudioRef.current)
      })
      .catch(err => console.log('welcome TTS failed', err))
  }, [speakWelcome, agent.voiceEnabled, agent.welcomeMessage, ttsUrl, authToken, onCaptionChange])

  // Stay on the latest line when the column gets shorter (a phone stacks the
  // demo on top). A reader who scrolled up is left alone.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    let stick = true

    function pin() {
      if (stick) el.scrollTop = el.scrollHeight
      el.classList.toggle('ld-overflow', el.scrollHeight > el.clientHeight + 1)
    }

    function onScroll() {
      stick = el.scrollHeight - el.scrollTop - el.clientHeight < 48
    }

    pin()
    el.addEventListener('scroll', onScroll)
    if (typeof ResizeObserver === 'undefined') {
      return () => el.removeEventListener('scroll', onScroll)
    }
    const observer = new ResizeObserver(pin)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [messages, inFlight])

  // Silences the current reply (avatar + plain audio) for the rest of its turn:
  // chunks still streaming in are dropped until the next sendMessage.
  const stopSpeaking = useCallback(() => {
    skipTtsRef.current = true
    rawPcm.reset()
    stopAudio(audioRef)
    onInterruptRef.current && onInterruptRef.current()
  }, [])

  const sendMessage = useCallback((text, source = 'text') => {
    const message = String(text || '').trim()
    if (!message || inFlight || !sessionId) return false

    stopSpeaking()
    turnRef.current += 1
    skipTtsRef.current = false
    setMessages(prev => [...prev, { role: 'user', content: message }])
    setInput('')
    setInFlight(true)
    onCaptionChange && onCaptionChange('')

    const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {}

    streamSse(chatUrl, {
      headers,
      body: {
        sessionId,
        message,
        source,
        demoId: currentDemo?.entityId || null,
        stepNumber: currentDemo?.stepNumber || null,
      },
      onEvent: (event, data) => {
        if (event === 'status') {
          setStatus(data.text || '')
        } else if (event === 'text') {
          setStatus('')
          setMessages(prev => [...prev, { role: 'assistant', content: data.text }])
          onCaptionChange && onCaptionChange(data.text)
          speakText(data.text)
        } else if (event === 'voice_audio') {
          playVoice(audioRef, data, mutedRef.current, skipTtsRef, onVoiceAudioRef.current)
        } else if (event === 'content_card') {
          onContentCard && onContentCard(data)
        } else if (event === 'agent_action') {
          setMessages(prev => [...prev, { role: 'assistant', action: data }])
          if (data.inline && onAgentAction) onAgentAction(data)
        } else if (event === 'suggestions') {
          setChips(data.suggestions || [])
        } else if (event === 'error') {
          setMessages(prev => [...prev, { role: 'assistant', content: data.message || 'Something went wrong.' }])
        }
      },
    })
      .catch((err) => {
        console.log(err)
        setMessages(prev => [...prev, { role: 'assistant', content: 'Something went wrong. Please try again.' }])
      })
      .then(() => {
        setStatus('')
        setInFlight(false)
      })

    return true
  }, [authToken, chatUrl, currentDemo, inFlight, onCaptionChange, onContentCard, onAgentAction, sessionId, stopSpeaking])

  const appendAssistant = useCallback((text) => {
    setMessages(prev => [...prev, { role: 'assistant', content: text }])
  }, [])

  useImperativeHandle(ref, () => ({
    sendMessage,
    stopSpeaking,
    appendAssistant,
  }), [sendMessage, stopSpeaking, appendAssistant])

  if (collapsed) {
    return (
      <S.Rail>
        <S.IconButton $glass={glass} type="button" onClick={() => setCollapsed(false)} title="Open chat">
          <MenuUnfoldOutlined />
        </S.IconButton>
      </S.Rail>
    )
  }

  return (
    <S.Panel $glass={glass}>
      <S.PanelHeader $glass={glass}>
        <S.Brand $glass={glass}>
          {!glass && <S.BrandDot />} {agent.name || 'AI Demo Agent'}
        </S.Brand>
        <S.HeaderActions>
          {headerActions}
          {collapsible && (
            <S.IconButton $glass={glass} type="button" onClick={() => setCollapsed(true)} title="Collapse chat">
              <MenuFoldOutlined />
            </S.IconButton>
          )}
        </S.HeaderActions>
      </S.PanelHeader>

      {avatar && <S.AvatarSlot>{avatar}</S.AvatarSlot>}

      <S.Messages $glass={glass} ref={scrollRef}>
        <S.Welcome>{agent.welcomeMessage}</S.Welcome>

        {messages.map((message, i) => (
          message.action ? (
            <S.Chips key={i}>
              <S.Chip type="button" onClick={() => onAgentAction && onAgentAction(message.action)}>
                {message.action.type === 'book_meeting' ? 'Book a meeting' : 'Start free trial'}
              </S.Chip>
            </S.Chips>
          ) : message.role === 'user'
            ? <S.UserBubble key={i}>{message.content}</S.UserBubble>
            : <S.AssistantBlock key={i}>{message.content}</S.AssistantBlock>
        ))}

        {inFlight && <S.Typing aria-live="polite">{status || '…'}</S.Typing>}

        {!inFlight && chips.length > 0 && (
          <S.Chips>
            {chips.map((chip, i) => (
              <S.Chip key={i} type="button" onClick={() => sendMessage(chip, 'suggestion')}>
                {chip}
              </S.Chip>
            ))}
          </S.Chips>
        )}
      </S.Messages>

      <S.Composer $glass={glass}>
        <S.Field $glass={glass}>
          <S.Input
            $glass={glass}
            value={input}
            disabled={inFlight}
            placeholder={glass ? 'Ask Agent' : 'Ask AI Demo Agent...'}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              sendMessage(input)
            }}
          />
          {composerTools}
          <S.SendButton
            $glass={glass}
            type="button"
            disabled={inFlight || !input.trim()}
            title="Send message"
            onClick={() => sendMessage(input)}
          >
            {glass ? <ArrowUpOutlined /> : <SendOutlined />}
          </S.SendButton>
        </S.Field>
        {composerEnd}
      </S.Composer>

      {children}
    </S.Panel>
  )
}

const S = {
  Panel: styled.div`
    width: ${p => (p.$glass ? 340 : 300)}px;
    min-width: ${p => (p.$glass ? 340 : 300)}px;
    display: flex;
    flex-direction: column;
    background: var(--ld-panel-bg, #ffffff);
    border-right: var(--ld-panel-border, 1px solid #eeeeee);
    border-radius: var(--ld-panel-radius, 0);
    overflow: hidden;
    height: 100%;
    min-height: 0;

    .ld-narrow & {
      order: 2;
      width: 100%;
      min-width: 0;
      flex: 1 1 auto;
      height: auto;
      border-right: none;
      border-radius: 0;
    }

    .ld-narrow.ld-demo-expanded & {
      flex: 0 0 auto;
    }
  `,
  Rail: styled.div`
    width: 44px;
    min-width: 44px;
    display: flex;
    justify-content: center;
    padding-top: 12px;
    background: var(--ld-panel-bg, #ffffff);
    border-right: var(--ld-panel-border, 1px solid #eeeeee);
    border-radius: var(--ld-panel-radius, 0);

    .ld-narrow & {
      order: 2;
      width: 100%;
      min-width: 0;
      height: 44px;
      padding: 0 8px;
      align-items: center;
      justify-content: flex-start;
      border-right: none;
    }
  `,
  PanelHeader: styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 14px 16px;
    border-bottom: 1px solid var(--ld-divider, #f3f4f6);

    ${p => p.$glass && css`
      padding: 12px 14px;
      border-bottom: none;
    `}

    .ld-narrow & {
      display: none;
    }
  `,
  Brand: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    font-weight: 600;
    font-size: ${p => (p.$glass ? 20 : 14)}px;
    letter-spacing: ${p => (p.$glass ? '-0.01em' : 'normal')};
    color: var(--ld-fg, #111827);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  `,
  BrandDot: styled.span`
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: ${mainColors.primaryColor};
    display: inline-block;
  `,
  HeaderActions: styled.div`
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: 8px;
  `,
  IconButton: styled.button`
    border: none;
    background: transparent;
    color: var(--ld-fg-muted, #6b7280);
    cursor: pointer;
    font-size: 15px;

    ${p => p.$glass && css`
      width: 36px;
      height: 36px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      transition: background-color 150ms, color 150ms;

      &:hover {
        background: var(--ld-hover-bg);
        color: var(--ld-fg);
      }
    `}
  `,
  AvatarSlot: styled.div`
    flex-shrink: 0;
    padding: 12px 16px 0;

    .ld-narrow & {
      display: flex;
      justify-content: center;
      padding: 8px 14px 0;

      > * {
        width: min(100%, 168px);
      }
    }

    .ld-narrow.ld-demo-expanded & {
      display: none;
    }
  `,
  Messages: styled.div`
    flex: 1;
    overflow-y: auto;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;

    ${p => p.$glass && css`
      padding: 4px 14px 12px;
      gap: 13px;
      mask-image: linear-gradient(transparent 0, #000 36px);

      & > :first-child {
        margin-top: auto;
      }
    `}

    .ld-narrow & {
      min-height: 0;
      padding: 8px 16px 12px;
      gap: 12px;
      mask-image: none;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }

      & > :first-child {
        margin-top: 0;
      }

      &.ld-overflow {
        mask-image: linear-gradient(transparent 0, #000 28px);
      }
    }

    .ld-narrow.ld-demo-expanded & {
      display: none;
    }
  `,
  Welcome: styled.p`
    margin: 0;
    font-size: 14px;
    color: var(--ld-fg, #111827);
    text-shadow: var(--ld-text-shadow, none);
    line-height: 1.5;

    .ld-narrow & {
      font-size: 16px;
      line-height: 1.45;
    }
  `,
  UserBubble: styled.div`
    align-self: flex-end;
    background: var(--ld-bubble-bg, #f3f4f6);
    border-radius: var(--ld-bubble-radius, 10px);
    padding: 8px 12px;
    font-size: var(--ld-msg-size, 13px);
    line-height: var(--ld-msg-lh, normal);
    color: var(--ld-fg, #111827);
    max-width: 90%;
    white-space: pre-wrap;
  `,
  AssistantBlock: styled.div`
    align-self: flex-start;
    font-size: var(--ld-msg-size, 13px);
    color: var(--ld-fg, #111827);
    text-shadow: var(--ld-text-shadow, none);
    line-height: 1.5;
    max-width: 95%;
    white-space: pre-wrap;
  `,
  Typing: styled.div`
    color: var(--ld-fg-faint, #6b7280);
    font-size: 16px;
  `,
  Chips: styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 6px;

    .ld-narrow & {
      align-items: flex-start;
    }
  `,
  Chip: styled.button`
    width: 100%;
    text-align: left;
    border: 1px solid var(--ld-chip-border, #e5e7eb);
    background: var(--ld-chip-bg, #ffffff);
    border-radius: var(--ld-chip-radius, 9px);
    padding: 12px;
    font-size: 13px;
    color: var(--ld-fg, #111827);
    cursor: pointer;

    &:hover {
      border-color: ${mainColors.primaryColor};
    }

    .ld-narrow & {
      width: auto;
      max-width: 100%;
      border-radius: 999px;
      padding: 10px 14px;
    }
  `,
  Composer: styled.div`
    display: flex;
    flex-shrink: 0;
    gap: 8px;
    padding: 12px;
    border-top: 1px solid var(--ld-divider, #f3f4f6);

    .ld-narrow & {
      padding-bottom: calc(12px + env(safe-area-inset-bottom));
    }

    ${p => p.$glass && css`
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
    `}
  `,
  // Plain layout: no box, input + send sit straight in the Composer row
  Field: styled.div`
    display: contents;

    ${p => p.$glass && css`
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 4px;
      min-height: 46px;
      padding: 7px 7px 7px 8px;
      box-sizing: border-box;
      background: var(--ld-input-bg);
      border: 0.5px solid var(--ld-input-border);
      border-radius: 23px;
      box-shadow: var(--ld-input-shadow);
      backdrop-filter: blur(30px) saturate(200%);
    `}
  `,
  Input: styled.input`
    flex: 1;
    min-width: 0;
    border: 1px solid var(--ld-input-border, #e5e7eb);
    background: var(--ld-input-bg, #ffffff);
    color: var(--ld-fg, #111827);
    border-radius: 10px;
    padding: 10px 12px;
    font-size: 13px;
    outline: none;

    &::placeholder {
      color: var(--ld-placeholder, #757575);
    }

    &:focus {
      border-color: ${mainColors.primaryColor};
    }

    ${p => p.$glass && css`
      &, &:focus {
        border: none;
        background: transparent;
      }
      padding: 6px 8px;
      font-size: 14px;
    `}
  `,
  SendButton: styled.button`
    border: none;
    background: var(--ld-send-bg, ${mainColors.primaryColor});
    color: var(--ld-send-fg, #ffffff);
    box-shadow: var(--ld-send-shadow, none);
    border-radius: 10px;
    width: 38px;
    cursor: pointer;

    ${p => p.$glass && css`
      flex-shrink: 0;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
    `}

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }
  `,
}

export default forwardRef(AgentChatPanel)
