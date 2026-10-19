import React, { useState } from 'react'
import styled from 'styled-components'
import { connect } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import Button from 'antd/es/button'
import 'antd/es/button/style'
import axios from '../../utils/axiosInstance'
import Colors from '../../constants/mainColors'
import { showErrorsForResponse } from '../../utils/helperFunctions'

// /oauth/consent: reached via the API's /oauth/authorize (which already validated client + redirect_uri).
// The decision endpoint re-validates everything and returns where to send the browser.
const PARAMS = ['client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'resource']

function OAuthConsentPage({ authData }) {
  const [searchParams] = useSearchParams()
  const [busy, setBusy] = useState(false)
  const clientName = searchParams.get('client_name') || 'An MCP client'

  function decide(approve) {
    setBusy(true)
    const body = Object.fromEntries(PARAMS.map(key => [key, searchParams.get(key) || '']))
    axios.post('oauth/authorize/decision', { ...body, approve }, { headers: { Authorization: `Bearer ${authData.token}` } })
      .then(res => window.location.assign(res.data.redirectUrl))
      .catch(error => {

        setBusy(false)
        showErrorsForResponse(error)
      })
  }

  return (
    <S.Page>
      <S.Card>
        <S.Title>Connect {clientName} to LiveDemo</S.Title>
        <S.Text>
          <b>{clientName}</b> wants to access your LiveDemo account as <b>{authData.email}</b>:
          read and edit demos and AI agents, and read sessions and leads in your workspaces.
        </S.Text>
        <S.Text>Only continue if you started this from that app. You can disconnect it anytime in Settings → API keys &amp; MCP.</S.Text>
        <S.Actions>
          <Button disabled={busy} onClick={() => decide(false)}>Cancel</Button>
          <Button type="primary" loading={busy} onClick={() => decide(true)}>Allow</Button>
        </S.Actions>
      </S.Card>
    </S.Page>
  )
}

const S = {
  Page: styled.div`
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    background: #f7f9fc;
  `,
  Card: styled.div`
    max-width: 440px;
    padding: 32px;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
    text-align: left;
  `,
  Title: styled.h2`
    font-size: 20px;
    font-weight: 600;
    color: ${Colors.primaryText};
    margin: 0 0 16px 0;
  `,
  Text: styled.p`
    font-size: 14px;
    color: #555;
    line-height: 1.5;
  `,
  Actions: styled.div`
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 24px;
  `
}

export default connect(state => ({ authData: state.authReducer.authData }))(OAuthConsentPage)
