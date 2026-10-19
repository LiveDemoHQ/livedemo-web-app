import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styled from 'styled-components'
import axios from 'axios'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import Select from 'antd/es/select'
import Switch from 'antd/es/switch'
import 'antd/es/button/style'
import 'antd/es/input/style'
import 'antd/es/select/style'
import 'antd/es/switch/style'
import { toast } from 'react-hot-toast'

import * as ENV from '../../../../config.json'
import { showErrorsForResponse } from '../../../../utils/helperFunctions'
import SummaryEmailsList, { EmailPreviewModal } from '../../../../components/SummaryEmails/SummaryEmailsList'

const IDLE_OPTIONS = Array.from({ length: 12 }, (_, i) => ({ value: (i + 1) * 5, label: `${(i + 1) * 5} minutes` }))

// Settings tab: when the session summary is written, and the optional summary email to the visitor
function SummarySettings({ agent, workspaceId, token, base, onSave }) {
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } }
  const settings = agent.summaryEmail || {}
  const [subject, setSubject] = useState(settings.subject || '')
  const [body, setBody] = useState(settings.body || '')
  const [placeholders, setPlaceholders] = useState([])
  const [preview, setPreview] = useState(null)
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(null)

  const renderPreview = (draft) => axios.post(`${base}/summary-email/preview`, draft, authHeaders).then(res => res.data)

  useEffect(() => {
    axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/email-settings`, authHeaders)
      .then(res => setSending(res.data))
      .catch(() => {})
  }, [workspaceId])

  // Start editing from the default template when none is saved yet
  useEffect(() => {
    if (!settings.enabled) return
    renderPreview({}).then((data) => {
      setPlaceholders(data.placeholders || [])
      setSubject(current => current || data.defaultSubject)
      setBody(current => current || data.defaultBody)
    }).catch(() => {})
  }, [settings.enabled])

  function save() {
    setSaving(true)
    onSave({ summaryEmail: { enabled: !!settings.enabled, subject, body } })
      .then(() => toast.success('Summary email saved'))
      .catch(() => {})
      .then(() => setSaving(false))
  }

  return (
    <S.Section>
      <S.SectionTitle htmlFor="agent-summary-idle">Session summary</S.SectionTitle>
      <S.Muted>Written once the visitor has been idle for</S.Muted>
      <Select
        id="agent-summary-idle"
        value={agent.summaryIdleMinutes || 5}
        options={IDLE_OPTIONS}
        onChange={(summaryIdleMinutes) => onSave({ summaryIdleMinutes }).then(() => toast.success('Summary timing saved'))}
      />

      <S.SwitchRow>
        <Switch
          id="agent-summary-email"
          checked={!!settings.enabled}
          onChange={(enabled) => onSave({ summaryEmail: { ...settings, enabled } })
            .then(() => toast.success(enabled ? 'Summary emails on' : 'Summary emails off'))}
        />
        <label htmlFor="agent-summary-email">Email the summary to the visitor when an email was captured</label>
      </S.SwitchRow>

      {settings.enabled && (
        <React.Fragment>
          {sending && sending.mode === 'disabled' && (
            <S.Warning>
              Summary emails are disabled for this workspace. Enable them in <Link to="/settings">Settings → Email communications</Link>.
            </S.Warning>
          )}
          {sending && sending.mode === 'livedemo' && (
            <S.Muted>Sent from {sending.livedemoFrom} as "{agent.name || 'Agent'} via LiveDemo", with an unsubscribe link.</S.Muted>
          )}
          {sending && sending.mode === 'smtp' && (
            <S.Muted>Sent from {sending.smtp.fromEmail} through your SMTP server, with an unsubscribe link.</S.Muted>
          )}
          <S.Label as="span">Subject</S.Label>
          <Input value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
          <S.Label as="span">Body</S.Label>
          <Input.TextArea value={body} maxLength={5000} autoSize={{ minRows: 8, maxRows: 18 }} onChange={(e) => setBody(e.target.value)} />
          {placeholders.length > 0 && (
            <S.Muted>
              Placeholders: {placeholders.map(p => `{{${p}}}`).join(' ')}. A line is skipped when its placeholders are empty.
            </S.Muted>
          )}
          <S.Actions>
            <Button onClick={() => renderPreview({ subject, body })
              .then(data => setPreview({ ...data, to: 'alex@example.com' }))
              .catch(showErrorsForResponse)}
            >
              Preview
            </Button>
            <Button type="primary" loading={saving} onClick={save}>Save template</Button>
          </S.Actions>
        </React.Fragment>
      )}

      <S.Label as="h4">Sent summary emails</S.Label>
      <SummaryEmailsList workspaceId={workspaceId} token={token} query={{ agentId: agent._id }} />
      <EmailPreviewModal email={preview} onClose={() => setPreview(null)} />
    </S.Section>
  )
}

const S = {
  Section: styled.div`
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-bottom: 12px;
    margin-bottom: 4px;
    border-bottom: 1px solid var(--ld-border, #f0f0f0);
  `,
  SectionTitle: styled.label`
    margin: 16px 0 6px;
    font-size: 16px;
    font-weight: 700;
    color: var(--ld-text, #111827);
  `,
  Label: styled.label`
    margin: 12px 0 4px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ld-text, #374151);
  `,
  Muted: styled.span`
    color: var(--ld-text-muted, #5c6370);
    font-size: 12px;
  `,
  Warning: styled.div`
    padding: 8px 10px;
    border-radius: 8px;
    background: #fff7e6;
    color: #ad6800;
    font-size: 12px;
  `,
  SwitchRow: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
    font-size: 13px;
    color: var(--ld-text, #374151);
  `,
  Actions: styled.div`
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 8px;
  `,
}

export default SummarySettings
