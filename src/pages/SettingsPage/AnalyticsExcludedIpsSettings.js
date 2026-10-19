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

// Settings > Analytics: visits from these IPs get no analytics session or recording (demos and AI agents).
function AnalyticsExcludedIpsSettings({ workspace, isAdmin, token, onSaved }) {
  const savedText = (workspace.analyticsExcludedIps || []).join('\n')
  const [text, setText] = useState(savedText)
  const [busy, setBusy] = useState(false)

  useEffect(() => setText(savedText), [savedText])

  function save() {
    setBusy(true)
    const ips = text.split(/[\s,]+/).filter(Boolean)
    axios.patch(`workspaces/${workspace._id}`, { analyticsExcludedIps: ips }, { headers: { Authorization: `Bearer ${token}` } })
      .then(() => onSaved())
      .then(() => toast.success('Excluded IPs saved'))
      .catch(showErrorsForResponse)
      .finally(() => setBusy(false))
  }

  return (
    <S.Wrapper>
      <CollapsibleSection
        header={<>
          <S.Name>Excluded IP addresses</S.Name>
          <S.Desc>Visits from these IPs are not recorded in analytics, e.g. your team&apos;s office. One IP per line. Leave empty to record everyone.</S.Desc>
        </>}
      >
        {!isAdmin && <S.Notice>Only the workspace admin can change this list.</S.Notice>}
        <S.Form>
          <Input.TextArea
            aria-label="Excluded IP addresses"
            placeholder={'203.0.113.7\n2001:db8::1'}
            autoSize={{ minRows: 3, maxRows: 10 }}
            value={text}
            disabled={!isAdmin}
            onChange={e => setText(e.target.value)}
          />
          {isAdmin && (
            <Button type="primary" loading={busy} disabled={text === savedText} onClick={save}>Save</Button>
          )}
        </S.Form>
      </CollapsibleSection>
    </S.Wrapper>
  )
}

const S = {
  // Same box model as ProviderKeysSettings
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
  Notice: styled.div`
    margin-top: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    background: #f7f9fc;
    border: 1px solid #e8edf5;
    font-size: 12px;
    color: #444;
  `,
  Form: styled.div`
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    margin-top: 14px;
  `
}

export default AnalyticsExcludedIpsSettings
