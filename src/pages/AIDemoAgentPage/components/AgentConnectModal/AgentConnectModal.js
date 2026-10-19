import React, { useState } from 'react'
import styled from 'styled-components'
import mainColors from '../../../../constants/mainColors'
import { isGlassTheme } from '../../../../agentInjectScript/agentThemes'

// Modal 1 — "Connect with AI Demo Agent" (§7.2). White card on the shared
// dim+blur overlay owned by the preview page. Fields follow visitorCapture.
// `known` (e.g. email typed in the embed pill) prefills and hides those fields.
function AgentConnectModal({ visitorCapture, onSubmit, theme, agentName, showBranding = true, known = {} }) {
  const [name, setName] = useState(known.name || '')
  const [email, setEmail] = useState(known.email || '')
  const askName = !known.name
  const askEmail = !known.email

  const requireName = visitorCapture && visitorCapture.requireName
  const requireEmail = visitorCapture && visitorCapture.requireEmail

  function handleSubmit() {
    if (requireName && !name.trim()) return
    if (requireEmail && !email.trim()) return
    onSubmit({ name: name.trim(), email: email.trim() })
  }

  function onKeyDown(e) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    handleSubmit()
  }

  if (isGlassTheme(theme)) {
    return (
      <G.Wrap>
        <G.Logo>{agentName || 'LiveDemo'}</G.Logo>
        {askName && (
          <G.Input
            aria-label="Name"
            placeholder={requireName ? 'Name *' : 'Name'}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={onKeyDown}
            required={requireName}
            autoComplete="name"
          />
        )}
        {askEmail && (
          <G.Input
            type="email"
            aria-label="Email"
            placeholder={requireEmail ? 'Email *' : 'Email'}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={onKeyDown}
            required={requireEmail}
            autoComplete="email"
          />
        )}
        <G.Primary type="button" onClick={handleSubmit}>Start Demo</G.Primary>
        <G.Status><S.GreenDot /> Chat available now</G.Status>
        {showBranding && <G.Powered>Powered by <strong>LiveDemo</strong></G.Powered>}
      </G.Wrap>
    )
  }

  return (
    <S.Card>
      <S.Logo>LiveDemo</S.Logo>
      <S.Title>Connect with AI Demo Agent</S.Title>

      {askName && (
        <React.Fragment>
          <S.Label>
            Name {requireName && <S.Required>*</S.Required>}
          </S.Label>
          <S.Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={onKeyDown}
            required={requireName}
            autoComplete="name"
          />
        </React.Fragment>
      )}

      {askEmail && (
        <React.Fragment>
          <S.Label>
            Email {requireEmail && <S.Required>*</S.Required>}
          </S.Label>
          <S.Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={onKeyDown}
            required={requireEmail}
            autoComplete="email"
          />
        </React.Fragment>
      )}

      <S.Footer>
        <S.Status>
          <S.GreenDot /> Chat available now
        </S.Status>
        <S.Primary type="button" onClick={handleSubmit}>Start instant session</S.Primary>
      </S.Footer>
    </S.Card>
  )
}

export const ModalStyles = {
  Card: styled.div`
    width: 480px;
    max-width: calc(100vw - 24px);
    margin: auto;
    background: #ffffff;
    border-radius: 16px;
    padding: 32px;
    display: flex;
    flex-direction: column;

    @media (max-width: 480px), (max-height: 500px) {
      padding: 20px;
      border-radius: 12px;
    }
  `,
  Logo: styled.div`
    font-weight: 700;
    color: ${mainColors.primaryColor};
    font-size: 15px;
    margin-bottom: 18px;
  `,
  Title: styled.h2`
    margin: 0 0 20px 0;
    font-size: 22px;
    color: #111827;

    @media (max-width: 480px) {
      font-size: 19px;
      margin-bottom: 14px;
    }
  `,
  Footer: styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 26px;

    @media (max-width: 480px) {
      margin-top: 18px;
    }
  `,
  Status: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    color: #4b5563;
    font-size: 13px;
  `,
  GreenDot: styled.span`
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #22c55e;
    display: inline-block;
  `,
  Primary: styled.button`
    border: none;
    background: ${mainColors.primaryColor};
    color: #ffffff;
    border-radius: 10px;
    padding: 10px 18px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;

    @media (max-width: 480px) {
      flex: 1;
      min-height: 44px;
    }
  `,
}

const compact = '@media (max-width: 600px), (max-height: 520px)'

const S = {
  ...ModalStyles,
  Card: styled(ModalStyles.Card)`
    ${compact} {
      padding: 16px;
      max-height: calc(100vh - 24px);
      overflow: auto;
    }
  `,
  Logo: styled(ModalStyles.Logo)`
    ${compact} {
      margin-bottom: 8px;
    }
  `,
  Title: styled(ModalStyles.Title)`
    ${compact} {
      font-size: 18px;
      margin-bottom: 8px;
    }
  `,
  Footer: styled(ModalStyles.Footer)`
    ${compact} {
      margin-top: 12px;
      flex-direction: column;
      align-items: stretch;
    }
  `,
  Primary: styled(ModalStyles.Primary)`
    ${compact} {
      width: 100%;
      min-height: 44px;
    }
  `,
  Label: styled.label`
    font-size: 13px;
    color: #374151;
    margin: 10px 0 6px 0;

    ${compact} {
      margin: 6px 0 4px;
    }
  `,
  Required: styled.span`
    color: #ef4444;
  `,
  Input: styled.input`
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    height: 40px;
    padding: 0 12px;
    font-size: 14px;
    outline: none;

    &:focus {
      border-color: ${mainColors.primaryColor};
    }

    ${compact} {
      height: 36px;
    }
  `,
}

// Glass themes: no card, centered pills on the dim+blur overlay
const G = {
  Wrap: styled.div`
    width: 380px;
    max-width: calc(100vw - 24px);
    margin: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    color: #ffffff;
    font-family: ${mainColors.fontFamilyOnest};

    input, button {
      font-family: inherit;
    }
  `,
  Logo: styled.div`
    margin-bottom: 26px;
    font-size: 32px;
    font-weight: 600;
    letter-spacing: -0.02em;
    text-align: center;
  `,
  Input: styled.input`
    width: 100%;
    height: 38px;
    box-sizing: border-box;
    padding: 0 16px;
    border: 0.5px solid rgba(255, 255, 255, 0.1);
    border-radius: 999px;
    background: rgba(33, 33, 33, 0.6);
    backdrop-filter: blur(30px) saturate(200%);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.12), 0 12px 32px rgba(0, 0, 0, 0.28);
    color: rgba(255, 255, 255, 0.92);
    font-size: 14px;
    outline: none;

    &::placeholder {
      color: rgba(255, 255, 255, 0.6);
    }

    &:focus-visible {
      border-color: rgba(255, 255, 255, 0.4);
    }
  `,
  Primary: styled.button`
    width: 100%;
    height: 38px;
    margin-top: 2px;
    border: none;
    border-radius: 999px;
    background: #FBFAF6;
    color: #14120E;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;

    &:hover {
      background: #ffffff;
    }
  `,
  Status: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 4px;
    color: rgba(255, 255, 255, 0.72);
    font-size: 13px;
  `,
  Powered: styled.div`
    color: rgba(255, 255, 255, 0.5);
    font-size: 12px;

    strong {
      font-weight: 600;
      color: rgba(255, 255, 255, 0.72);
    }
  `,
}

export default AgentConnectModal
