import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import { toast } from 'react-hot-toast'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import 'antd/es/button/style'
import 'antd/es/input/style'
import axios from '../../utils/axiosInstance'
import Colors from '../../constants/mainColors'
import { showErrorsForResponse } from '../../utils/helperFunctions'
import CollapsibleSection from './CollapsibleSection.js'

// Settings > Custom domain: demos.acme.com/livedemos/<id> and /agents/<id> instead of our domain (Growth)
function CustomDomainSettings({ workspaceId, token, onSaved }) {
  const [state, setState] = useState(null)
  const [hostname, setHostname] = useState('')
  const [busy, setBusy] = useState(false)
  const headers = { Authorization: `Bearer ${token}` }
  const base = `workspaces/${workspaceId}/custom-domain`

  function call(request, message) {
    setBusy(true)
    return request
      .then(res => {
        setState(res.data)
        onSaved()
        if (message) toast.success(message)
      })
      .catch(showErrorsForResponse)
      .finally(() => setBusy(false))
  }

  useEffect(() => {
    axios.get(base, { headers }).then(res => setState(res.data)).catch(showErrorsForResponse)
  }, [workspaceId, token])

  if (!state) return null
  const editable = state.eligible && state.isAdmin
  const domain = state.customDomain
  const label = domain ? domain.hostname.split('.')[0] : 'demos'

  return (
    <S.Wrapper>
      <CollapsibleSection
        header={<>
          <S.Name>Custom domain</S.Name>
          <S.Desc>Share demos and AI agents from your own subdomain, e.g. <code>demos.acme.com/livedemos/…</code>. TLS certificates are issued automatically. Existing links keep working.</S.Desc>
        </>}
      >
        {!state.eligible && <S.Notice>Available on the Growth plan.</S.Notice>}
        {state.eligible && !state.isAdmin && <S.Notice>Only the workspace admin can change the custom domain.</S.Notice>}

        {domain ? (
          <>
            <S.Item>
              <span><b>{domain.hostname}</b> <S.Pill $active={domain.status === 'active'}>{domain.status === 'active' ? 'Active' : 'Pending'}</S.Pill></span>
              {editable && (
                <span>
                  {domain.status !== 'active' && <Button size="small" type="primary" loading={busy} onClick={() => call(axios.post(`${base}/verify`, {}, { headers }))}>Verify</Button>}
                  {' '}
                  <Button size="small" danger disabled={busy} onClick={() => window.confirm(`Remove ${domain.hostname}? Links on it stop working.`) && call(axios.delete(base, { headers }), 'Custom domain removed')}>Remove</Button>
                </span>
              )}
            </S.Item>
            {domain.status !== 'active' && (
              <S.Notice>
                Add this DNS record at your DNS provider, then click Verify (can take a few minutes):
                <S.Record><span>CNAME</span><code>{label}</code><span>→</span><code>{state.target}</code></S.Record>
                If your DNS is on Cloudflare, set the record to <b>DNS only</b> (grey cloud).
                {domain.lastError && <S.Error>{domain.lastError}</S.Error>}
              </S.Notice>
            )}
          </>
        ) : editable && (
          <S.Row>
            <Input placeholder="demos.acme.com" value={hostname} onChange={e => setHostname(e.target.value.trim())} />
            <Button type="primary" disabled={!hostname} loading={busy} onClick={() => call(axios.put(base, { hostname }, { headers })).then(() => setHostname(''))}>Add domain</Button>
          </S.Row>
        )}
      </CollapsibleSection>
    </S.Wrapper>
  )
}

const S = {
  Wrapper: styled.div`
    display: flex;
    flex-direction: column;
    align-items: stretch;
    text-align: left;
    padding: 20px;
    gap: 8px;
  `,
  Name: styled.h3`
    font-size: 16px;
    font-weight: 500;
    color: ${Colors.primaryText};
    margin: 0;
    font-family: ${Colors.fontFamily || 'inherit'};
  `,
  Desc: styled.p`
    font-size: 13px;
    color: #4b5563;
    margin: 0;
    line-height: 1.5;
  `,
  Notice: styled.div`
    padding: 8px 10px;
    border-radius: 8px;
    background: #f7f9fc;
    border: 1px solid #e8edf5;
    font-size: 12px;
    color: #444;
  `,
  Row: styled.div`
    display: flex;
    gap: 8px;
  `,
  Item: styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    font-size: 13px;
  `,
  Pill: styled.span`
    margin-left: 6px;
    padding: 1px 8px;
    border-radius: 10px;
    font-size: 11px;
    color: ${props => (props.$active ? '#1a7f37' : '#9a6700')};
    background: ${props => (props.$active ? '#dafbe1' : '#fff8c5')};
  `,
  Record: styled.div`
    display: flex;
    gap: 10px;
    margin: 8px 0;
    font-family: monospace;
  `,
  Error: styled.div`
    margin-top: 6px;
    color: #cf222e;
  `
}

export default CustomDomainSettings
