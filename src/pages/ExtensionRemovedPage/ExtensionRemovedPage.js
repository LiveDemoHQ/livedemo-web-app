import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import styled, { keyframes } from 'styled-components'
import ENV from '../../config.json'
import Logo from '../../static/images/logo-round.svg'
import Colors from '../../constants/mainColors'

const REASONS = [
  { id: 'hard-to-use', label: 'It was hard to use' },
  { id: 'missing-feature', label: 'A feature I need is missing' },
  { id: 'broken', label: 'Something broke' },
  { id: 'other-tool', label: 'I switched to another tool' },
  { id: 'just-trying', label: 'I was just trying it' },
  { id: 'other', label: 'Other' },
]

function ExtensionRemovedPage() {
  const [searchParams] = useSearchParams()
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  function onSubmit(event) {
    event.preventDefault()
    if (!reason || sending) return

    setSending(true)
    setError('')
    setStatus('')

    const version = (searchParams.get('v') || '').slice(0, 40)

    fetch(`${ENV.API_URL}/feedback/uninstall`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reason,
        message: message.trim(),
        extensionVersion: version,
      }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not send feedback')
        setStatus('done')
      })
      .catch(() => {
        setError('Could not send feedback. Try again.')
      })
      .finally(() => {
        setSending(false)
      })
  }

  return (
    <Wrapper>
      <Card>
        <Brand href={ENV.LANDING_URL || 'https://livedemo.ai'}>
          <LogoImg src={Logo} alt="" />
          <LogoText>Livedemo</LogoText>
        </Brand>
        {status === 'done' ? (
          <>
            <Title>Thanks for telling us</Title>
            <Subtitle>This helps us make LiveDemo better.</Subtitle>
            <HomeLink href={ENV.APP_URL}>Back to LiveDemo</HomeLink>
          </>
        ) : (
          <form onSubmit={onSubmit}>
            <Title>Sorry to see you go</Title>
            <Subtitle>One question, then you are done.</Subtitle>
            <Question>Why did you remove the extension?</Question>
            <Choices>
              {REASONS.map((item) => (
                <Choice key={item.id} $active={reason === item.id}>
                  <input
                    type="radio"
                    name="reason"
                    value={item.id}
                    checked={reason === item.id}
                    onChange={() => setReason(item.id)}
                  />
                  {item.label}
                </Choice>
              ))}
            </Choices>
            <Label htmlFor="uninstall-feedback">Anything else we should know?</Label>
            <Textarea
              id="uninstall-feedback"
              value={message}
              maxLength={4000}
              placeholder="What should we change?"
              onChange={(event) => setMessage(event.target.value)}
            />
            <Submit type="submit" disabled={!reason || sending}>
              {sending ? 'Sending' : 'Send feedback'}
            </Submit>
            {error ? <ErrorText>{error}</ErrorText> : null}
          </form>
        )}
      </Card>
    </Wrapper>
  )
}

export default ExtensionRemovedPage

const fadeIn = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
`

const Wrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100dvh;
  padding: 24px;
  background: #f9fafb;
  font-family: ${Colors.fontFamilyOnest};
`

const Card = styled.main`
  width: 100%;
  max-width: 440px;
  padding: 32px 28px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.12);
  animation: ${fadeIn} 0.4s ease-out;
`

const Brand = styled.a`
  display: flex;
  align-items: center;
  width: fit-content;
  margin-bottom: 24px;
  text-decoration: none;
`

const LogoImg = styled.img`
  width: 40px;
  height: 40px;
`

const LogoText = styled.span`
  margin-left: 12px;
  color: #111;
  font-size: 1.4em;
  font-weight: 700;
  letter-spacing: 1.5px;
  text-transform: uppercase;
`

const Title = styled.h1`
  margin: 0 0 6px;
  color: #111;
  font-size: 1.6em;
  font-weight: 700;
`

const Subtitle = styled.p`
  margin: 0 0 24px;
  color: #6b7280;
  font-size: 0.95em;
`

const Question = styled.p`
  margin: 0 0 10px;
  color: #374151;
  font-size: 0.9em;
  font-weight: 600;
`

const Choices = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 20px;
`

const Choice = styled.label`
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 14px;
  border: 1.5px solid ${(props) => (props.$active ? Colors.primaryColor : '#e5e7eb')};
  border-radius: 8px;
  background: ${(props) => (props.$active ? 'rgba(16, 112, 255, 0.06)' : '#fff')};
  color: #111827;
  font-size: 0.95em;
  cursor: pointer;

  input {
    accent-color: ${Colors.primaryColor};
  }
`

const Label = styled.label`
  display: block;
  margin-bottom: 6px;
  color: #374151;
  font-size: 0.9em;
  font-weight: 600;
`

const Textarea = styled.textarea`
  width: 100%;
  min-height: 110px;
  box-sizing: border-box;
  padding: 12px;
  border: 1.5px solid #e5e7eb;
  border-radius: 8px;
  color: #111827;
  font: inherit;
  resize: vertical;

  &:focus {
    outline: none;
    border-color: ${Colors.primaryColor};
    box-shadow: 0 0 0 3px rgba(16, 112, 255, 0.1);
  }
`

const Submit = styled.button`
  width: 100%;
  height: 48px;
  margin-top: 16px;
  border: none;
  border-radius: 8px;
  background: ${Colors.primaryColor};
  color: #fff;
  font: inherit;
  font-size: 1.05em;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  cursor: pointer;

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  &:not(:disabled):hover {
    background: ${Colors.primaryColorDarker};
  }
`

const ErrorText = styled.p`
  margin: 12px 0 0;
  color: #c0392b;
  font-size: 0.9em;
`

const HomeLink = styled.a`
  color: ${Colors.primaryColor};
  font-size: 0.95em;
  font-weight: 600;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
`
