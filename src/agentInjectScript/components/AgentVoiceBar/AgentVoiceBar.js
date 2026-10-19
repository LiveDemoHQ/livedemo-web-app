import React from 'react'
import styled from 'styled-components'
import { AudioOutlined, AudioMutedOutlined, SoundOutlined, PhoneOutlined } from '@ant-design/icons'
import mainColors from '../../../constants/mainColors'
import usePushToTalk from './usePushToTalk'

// Hold Push to Talk → Scribe realtime WS → chat (source: voice).
function AgentVoiceBar({
  voiceEnabled,
  soundOn,
  onToggleSound,
  ccOn,
  onToggleCaptions,
  onHangUp,
  getSession,
  onTranscript,
  onPartial,
  onTalkStart,
  onTalkEnd,
  disabled,
  glass,
}) {
  const { listening, start, stop } = usePushToTalk({
    getSession,
    onTranscript,
    onPartial,
    onTalkStart,
    onTalkEnd,
    disabled: disabled || !voiceEnabled,
  })

  function bindHoldHandlers() {
    return {
      onPointerDown: (e) => {
        if (e.button != null && e.button !== 0) return
        e.preventDefault()
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ponytail: older Safari */ }
        start()
      },
      onPointerUp: () => stop(),
      onLostPointerCapture: () => stop(),
      onPointerCancel: () => stop(),
      onContextMenu: (e) => e.preventDefault(),
    }
  }

  // Glass themes: icon tools inside the composer pill; hang-up sits outside it (AgentSessionLayout)
  if (glass) {
    return (
      <S.Tools>
        {voiceEnabled && (
          <S.Tool
            type="button"
            $listening={listening}
            disabled={disabled}
            title={disabled ? 'Wait for session…' : listening ? 'Listening…' : 'Hold to talk'}
            aria-label="Hold to talk"
            {...bindHoldHandlers()}
          >
            {listening ? <AudioOutlined /> : <AudioMutedOutlined />}
          </S.Tool>
        )}
        {voiceEnabled && (
          <S.Tool
            type="button"
            $active={soundOn}
            title={soundOn ? 'Mute agent voice' : 'Unmute agent voice'}
            aria-pressed={soundOn}
            onClick={onToggleSound}
          >
            <SoundOutlined />
          </S.Tool>
        )}
        <S.Tool
          type="button"
          $active={ccOn}
          $text
          title={ccOn ? 'Hide captions' : 'Show captions'}
          aria-pressed={ccOn}
          onClick={onToggleCaptions}
        >
          CC
        </S.Tool>
      </S.Tools>
    )
  }

  return (
    <S.Bar>
      {voiceEnabled && (
        <S.PushToTalk
          type="button"
          $listening={listening}
          disabled={disabled}
          title={disabled ? 'Wait for session…' : 'Hold to talk'}
          {...bindHoldHandlers()}
        >
          <AudioOutlined />
          {listening ? 'Listening…' : 'Push to Talk'}
        </S.PushToTalk>
      )}
      {voiceEnabled && (
        <S.RoundButton
          type="button"
          title={soundOn ? 'Mute agent voice' : 'Unmute agent voice'}
          onClick={onToggleSound}
          $active={soundOn}
        >
          <SoundOutlined />
        </S.RoundButton>
      )}
      <S.RoundButton
        type="button"
        title={ccOn ? 'Hide captions' : 'Show captions'}
        onClick={onToggleCaptions}
        $active={ccOn}
      >
        CC
      </S.RoundButton>
      <S.HangUp type="button" title="End session" onClick={onHangUp}>
        <PhoneOutlined rotate={225} />
      </S.HangUp>
    </S.Bar>
  )
}

const S = {
  Bar: styled.div`
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 8px;
    border-top: 1px solid var(--ld-divider, #f3f4f6);
    padding: 10px 12px;
  `,
  PushToTalk: styled.button`
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 1 1 auto;
    min-width: 0;
    justify-content: center;
    border: 1px solid ${p => (p.$listening ? mainColors.primaryColor : 'var(--ld-chip-border, #e5e7eb)')};
    background: ${p => (p.$listening ? 'var(--ld-listen-bg, #eef2ff)' : 'var(--ld-ptt-bg, #f9fafb)')};
    color: ${p => (p.$listening ? mainColors.primaryColor : 'var(--ld-fg, #111827)')};
    border-radius: 999px;
    padding: 8px 12px;
    font-size: 13px;
    cursor: ${p => (p.disabled ? 'not-allowed' : 'pointer')};
    touch-action: none;
    user-select: none;
    opacity: ${p => (p.disabled ? 0.5 : 1)};

    &:disabled {
      cursor: not-allowed;
    }
  `,
  RoundButton: styled.button`
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 1px solid ${p => (p.$active ? 'var(--ld-fg, #111827)' : 'var(--ld-chip-border, #e5e7eb)')};
    background: ${p => (p.$active ? 'var(--ld-bubble-bg, #f3f4f6)' : 'var(--ld-chip-bg, #ffffff)')};
    color: var(--ld-btn-fg, #111827);
    font-size: 13px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  `,
  Tools: styled.div`
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: 4px;
  `,
  Tool: styled.button`
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: none;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: ${p => (p.$text ? 11 : 15)}px;
    font-weight: 600;
    background: ${p => (p.$listening ? 'var(--ld-listen-bg)' : p.$active ? 'var(--ld-chip-bg)' : 'transparent')};
    color: ${p => (p.$listening ? 'var(--ld-listen-fg)' : p.$active ? 'var(--ld-fg)' : 'var(--ld-fg-faint)')};
    cursor: pointer;
    touch-action: none;
    user-select: none;
    transition: background-color 200ms, color 200ms;

    &:hover {
      background: var(--ld-hover-bg);
      color: var(--ld-fg);
    }

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  `,
  HangUp: styled.button`
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: none;
    background: #ef4444;
    color: #ffffff;
    font-size: 15px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  `,
}

export default AgentVoiceBar
