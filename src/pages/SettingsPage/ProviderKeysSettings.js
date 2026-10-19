import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import { toast } from 'react-hot-toast'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import Tag from 'antd/es/tag'
import 'antd/es/button/style'
import 'antd/es/input/style'
import 'antd/es/tag/style'
import axios from '../../utils/axiosInstance'
import Colors from '../../constants/mainColors'
import { showErrorsForResponse } from '../../utils/helperFunctions'
import CollapsibleSection from './CollapsibleSection.js'

// Settings > Integrations: Growth workspaces can use their own Anam / LemonSlice API keys for avatars.
// Keys are write-only: the API only says whether one is saved.
const PROVIDERS = [
  { id: 'anam', name: 'Anam', hint: 'lab.anam.ai → API keys' },
  { id: 'lemonslice', name: 'LemonSlice', hint: 'lemonslice.com → Settings → API keys' }
]

function ProviderKeysSettings({ workspaceId, token }) {
  const [status, setStatus] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [busy, setBusy] = useState(null)
  const headers = { headers: { Authorization: `Bearer ${token}` } }
  const base = `workspaces/${workspaceId}/provider-keys`

  useEffect(() => {
    if (workspaceId) axios.get(base, headers).then(res => setStatus(res.data)).catch(() => setStatus(null))
  }, [workspaceId])

  function run(provider, request, message) {
    setBusy(provider)
    request()
      .then((res) => {
        setStatus(res.data)
        setDrafts({ ...drafts, [provider]: '' })
        toast.success(message)
      })
      .catch(showErrorsForResponse)
      .finally(() => setBusy(null))
  }

  const save = provider => run(provider, () => axios.put(`${base}/${provider}`, { apiKey: drafts[provider] }, headers), 'API key saved')
  const remove = (provider) => {
    if (!window.confirm('Remove this API key? Avatars will use LiveDemo\'s key again.')) return
    run(provider, () => axios.delete(`${base}/${provider}`, headers), 'API key removed')
  }

  if (!status) return null
  const editable = status.eligible && status.isAdmin

  return (
    <S.Wrapper>
      <CollapsibleSection
        header={<>
          <S.Name>Avatar API keys</S.Name>
          <S.Desc>Use your own Anam and LemonSlice accounts for AI Demo Agent avatars. Avatar sessions are then billed to you.</S.Desc>
        </>}
      >
        {!status.eligible && <S.Notice>Available on the Growth plan.</S.Notice>}
        {status.eligible && !status.isAdmin && <S.Notice>Only the workspace admin can change these keys.</S.Notice>}

        <S.List>
          {PROVIDERS.map(({ id, name, hint }) => {
            const key = status.keys[id] || {}
            return (
              <S.Item key={id}>
                <S.ItemTop>
                  <S.Provider>{name}</S.Provider>
                  {key.saved
                    ? <Tag color="green">Saved {key.updatedAt ? new Date(key.updatedAt).toLocaleDateString() : ''}</Tag>
                    : <Tag>Using LiveDemo&apos;s key</Tag>}
                  {key.saved && status.isAdmin && (
                    <Button size="small" type="link" danger disabled={busy === id} onClick={() => remove(id)}>Remove</Button>
                  )}
                </S.ItemTop>
                {editable && (
                  <S.ItemForm>
                    <Input.Password
                      aria-label={`${name} API key`}
                      autoComplete="new-password"
                      placeholder={key.saved ? 'Paste a new key to replace the saved one' : `Paste your ${name} API key`}
                      value={drafts[id] || ''}
                      onChange={e => setDrafts({ ...drafts, [id]: e.target.value })}
                      visibilityToggle={false}
                    />
                    <Button type="primary" loading={busy === id} disabled={!(drafts[id] || '').trim()} onClick={() => save(id)}>Save</Button>
                  </S.ItemForm>
                )}
                {editable && <S.Hint>Find it at {hint}. Saved keys can&apos;t be viewed again.</S.Hint>}
              </S.Item>
            )
          })}
        </S.List>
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
  Notice: styled.div`
    margin-top: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    background: #f7f9fc;
    border: 1px solid #e8edf5;
    font-size: 12px;
    color: #444;
  `,
  List: styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 14px;
  `,
  Item: styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 14px;
    background: var(--ld-surface, #fff);
    border: 1px solid #e8edf5;
    border-radius: 10px;
  `,
  ItemTop: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;

    .ant-tag {
      margin: 0;
    }
  `,
  Provider: styled.div`
    flex: 1;
    font-size: 14px;
    font-weight: 500;
    color: ${Colors.primaryText};
  `,
  ItemForm: styled.div`
    display: flex;
    gap: 8px;
  `,
  Hint: styled.div`
    font-size: 12px;
    color: #5c6370;
  `
}

export default ProviderKeysSettings
