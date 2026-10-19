import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import { toast } from 'react-hot-toast'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import Modal from 'antd/es/modal'
import Select from 'antd/es/select'
import Switch from 'antd/es/switch'
import Tag from 'antd/es/tag'
import 'antd/es/button/style'
import 'antd/es/input/style'
import 'antd/es/modal/style'
import 'antd/es/select/style'
import 'antd/es/switch/style'
import 'antd/es/tag/style'
import { ApiOutlined, LineChartOutlined, SlackOutlined } from '@ant-design/icons'
import axios from '../../utils/axiosInstance'
import Colors from '../../constants/mainColors'
import { showErrorsForResponse } from '../../utils/helperFunctions'

// Settings > Integrations: outbound webhooks (signed JSON), Slack incoming webhooks and server-side
// GA4 / Segment for AI Demo Agent and demo events. The signing secret is only shown once, right after creation.
const EVENT_OPTIONS = [
  { value: 'lead.created', label: 'Lead created' },
  { value: 'lead.qualified', label: 'Lead qualified' },
  { value: 'session.ended', label: 'Conversation ended' },
  { value: 'meeting.booked', label: 'Meeting booked' },
  { value: 'recap.viewed', label: 'Recap forwarded' },
  { value: 'demo.viewed', label: 'Demo viewed' },
  { value: 'demo.completed', label: 'Demo completed' },
  { value: 'demo.lead', label: 'Demo form lead' }
]

const KIND_LABELS = { webhook: 'Webhook', slack: 'Slack', ga4: 'GA4', segment: 'Segment' }
const KIND_COLORS = { webhook: 'blue', slack: 'purple', ga4: 'orange', segment: 'green' }
const MODAL_TITLES = {
  webhook: 'Add webhook',
  slack: 'Add Slack channel',
  ga4: 'Add Google Analytics 4 (server-side)',
  segment: 'Add Segment (server-side)'
}

function WebhooksSettings({ workspaceId, token, canUseAnalytics }) {
  const [hooks, setHooks] = useState(null)
  const [adding, setAdding] = useState(null) // 'webhook' | 'slack' | 'ga4' | 'segment'
  const [url, setUrl] = useState('')
  const [measurementId, setMeasurementId] = useState('')
  const [apiSecret, setApiSecret] = useState('')
  const [writeKey, setWriteKey] = useState('')
  const [events, setEvents] = useState(EVENT_OPTIONS.map(e => e.value))
  const [saving, setSaving] = useState(false)
  const headers = { headers: { Authorization: `Bearer ${token}` } }
  const base = `workspaces/${workspaceId}/webhooks`

  function load() {
    return axios.get(base, headers).then(res => setHooks(res.data)).catch((err) => {
      setHooks([])
      showErrorsForResponse(err)
    })
  }

  useEffect(() => {
    if (workspaceId) load()
  }, [workspaceId])

  function create() {
    setSaving(true)
    axios.post(base, { kind: adding, url, measurementId, apiSecret, writeKey, events }, headers)
      .then((res) => {
        setAdding(null)
        setUrl('')
        setApiSecret('')
        setWriteKey('')
        if (res.data.secret) {

          Modal.info({
            title: 'Webhook created',
            content: (
              <div>
                <p>Copy the signing secret now. It will not be shown again.</p>
                <S.Code>{res.data.secret}</S.Code>
              </div>
            )
          })
        } else {

          toast.success(`${KIND_LABELS[adding]} connected`)
        }
        return load()
      })
      .catch(showErrorsForResponse)
      .then(() => setSaving(false))
  }

  function isReady() {
    if (adding === 'ga4') return !!(measurementId && apiSecret)
    if (adding === 'segment') return !!writeKey
    return !!url.trim()
  }

  function patch(hook, updates) {
    return axios.patch(`${base}/${hook._id}`, updates, headers).then(load).catch(showErrorsForResponse)
  }

  function remove(hook) {
    if (!window.confirm('Delete this webhook?')) return
    axios.delete(`${base}/${hook._id}`, headers).then(load).catch(showErrorsForResponse)
  }

  function test(hook) {
    axios.post(`${base}/${hook._id}/test`, {}, headers)
      .then((res) => {
        if (res.data.ok) toast.success(`Delivered (HTTP ${res.data.status})`)
        else toast.error(`Failed: ${res.data.error}`)
        return load()
      })
      .catch(showErrorsForResponse)
  }

  return (
    <S.Wrapper>
      <S.Name>Webhooks, Slack &amp; server-side analytics</S.Name>
      <S.Desc>Send AI Demo Agent leads, qualified visitors, bookings, conversation summaries and demo views to your CRM, Zapier, a Slack channel, or server-side to GA4 / Segment (not blocked by ad blockers).</S.Desc>
      <S.Buttons>
        <Button icon={<SlackOutlined />} onClick={() => setAdding('slack')}>Add Slack</Button>
        <Button icon={<ApiOutlined />} onClick={() => setAdding('webhook')}>Add webhook</Button>
        <Button icon={<LineChartOutlined />} disabled={!canUseAnalytics} title={canUseAnalytics ? '' : 'Growth plan'} onClick={() => setAdding('ga4')}>Add GA4</Button>
        <Button icon={<LineChartOutlined />} disabled={!canUseAnalytics} title={canUseAnalytics ? '' : 'Growth plan'} onClick={() => setAdding('segment')}>Add Segment</Button>
      </S.Buttons>

      {(hooks || []).length > 0 && (
        <S.List>
          {hooks.map(hook => (
            <S.Hook key={hook._id} $off={!hook.enabled}>
              <S.HookTop>
                <Tag color={KIND_COLORS[hook.kind]}>{KIND_LABELS[hook.kind]}</Tag>
                <S.Url title={hook.url}>{hook.url}</S.Url>
                <Switch size="small" checked={hook.enabled} onChange={enabled => patch(hook, { enabled })} aria-label="Enabled" />
              </S.HookTop>
              <S.Meta>
                {hook.events.length === EVENT_OPTIONS.length ? 'All events' : hook.events.join(', ')}
              </S.Meta>
              <S.HookBottom>
                <S.Status $error={!!hook.lastError}>
                  {hook.lastError
                    ? hook.lastError
                    : hook.lastDeliveredAt
                      ? `Delivered ${new Date(hook.lastDeliveredAt).toLocaleString()} · HTTP ${hook.lastStatus}`
                      : 'No deliveries yet'}
                </S.Status>
                <S.Actions>
                  <Button size="small" type="link" onClick={() => test(hook)}>Send test</Button>
                  <Button size="small" type="link" danger onClick={() => remove(hook)}>Delete</Button>
                </S.Actions>
              </S.HookBottom>
            </S.Hook>
          ))}
        </S.List>
      )}

      <Modal
        open={!!adding}
        title={MODAL_TITLES[adding]}
        onCancel={() => setAdding(null)}
        onOk={create}
        okText="Save"
        okButtonProps={{ loading: saving, disabled: !isReady() || !events.length }}
      >
        <S.Form>
          {adding === 'slack' && (
            <S.Steps>
              <li>
                Go to <a href="https://api.slack.com/apps" target="_blank" rel="noopener noreferrer">api.slack.com/apps</a> → <b>Create New App</b> → <b>From scratch</b>, and pick your workspace.
              </li>
              <li>Open <b>Incoming Webhooks</b> and turn it on.</li>
              <li>Click <b>Add New Webhook to Workspace</b>, pick a channel, then copy the <code>https://hooks.slack.com/services/…</code> URL.</li>
              <li>Paste the URL below, choose which events to send, and save.</li>
            </S.Steps>
          )}
          {adding === 'ga4' && (
            <React.Fragment>
              <S.Hint>In GA4 go to <b>Admin → Data streams → your web stream → Measurement Protocol API secrets</b> and create a secret. Events arrive as <code>livedemo_lead_created</code>, <code>livedemo_demo_viewed</code>, … with ids only (no emails).</S.Hint>
              <Input placeholder="Measurement ID, e.g. G-XXXXXXXXXX" value={measurementId} onChange={e => setMeasurementId(e.target.value.trim())} />
              <Input.Password placeholder="Measurement Protocol API secret" value={apiSecret} onChange={e => setApiSecret(e.target.value.trim())} />
            </React.Fragment>
          )}
          {adding === 'segment' && (
            <React.Fragment>
              <S.Hint>Use the write key of a Segment <b>HTTP API</b> or <b>Node.js</b> source. Events arrive as <code>livedemo_*</code> track calls with ids only (no emails).</S.Hint>
              <Input.Password placeholder="Segment write key" value={writeKey} onChange={e => setWriteKey(e.target.value.trim())} />
            </React.Fragment>
          )}
          {(adding === 'webhook' || adding === 'slack') && (
            <Input
              placeholder={adding === 'slack' ? 'https://hooks.slack.com/services/…' : 'https://example.com/livedemo-webhook'}
              value={url}
              onChange={e => setUrl(e.target.value)}
            />
          )}
          {adding === 'webhook' && (
            <S.Hint>We POST JSON with an X-LiveDemo-Signature header (HMAC-SHA256 of timestamp.body). Failed deliveries are retried 5 times.</S.Hint>
          )}
          <Select mode="multiple" value={events} options={EVENT_OPTIONS} onChange={setEvents} />
        </S.Form>
      </Modal>
    </S.Wrapper>
  )
}

const S = {
  // Same box model as SettingsPage F.IntegrationItem (the HubSpot row above)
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
  Buttons: styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
  `,
  List: styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 16px;
  `,
  Hook: styled.div`
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 12px 14px;
    background: var(--ld-surface, #fff);
    border: 1px solid #e8edf5;
    border-radius: 10px;
    opacity: ${p => (p.$off ? 0.6 : 1)};
  `,
  HookTop: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;

    .ant-tag {
      margin: 0;
    }
  `,
  Url: styled.div`
    flex: 1;
    min-width: 0;
    font-size: 13px;
    color: ${Colors.primaryText};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  `,
  Meta: styled.div`
    font-size: 12px;
    color: #4b5563;
  `,
  HookBottom: styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  `,
  Status: styled.div`
    min-width: 0;
    font-size: 12px;
    color: ${p => (p.$error ? '#dc2626' : '#5c6370')};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  `,
  Actions: styled.div`
    display: flex;
    flex-shrink: 0;

    .ant-btn {
      padding: 0 6px;
    }
  `,
  Form: styled.div`
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 12px;
  `,
  Hint: styled.div`
    font-size: 12px;
    color: #4b5563;
    line-height: 1.5;
  `,
  Steps: styled.ol`
    margin: 0;
    padding: 12px 14px 12px 32px;
    background: #f7f9fc;
    border: 1px solid #e8edf5;
    border-radius: 8px;
    font-size: 13px;
    color: #444;
    line-height: 1.6;

    li + li {
      margin-top: 4px;
    }

    code {
      padding: 1px 4px;
      background: #eef1f6;
      border-radius: 4px;
      font-size: 12px;
      word-break: break-all;
    }
  `,
  Code: styled.pre`
    padding: 8px;
    background: #f3f4f6;
    border-radius: 6px;
    white-space: pre-wrap;
    word-break: break-all;
    user-select: all;
  `
}

export default WebhooksSettings
