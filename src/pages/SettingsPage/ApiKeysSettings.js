import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import { toast } from 'react-hot-toast'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import 'antd/es/button/style'
import 'antd/es/input/style'
import axios from '../../utils/axiosInstance'
import Colors from '../../constants/mainColors'
import ENV from '../../config.json'
import { showErrorsForResponse } from '../../utils/helperFunctions'
import CollapsibleSection from './CollapsibleSection.js'

// Settings > API & MCP: personal API keys (MCP server in Cursor / Claude Code, scripts)
// plus connected OAuth apps (Claude.ai, ChatGPT). Keys act as the signed-in user.
function ApiKeysSettings({ token }) {
  const [keys, setKeys] = useState([])
  const [name, setName] = useState('')
  const [created, setCreated] = useState(null)
  const [busy, setBusy] = useState(false)
  const headers = { Authorization: `Bearer ${token}` }
  const mcpUrl = ENV.MCP_URL || 'https://mcp.livedemo.ai/mcp'

  function load() {
    return axios.get('users/api-keys', { headers })
      .then(res => setKeys(res.data))
      .catch(showErrorsForResponse)
  }

  useEffect(() => {
    load()
  }, [token])

  function create() {
    setBusy(true)
    axios.post('users/api-keys', { name }, { headers })
      .then(res => {
        setCreated(res.data.key)
        setName('')
        return load()
      })
      .catch(showErrorsForResponse)
      .finally(() => setBusy(false))
  }

  function revoke(key) {
    if (!window.confirm(`Revoke "${key.name}"? Anything using it stops working.`)) return
    axios.delete(`users/api-keys/${key._id}`, { headers })
      .then(load)
      .catch(showErrorsForResponse)
  }

  function copy(text) {
    navigator.clipboard.writeText(text).then(() => toast.success('Copied'))
  }

  return (
    <S.Wrapper>
      <CollapsibleSection
        header={<>
          <S.Name>API keys &amp; MCP</S.Name>
          <S.Desc>
            Connect AI assistants to LiveDemo with the MCP server at <code>{mcpUrl}</code>.
            Claude.ai and ChatGPT sign in with OAuth; Cursor and Claude Code can use an API key as a Bearer token.
          </S.Desc>
        </>}
      >
        <S.Row>
          <Input placeholder="Key name, e.g. Cursor" value={name} maxLength={60} onChange={e => setName(e.target.value)} />
          <Button type="primary" loading={busy} disabled={!name.trim()} onClick={create}>Create key</Button>
        </S.Row>
        {created && (
          <S.Notice>
            Copy this key now, it won&apos;t be shown again:
            <S.Row>
              <Input readOnly value={created} />
              <Button onClick={() => copy(created)}>Copy</Button>
            </S.Row>
          </S.Notice>
        )}
        {keys.map(key => (
          <S.Item key={key._id}>
            <div>
              <S.ItemName>{key.name}</S.ItemName>
              <S.ItemMeta>
                {key.oauth ? 'Connected app (OAuth)' : <code>{key.prefix}</code>}
                {' · '}
                {key.lastUsedAt ? `last used ${new Date(key.lastUsedAt).toLocaleDateString()}` : 'never used'}
              </S.ItemMeta>
            </div>
            <Button danger size="small" onClick={() => revoke(key)}>{key.oauth ? 'Disconnect' : 'Revoke'}</Button>
          </S.Item>
        ))}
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
    gap: 10px;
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
    font-family: ${Colors.fontFamily || 'inherit'};
  `,
  Row: styled.div`
    display: flex;
    gap: 8px;
    margin-top: 4px;
  `,
  Notice: styled.div`
    padding: 8px 10px;
    border-radius: 8px;
    background: #f7f9fc;
    border: 1px solid #e8edf5;
    font-size: 12px;
    color: #444;
  `,
  Item: styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 0;
    border-top: 1px solid #f0f0f0;
  `,
  ItemName: styled.div`
    font-size: 14px;
    color: ${Colors.primaryText};
  `,
  ItemMeta: styled.div`
    font-size: 12px;
    color: #5c6370;
  `
}

export default ApiKeysSettings
