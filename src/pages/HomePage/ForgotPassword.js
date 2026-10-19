import React, { useState } from 'react'
import styled, { keyframes } from 'styled-components'
import { Link, useNavigate } from 'react-router-dom'
import isEmail from 'validator/lib/isEmail'
import CONFIG from '../../config'
import Colors from '../../constants/mainColors'
import Logo from '../../static/images/logo-round.svg'
import ErrorBoundary from '../../components/utilComponents/HOCs/ErrorBoundary'
import { LoginStyles as L } from '../LoginPage/LoginPage'
import { showErrorsForResponse } from '../../utils/helperFunctions'
import axios from '../../utils/axiosInstance'

function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sentTo, setSentTo] = useState('')

  function onSubmit() {
    const trimmed = email.trim()
    if (!isEmail(trimmed)) {

      setError('Please enter a valid email address')
      return
    }
    setError('')
    setIsLoading(true)

    return axios.post('/users/forgotPassword', { email: trimmed })
      .then(() => setSentTo(trimmed))
      .catch(showErrorsForResponse)
      .finally(() => setIsLoading(false))
  }

  return (
    <ErrorBoundary>
      <L.MainWrapper>

        <L.LeftSide>
          <L.MessageContainer>
            <L.LogoContainer onClick={() => window.open(CONFIG.LANDING_URL, '_self')}>
              <L.Logo src={Logo}/>
              <L.LogoText>LiveDemo</L.LogoText>
            </L.LogoContainer>

            <L.Title>
              Locked out? <span>We've got you.</span>
            </L.Title>

            <L.Splitter/>

            <L.Subtitle>
              Enter the email you use for LiveDemo and we'll send you a secure link to choose a new password.
              For your security, the link works once and expires after 1 hour.
            </L.Subtitle>
          </L.MessageContainer>
        </L.LeftSide>

        <L.RightSide>
          <L.Modal__Container>
            <L.Modal>
              {sentTo ? (
                <S.Step key="sent">
                  <S.SuccessIcon>✓</S.SuccessIcon>
                  <L.FormHeader>
                    <L.FormTitle>Check your email</L.FormTitle>
                    <L.FormSubtitle>
                      If an account exists for <S.Email>{sentTo}</S.Email>, you'll get a reset link shortly.
                      Don't forget to check your spam folder.
                    </L.FormSubtitle>
                  </L.FormHeader>

                  <L.LoginButton type={'Primary'} onClick={() => navigate('/login')}>
                    Back to log in
                  </L.LoginButton>

                  <L.BottomText>
                    Didn't get it? <L.Link onClick={() => setSentTo('')}>Try again</L.Link>
                  </L.BottomText>
                </S.Step>
              ) : (
                <S.Step key="form">
                  <L.FormHeader>
                    <L.FormTitle>Forgot your password?</L.FormTitle>
                    <L.FormSubtitle>We'll email you a link to reset it</L.FormSubtitle>
                  </L.FormHeader>

                  <L.InputGroup>
                    <L.Label>Email address</L.Label>
                    <L.StyledInput
                      size="large"
                      type={'email'}
                      autoFocus
                      autoComplete="email"
                      placeholder="name@company.com"
                      style={error ? { borderColor: '#dc2626' } : undefined}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onPressEnter={onSubmit}
                    />
                    {error && <S.Error role="alert">{error}</S.Error>}
                  </L.InputGroup>

                  <L.LoginButton type={'Primary'} loading={isLoading} onClick={onSubmit}>
                    Send reset link
                    <L.LoginButtonIcon type={'arrow-right'}/>
                  </L.LoginButton>

                  <L.BottomText>
                    Remembered it? <L.Link as={Link} to="/login">Back to log in</L.Link>
                  </L.BottomText>
                </S.Step>
              )}
            </L.Modal>
          </L.Modal__Container>
        </L.RightSide>

      </L.MainWrapper>
    </ErrorBoundary>
  )
}

export default ForgotPasswordPage

// Opacity only: a translate would overflow the Modal and flash its scrollbar
const fade = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`

const S = {
  Step: styled(L.Content)`
    animation: ${fade} 0.35s ease-out;
  `,
  SuccessIcon: styled.div`
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: linear-gradient(135deg, ${Colors.primaryColor} 0%, #409ff8 100%);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    font-weight: bold;
    margin-bottom: 20px;
    box-shadow: 0 8px 20px rgba(16, 112, 255, 0.3);
  `,
  Email: styled.strong`
    color: #111;
    word-break: break-all;
  `,
  Error: styled.span`
    display: block;
    font-size: 0.8em;
    color: #dc2626;
    margin-top: 4px;
  `
}
