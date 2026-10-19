import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import { toast } from 'react-hot-toast'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import Radio from 'antd/es/radio'
import Select from 'antd/es/select'
import 'antd/es/button/style'
import 'antd/es/input/style'
import 'antd/es/radio/style'
import 'antd/es/select/style'
import axios from '../../utils/axiosInstance'
import Colors from '../../constants/mainColors'
import { showErrorsForResponse } from '../../utils/helperFunctions'
import CollapsibleSection from './CollapsibleSection.js'

// Settings > Email communications: who sends visitor emails (AI Demo Agent session summaries).
// Each agent still opts in under its own Settings tab.
const MODE_OPTIONS = [
  { value: 'disabled', label: 'Disabled' },
  { value: 'livedemo', label: 'LiveDemo email' },
  { value: 'smtp', label: 'Your SMTP server' }
]
const PORT_OPTIONS = [587, 465, 2525, 25].map(port => ({ value: port, label: String(port) }))

function EmailSendingSettings({ workspaceId, token }) {
  const [settings, setSettings] = useState(null)
  const [mode, setMode] = useState('disabled')
  const [smtp, setSmtp] = useState({})
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const headers = { headers: { Authorization: `Bearer ${token}` } }
  const base = `workspaces/${workspaceId}/email-settings`

  function apply(data) {
    setSettings(data)
    setMode(data.mode)
    setSmtp(data.smtp)
    setPassword('')
  }

  useEffect(() => {
    if (workspaceId) axios.get(base, headers).then(res => apply(res.data)).catch(showErrorsForResponse)
  }, [workspaceId])

  const setField = field => e => setSmtp({ ...smtp, [field]: e && e.target ? e.target.value : e })
  const dirty = settings && (mode !== settings.mode || (mode === 'smtp' && (password || JSON.stringify(smtp) !== JSON.stringify(settings.smtp))))

  function save() {
    setSaving(true)
    return axios.put(base, { mode, smtp: { ...smtp, password } }, headers)
      .then((res) => {
        apply(res.data)
        toast.success('Email settings saved')
      })
      .catch((err) => {
        showErrorsForResponse(err)
        throw err
      })
      .finally(() => setSaving(false))
  }

  function sendTest() {
    setTesting(true)
    const ready = dirty ? save() : Promise.resolve()
    ready
      .then(() => axios.post(`${base}/test`, {}, headers)
        .then(res => toast.success(`Test email sent to ${res.data.to}`))
        .catch(showErrorsForResponse))
      .catch(() => {})
      .finally(() => setTesting(false))
  }

  if (!settings) return null

  return (
    <S.Wrapper>
      <CollapsibleSection
        header={<>
          <S.Name>Session summary emails</S.Name>
          <S.Desc>
            Lets AI Demo Agents email visitors a summary of their conversation, with an unsubscribe link.
            Turn it on per agent under the agent&apos;s Settings tab.
          </S.Desc>
        </>}
      >
        <Radio.Group
          optionType="button"
          buttonStyle="solid"
          options={MODE_OPTIONS}
          value={mode}
          onChange={e => setMode(e.target.value)}
          style={{ marginTop: 14 }}
        />

        {mode === 'disabled' && <S.Hint>No summary emails are sent from this workspace.</S.Hint>}
        {mode === 'livedemo' && <S.Hint>Sent from {settings.livedemoFrom} as &quot;Agent name via LiveDemo&quot;. Nothing to set up.</S.Hint>}
        {mode === 'smtp' && (
          <S.Form>
            <S.Hint>Sent from your own address through your mail provider (Google Workspace, Microsoft 365, SendGrid, Postmark…).</S.Hint>
            <S.Row>
              <S.Field style={{ flex: 1 }}>
                <label htmlFor="smtp-host">SMTP host</label>
                <Input id="smtp-host" placeholder="smtp.example.com" value={smtp.host} onChange={setField('host')} />
              </S.Field>
              <S.Field style={{ width: 96 }}>
                <label htmlFor="smtp-port">Port</label>
                <Select id="smtp-port" value={smtp.port} options={PORT_OPTIONS} onChange={setField('port')} />
              </S.Field>
            </S.Row>
            <S.Row>
              <S.Field style={{ flex: 1 }}>
                <label htmlFor="smtp-user">Username</label>
                <Input id="smtp-user" autoComplete="off" value={smtp.user} onChange={setField('user')} />
              </S.Field>
              <S.Field style={{ flex: 1 }}>
                <label htmlFor="smtp-pass">Password</label>
                <Input.Password
                  id="smtp-pass"
                  autoComplete="new-password"
                  placeholder={smtp.hasPassword ? 'Saved, leave blank to keep' : ''}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
              </S.Field>
            </S.Row>
            <S.Row>
              <S.Field style={{ flex: 1 }}>
                <label htmlFor="smtp-from-email">From email</label>
                <Input id="smtp-from-email" placeholder="sales@yourcompany.com" value={smtp.fromEmail} onChange={setField('fromEmail')} />
              </S.Field>
              <S.Field style={{ flex: 1 }}>
                <label htmlFor="smtp-from-name">From name</label>
                <Input id="smtp-from-name" placeholder="Agent name" maxLength={60} value={smtp.fromName} onChange={setField('fromName')} />
              </S.Field>
            </S.Row>
            <S.Field>
              <label htmlFor="smtp-reply-to">Reply-to (optional)</label>
              <Input id="smtp-reply-to" placeholder="team@yourcompany.com" value={smtp.replyTo} onChange={setField('replyTo')} />
            </S.Field>
          </S.Form>
        )}

        <S.Buttons>
          {mode !== 'disabled' && <Button loading={testing} onClick={sendTest}>Send test email</Button>}
          <Button type="primary" disabled={!dirty} loading={saving} onClick={() => save().catch(() => {})}>Save</Button>
        </S.Buttons>
      </CollapsibleSection>
    </S.Wrapper>
  )
}

const S = {
  // Same box model as WebhooksSettings
  Wrapper: styled.div`
    display: flex;
    flex-direction: column;
    align-items: stretch;
    text-align: left;
    padding: 20px;
  `,
  Name: styled.h3`
    font-size: 16px;
    font-weight: 500;
    color: ${Colors.primaryText};
    margin: 0 0 8px 0;
    font-family: ${Colors.fontFamily || 'inherit'};
  `,
  Desc: styled.p`
    font-size: 13px;
    color: #4b5563;
    margin: 0;
    line-height: 1.5;
    font-family: ${Colors.fontFamily || 'inherit'};
  `,
  Hint: styled.div`
    margin-top: 10px;
    font-size: 12px;
    color: #4b5563;
    line-height: 1.5;
  `,
  Form: styled.div`
    display: flex;
    flex-direction: column;
    gap: 10px;
  `,
  Row: styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  `,
  Field: styled.div`
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;

    label {
      font-size: 12px;
      font-weight: 500;
      color: #444;
    }
  `,
  Buttons: styled.div`
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 14px;
  `
}

export default EmailSendingSettings
