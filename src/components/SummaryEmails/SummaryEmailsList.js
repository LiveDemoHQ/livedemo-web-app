import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import axios from 'axios'
import moment from 'moment'
import Modal from 'antd/es/modal'
import Tag from 'antd/es/tag'
import 'antd/es/modal/style'
import 'antd/es/tag/style'

import ENV from '../../config'

// Summary emails sent to agent visitors; click a row to see exactly what was sent.
// query: { agentId } | { sessionId } | { leadId }
export function EmailPreviewModal({ email, onClose }) {
  return (
    <Modal
      open={!!email}
      title={email ? email.subject || '(no subject)' : ''}
      footer={null}
      width={680}
      destroyOnHidden
      onCancel={onClose}
    >
      {email && (
        <React.Fragment>
          <S.Meta>
            To {email.to}
            {email.createdAt ? ` · ${moment(email.createdAt).format('lll')}` : ''}
            {email.status === 'failed' && <Tag color="red" style={{ marginLeft: 8 }}>failed: {email.error || 'unknown'}</Tag>}
            {email.unsubscribedAt && <Tag style={{ marginLeft: 8 }}>unsubscribed</Tag>}
          </S.Meta>
          <S.Frame title="Email preview" sandbox="" srcDoc={email.html} />
        </React.Fragment>
      )}
    </Modal>
  )
}

function SummaryEmailsList({ workspaceId, token, query, emptyText = 'No summary emails sent yet.' }) {
  const [emails, setEmails] = useState(null)
  const [open, setOpen] = useState(null)
  const queryKey = JSON.stringify(query)

  useEffect(() => {
    if (!workspaceId) return
    setEmails(null)
    axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/agent-emails`, {
      params: query,
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => setEmails(res.data))
      .catch(() => setEmails([]))
  }, [workspaceId, token, queryKey])

  if (!emails) return <S.Muted>Loading…</S.Muted>
  if (!emails.length) return <S.Muted>{emptyText}</S.Muted>

  return (
    <S.List>
      {emails.map((email) => (
        <S.Row key={email._id} type="button" onClick={() => setOpen(email)}>
          <S.Main>
            <S.Subject>{email.subject || '(no subject)'}</S.Subject>
            <S.Muted>{email.to}</S.Muted>
          </S.Main>
          {email.status === 'failed' && <Tag color="red">failed</Tag>}
          {email.unsubscribedAt && <Tag>unsubscribed</Tag>}
          <S.Muted>{moment(email.createdAt).fromNow()}</S.Muted>
        </S.Row>
      ))}
      <EmailPreviewModal email={open} onClose={() => setOpen(null)} />
    </S.List>
  )
}

const S = {
  List: styled.div`
    display: flex;
    flex-direction: column;
    gap: 2px;
  `,
  Row: styled.button`
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 8px 10px;
    border: 0;
    border-radius: 8px;
    background: none;
    font: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;

    &:hover, &:focus-visible {
      background: var(--ld-surface, #f3f4f6);
    }
  `,
  Main: styled.div`
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
  `,
  Subject: styled.span`
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--ld-text, #111827);
  `,
  Muted: styled.span`
    color: var(--ld-text-muted, #9ca3af);
    font-size: 12px;
  `,
  Meta: styled.div`
    margin-bottom: 10px;
    font-size: 13px;
    color: #6b7280;
  `,
  Frame: styled.iframe`
    width: 100%;
    height: 520px;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background: #f6f7f9;
  `,
}

export default SummaryEmailsList
