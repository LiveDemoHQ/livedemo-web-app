import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import { toast } from 'react-hot-toast'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import Switch from 'antd/es/switch'
import 'antd/es/button/style'
import 'antd/es/input/style'
import 'antd/es/switch/style'
import axios from '../../utils/axiosInstance'
import Colors from '../../constants/mainColors'
import { showErrorsForResponse } from '../../utils/helperFunctions'
import CollapsibleSection from './CollapsibleSection.js'

// Settings > Security: SAML SSO for the workspace (Growth). Okta / Entra ID / Google Workspace.
function SsoSettings({ workspaceId, token }) {
  const [sso, setSso] = useState(null)
  const [idp, setIdp] = useState({ idpSsoUrl: '', idpEntityId: '', idpCert: '' })
  const [domain, setDomain] = useState('')
  const [busy, setBusy] = useState(false)
  const headers = { Authorization: `Bearer ${token}` }
  const base = `workspaces/${workspaceId}/sso`

  function apply(data) {
    setSso(data)
    setIdp({ idpSsoUrl: data.idpSsoUrl, idpEntityId: data.idpEntityId, idpCert: data.idpCert })
  }

  function call(request, message) {
    setBusy(true)
    return request
      .then(res => {
        apply(res.data)
        if (message) toast.success(message)
      })
      .catch(showErrorsForResponse)
      .finally(() => setBusy(false))
  }

  useEffect(() => {
    axios.get(base, { headers }).then(res => apply(res.data)).catch(showErrorsForResponse)
  }, [workspaceId, token])

  if (!sso) return null
  const editable = sso.eligible && sso.isAdmin
  const copy = text => navigator.clipboard.writeText(text).then(() => toast.success('Copied'))

  return (
    <S.Wrapper>
      <CollapsibleSection
        header={<>
          <S.Name>Single sign-on (SAML)</S.Name>
          <S.Desc>Let your team sign in with Okta, Microsoft Entra ID or Google Workspace. New users from verified domains join this workspace on first login.</S.Desc>
        </>}
      >
        {!sso.eligible && <S.Notice>Available on the Growth plan.</S.Notice>}
        {sso.eligible && !sso.isAdmin && <S.Notice>Only the workspace admin can change SSO settings.</S.Notice>}

        <S.Section>1. Add LiveDemo as an app in your identity provider</S.Section>
        {[['ACS (reply) URL', sso.sp.acsUrl], ['Entity ID (audience)', sso.sp.entityId], ['Metadata URL', sso.sp.metadataUrl]].map(([label, value]) => (
          <S.Label key={label}>
            {label}
            <S.Row>
              <Input readOnly value={value} />
              <Button onClick={() => copy(value)}>Copy</Button>
            </S.Row>
          </S.Label>
        ))}
        <S.Hint>Name ID format: email address. Sign the assertion.</S.Hint>

        <S.Section>2. Paste your identity provider details</S.Section>
        <S.Label>
          IdP SSO URL
          <Input disabled={!editable} placeholder="https://acme.okta.com/app/.../sso/saml" value={idp.idpSsoUrl} onChange={e => setIdp({ ...idp, idpSsoUrl: e.target.value.trim() })} />
        </S.Label>
        <S.Label>
          IdP entity ID / issuer (optional)
          <Input disabled={!editable} value={idp.idpEntityId} onChange={e => setIdp({ ...idp, idpEntityId: e.target.value.trim() })} />
        </S.Label>
        <S.Label>
          X.509 signing certificate
          <Input.TextArea disabled={!editable} rows={4} placeholder="-----BEGIN CERTIFICATE-----" value={idp.idpCert} onChange={e => setIdp({ ...idp, idpCert: e.target.value })} />
        </S.Label>
        {editable && (
          <S.Actions>
            <Button loading={busy} onClick={() => call(axios.put(base, idp, { headers }), 'Identity provider saved')}>Save</Button>
          </S.Actions>
        )}

        <S.Section>3. Verify your email domains</S.Section>
        {sso.domains.map(name => (
          <S.Item key={name}>
            <span>{name} <S.Ok>verified</S.Ok></span>
            {editable && <Button size="small" danger onClick={() => call(axios.delete(`${base}/domains/${encodeURIComponent(name)}`, { headers }))}>Remove</Button>}
          </S.Item>
        ))}
        {sso.pendingDomain && (
          <S.Notice>
            Add this TXT record to <b>{sso.pendingDomain.name}</b>, then click Verify:
            <S.Row>
              <Input readOnly value={sso.pendingDomain.txtRecord} />
              <Button onClick={() => copy(sso.pendingDomain.txtRecord)}>Copy</Button>
              <Button type="primary" loading={busy} onClick={() => call(axios.post(`${base}/domains/verify`, {}, { headers }), 'Domain verified')}>Verify</Button>
            </S.Row>
          </S.Notice>
        )}
        {editable && (
          <S.Row>
            <Input placeholder="acme.com" value={domain} onChange={e => setDomain(e.target.value.trim())} />
            <Button disabled={!domain} loading={busy} onClick={() => call(axios.post(`${base}/domains`, { domain }, { headers })).then(() => setDomain(''))}>Add domain</Button>
          </S.Row>
        )}

        <S.Section>4. Turn it on</S.Section>
        <S.Item>
          <span>Enable SSO login</span>
          <Switch disabled={!editable} checked={sso.enabled} loading={busy} onChange={enabled => call(axios.put(base, { enabled }, { headers }))} />
        </S.Item>
        {sso.enabled && (
          <S.Hint>
            <a href={sso.sp.loginUrl} target="_blank" rel="noreferrer">Test login</a> in a new tab. A successful login unlocks enforcement.
          </S.Hint>
        )}
        <S.Item>
          <span>Require SSO for verified domains (you keep password login as the admin)</span>
          <Switch disabled={!editable || !sso.enabled || !sso.tested} checked={sso.enforced} loading={busy} onChange={enforced => call(axios.put(base, { enforced }, { headers }))} />
        </S.Item>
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
  Section: styled.div`
    margin-top: 10px;
    font-size: 13px;
    font-weight: 500;
    color: ${Colors.primaryText};
  `,
  Notice: styled.div`
    padding: 8px 10px;
    border-radius: 8px;
    background: #f7f9fc;
    border: 1px solid #e8edf5;
    font-size: 12px;
    color: #444;
  `,
  Label: styled.label`
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12px;
    color: #444;
  `,
  Row: styled.div`
    display: flex;
    gap: 8px;
    margin-top: 4px;
  `,
  Actions: styled.div`
    display: flex;
    justify-content: flex-end;
  `,
  Hint: styled.div`
    font-size: 12px;
    color: #5c6370;
  `,
  Item: styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    font-size: 13px;
  `,
  Ok: styled.span`
    margin-left: 6px;
    font-size: 11px;
    color: #1a7f37;
  `
}

export default SsoSettings
