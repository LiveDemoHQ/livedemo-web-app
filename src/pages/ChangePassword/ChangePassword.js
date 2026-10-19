import React, { useState } from 'react'
import { bindActionCreators } from 'redux'
import { connect } from 'react-redux'
import styled, { keyframes } from 'styled-components'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { authWithToken } from '../../actions/authActions'
import CONFIG from '../../config'
import Colors from '../../constants/mainColors'
import Logo from '../../static/images/logo-round.svg'
import ErrorBoundary from '../../components/utilComponents/HOCs/ErrorBoundary'
import { LoginStyles as L } from '../LoginPage/LoginPage'
import { showErrorsForResponse } from '../../utils/helperFunctions'
import axios from '../../utils/axiosInstance'

const ChangePassword = (props) => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [linkInvalid, setLinkInvalid] = useState(!token)

  function onSubmit() {
    if (password.length < 8 || password.length > 128) {

      setError('Password must be 8 to 128 characters')
      return
    }
    if (password !== confirm) {

      setError('Passwords don\'t match')
      return
    }
    setError('')
    setIsLoading(true)

    return axios.post('/users/changePassword', { newPassword: password }, {
      headers: {
        Authorization: `Bearer ${token}`,
        ClientId: 'customScopes'
      }
    })
      .then((response) => props.actions.authWithToken(response.data.token))
      .then(() => {
        toast.success('Password updated')
        navigate('/', { replace: true })
      })
      .catch((err) => {
        setIsLoading(false)
        if (err.response && [400, 401].includes(err.response.status)) {

          setLinkInvalid(true)
        } else {

          showErrorsForResponse(err)
        }
      })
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
              Almost there. <span>Pick a new password.</span>
            </L.Title>

            <L.Splitter/>

            <L.Subtitle>
              Choose something you haven't used before. Once it's saved, you'll be signed in here
              and signed out everywhere else.
            </L.Subtitle>
          </L.MessageContainer>
        </L.LeftSide>

        <L.RightSide>
          <L.Modal__Container>
            <L.Modal>
              {linkInvalid ? (
                <S.Step key="invalid">
                  <S.StatusIcon $warning>!</S.StatusIcon>
                  <L.FormHeader>
                    <L.FormTitle>This link has expired</L.FormTitle>
                    <L.FormSubtitle>
                      Reset links work once and expire after 1 hour. Request a new one and we'll email it right away.
                    </L.FormSubtitle>
                  </L.FormHeader>

                  <L.LoginButton type={'Primary'} onClick={() => navigate('/forgot-password')}>
                    Request a new link
                    <L.LoginButtonIcon type={'arrow-right'}/>
                  </L.LoginButton>

                  <L.BottomText>
                    Remembered it? <L.Link as={Link} to="/login">Back to log in</L.Link>
                  </L.BottomText>
                </S.Step>
              ) : (
                <S.Step key="form">
                  <L.FormHeader>
                    <L.FormTitle>Set a new password</L.FormTitle>
                    <L.FormSubtitle>Make it at least 8 characters</L.FormSubtitle>
                  </L.FormHeader>

                  <L.InputGroup>
                    <L.Label>New password</L.Label>
                    <L.StyledInput
                      size="large"
                      type="password"
                      autoFocus
                      autoComplete="new-password"
                      placeholder="Create a strong password"
                      style={error ? { borderColor: '#dc2626' } : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onPressEnter={onSubmit}
                    />
                  </L.InputGroup>

                  <L.InputGroup>
                    <L.Label>Confirm password</L.Label>
                    <L.StyledInput
                      size="large"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Type it again"
                      style={error ? { borderColor: '#dc2626' } : undefined}
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      onPressEnter={onSubmit}
                    />
                    {error && <S.Error role="alert">{error}</S.Error>}
                  </L.InputGroup>

                  <L.LoginButton type={'Primary'} loading={isLoading} onClick={onSubmit}>
                    Update password
                    <L.LoginButtonIcon type={'arrow-right'}/>
                  </L.LoginButton>

                  <L.BottomText>
                    <L.Link as={Link} to="/login">Back to log in</L.Link>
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

function mapDispatchToProps(dispatch) {
  return {
    actions: bindActionCreators({ authWithToken: authWithToken }, dispatch)
  }
}

// Opacity only: a translate would overflow the Modal and flash its scrollbar
const fade = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`

const S = {
  Step: styled(L.Content)`
    animation: ${fade} 0.35s ease-out;
  `,
  StatusIcon: styled.div`
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: ${props => props.$warning
      ? 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)'
      : `linear-gradient(135deg, ${Colors.primaryColor} 0%, #409ff8 100%)`};
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    font-weight: bold;
    margin-bottom: 20px;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
  `,
  Error: styled.span`
    display: block;
    font-size: 0.8em;
    color: #dc2626;
    margin-top: 4px;
  `
}

export default connect(null, mapDispatchToProps)(ChangePassword)
