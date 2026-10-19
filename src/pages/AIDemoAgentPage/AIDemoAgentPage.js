import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { connect } from 'react-redux'
import styled from 'styled-components'
import axios from 'axios'
import moment from 'moment'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import Modal from 'antd/es/modal'
import Select from 'antd/es/select'
import Switch from 'antd/es/switch'
import Tabs from 'antd/es/tabs'
import 'antd/es/button/style'
import 'antd/es/input/style'
import 'antd/es/modal/style'
import 'antd/es/select/style'
import 'antd/es/switch/style'
import 'antd/es/tabs/style'
import { UndoOutlined, RedoOutlined, ShareAltOutlined, ExportOutlined } from '@ant-design/icons'
import { toast } from 'react-hot-toast'
import Tippy from '@tippyjs/react'
import 'tippy.js/dist/tippy.css'
import 'tippy.js/animations/scale.css'

import * as ENV from '../../config.json'
import AgentShareDropdown from '../../components/ShareDropdown/AgentShareDropdown'
import mainColors from '../../constants/mainColors'
import Spinner from '../../components/Spinner/Spinner'
import { showErrorsForResponse } from '../../utils/helperFunctions'
import KnowledgeTab from './components/KnowledgeTab/KnowledgeTab'
import DemosTab from './components/DemosTab/DemosTab'
import PersonaTab from './components/PersonaTab/PersonaTab'
import SummarySettings from './components/SummarySettings/SummarySettings'
import AgentSessionLayout from '../../agentInjectScript/AgentSessionLayout'
import { AGENT_THEME_OPTIONS } from '../../agentInjectScript/agentThemes'

// AI Demo Agent editor (§5). Same chrome idea as StoryDemoPage (header + left
// tabs + right live preview) but a new, small page: no Redux tree, no
// WalkthroughComponent — the right pane is the shared AgentSessionLayout in
// editor mode.

// Only the GET returns embed.lastSeen ("Installed on"); write responses would wipe it
const withLastSeen = updated => prev => ({ ...updated, embed: { ...updated.embed, lastSeen: prev?.embed?.lastSeen } })

function AIDemoAgentPage({ authData }) {
  const { workspaceId, agentId } = useParams()
  const token = authData.token
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } }
  const base = `${ENV.STORIES_API}/workspaces/${workspaceId}/agents/${agentId}`

  const [agent, setAgent] = useState(null)
  const [sources, setSources] = useState([])
  const [stories, setStories] = useState([])
  const [voices, setVoices] = useState([])
  const [avatars, setAvatars] = useState(null)
  const [lemonsliceAvatars, setLemonsliceAvatars] = useState(null)
  const [anamVoices, setAnamVoices] = useState(null)
  const [history, setHistory] = useState({ revisions: [], canUndo: false, canRedo: false })
  const [sessionId, setSessionId] = useState(null)
  const [name, setName] = useState('')
  const pollRef = useRef(null)
  const clipPollRef = useRef(null)

  const loadAgent = useCallback(() => {
    return axios.get(base, authHeaders).then((res) => {
      setAgent(res.data)
      setName(res.data.name || '')
      return res.data
    })
  }, [agentId, workspaceId, token])

  const loadSources = useCallback(() => {
    return axios.get(`${base}/knowledge`, authHeaders).then((res) => setSources(res.data))
  }, [agentId, workspaceId, token])

  const loadLemonsliceAvatars = useCallback(() => {
    return axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/lemonslice-avatars`, authHeaders)
      .then((res) => setLemonsliceAvatars(res.data.avatars || []))
      .catch(() => setLemonsliceAvatars([]))
  }, [workspaceId, token])

  const loadHistory = useCallback(() => {
    return axios.get(`${base}/history?limit=50`, authHeaders).then((res) => setHistory(res.data))
  }, [agentId, workspaceId, token])

  useEffect(() => {
    setAgent(null)
    setSessionId(null)

    Promise.all([
      loadAgent(),
      loadSources(),
      loadHistory(),
      axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/stories`, authHeaders)
        .then((res) => setStories(res.data)),
      axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/voices`, authHeaders)
        .then((res) => setVoices(res.data.voices || res.data || []))
        .catch(() => setVoices([])),
      axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/anam-avatars`, authHeaders)
        .then((res) => setAvatars(res.data.avatars || []))
        .catch(() => setAvatars([])),
      loadLemonsliceAvatars(),
      axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/anam-voices`, authHeaders)
        .then((res) => setAnamVoices(res.data.voices || []))
        .catch(() => setAnamVoices([])),
      axios.post(`${base}/session`, {}, authHeaders)
        .then((res) => setSessionId(res.data._id)),
    ]).catch(showErrorsForResponse)
  }, [workspaceId, agentId])

  // Poll knowledge while anything is pending/indexing so status chips flip to
  // ready without a refresh
  useEffect(() => {
    const busy = sources.some(s => s.status === 'pending' || s.status === 'indexing')
    if (busy && !pollRef.current) {
      pollRef.current = setInterval(() => loadSources().catch(() => {}), 5000)
    } else if (!busy && pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current)
        pollRef.current = null
      }
    }
  }, [sources, loadSources])

  // Same for LemonSlice idle clips being recorded (~30s each)
  useEffect(() => {
    const busy = (lemonsliceAvatars || []).some(a => a.clipStatus === 'pending')
    if (busy && !clipPollRef.current) {
      clipPollRef.current = setInterval(() => loadLemonsliceAvatars().catch(() => {}), 4000)
    } else if (!busy && clipPollRef.current) {
      clearInterval(clipPollRef.current)
      clipPollRef.current = null
    }
    return () => {
      if (clipPollRef.current) {
        clearInterval(clipPollRef.current)
        clipPollRef.current = null
      }
    }
  }, [lemonsliceAvatars, loadLemonsliceAvatars])

  const reloadAfterHistoryJump = useCallback(() => {
    return Promise.all([loadAgent(), loadSources(), loadHistory()])
  }, [loadAgent, loadSources, loadHistory])

  const undo = useCallback(() => {
    return axios.post(`${base}/undo`, {}, authHeaders)
      .then(reloadAfterHistoryJump)
      .catch(showErrorsForResponse)
  }, [reloadAfterHistoryJump])

  const redo = useCallback(() => {
    return axios.post(`${base}/redo`, {}, authHeaders)
      .then(reloadAfterHistoryJump)
      .catch(showErrorsForResponse)
  }, [reloadAfterHistoryJump])

  // Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z — skipped while typing (same guard as StoryDemoPage)
  useEffect(() => {
    function onKeyDown(e) {
      const target = e.target
      const isTyping = target && (
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      )
      if (isTyping) return
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return

      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [undo, redo])

  if (!agent) {
    return <S.SpinnerWrapper><Spinner /></S.SpinnerWrapper>
  }

  function patchAgent(updates) {
    return axios.patch(base, updates, authHeaders)
      .then((res) => {
        setAgent(withLastSeen(res.data))
        loadHistory().catch(() => {})
        return res.data
      })
      .catch((err) => {
        showErrorsForResponse(err)
        throw err
      })
  }

  // Preview-image picker: published stories the agent may show (empty allowedDemoIds = all)
  const allowedIds = (agent.allowedDemoIds || []).map(String)
  const shareDemos = stories.filter(s => s.isPublished && (!allowedIds.length || allowedIds.includes(String(s._id))))

  function setPublished(isPublished) {
    return axios.post(`${base}/publish`, { isPublished }, authHeaders)
      .then((res) => setAgent(withLastSeen(res.data)))
      .catch(showErrorsForResponse)
  }

  const tabItems = [
    {
      key: 'knowledge',
      label: 'Knowledge',
      children: (
        <KnowledgeTab
          sources={sources}
          onCreate={(payload) => axios.post(`${base}/knowledge`, payload, authHeaders)
            .then(() => { loadSources(); loadHistory() })}
          onPatch={(sourceId, updates) => axios.patch(`${base}/knowledge/${sourceId}`, updates, authHeaders)
            .then(() => loadSources()).catch(showErrorsForResponse)}
          onDelete={(sourceId) => axios.delete(`${base}/knowledge/${sourceId}`, authHeaders)
            .then(() => { loadSources(); loadHistory() }).catch(showErrorsForResponse)}
          onReindex={(sourceId) => axios.post(`${base}/knowledge/${sourceId}/reindex`, {}, authHeaders)
            .then(() => loadSources()).catch(showErrorsForResponse)}
          onReindexAll={() => axios.post(`${base}/knowledge/reindex`, {}, authHeaders)
            .then(() => loadSources()).catch(showErrorsForResponse)}
          onPreview={(sourceId) => axios.get(`${base}/knowledge/${sourceId}/preview`, authHeaders)
            .then(res => res.data)}
          onLoadGaps={(days) => axios.get(`${base}/knowledge-gaps?days=${days}`, authHeaders)
            .then(res => res.data)}
          onDraftFaq={(question) => axios.post(`${base}/knowledge-gaps/draft`, { question }, authHeaders)
            .then(res => res.data)}
        />
      ),
    },
    {
      key: 'demos',
      label: 'Demos',
      children: (
        <DemosTab
          stories={stories}
          allowedDemoIds={agent.allowedDemoIds}
          defaultDemoId={agent.defaultDemoId}
          workspaceId={workspaceId}
          onChange={(allowedDemoIds) => patchAgent({ allowedDemoIds }).then(() => loadSources())}
          onDefaultChange={(defaultDemoId) => {
            const updates = { defaultDemoId }
            if (defaultDemoId) {
              const ids = (agent.allowedDemoIds || []).map(String)
              const idStr = String(defaultDemoId)
              if (ids.length && !ids.includes(idStr)) {
                updates.allowedDemoIds = [...ids, idStr]
              }
            }
            return patchAgent(updates)
              .then(() => {
                if (updates.allowedDemoIds) loadSources()
                toast.success(defaultDemoId ? 'Default demo set' : 'Default demo cleared')
              })
          }}
        />
      ),
    },
    {
      key: 'persona',
      label: 'Persona',
      children: (
        <PersonaTab
          agent={agent}
          voices={voices}
          avatars={avatars}
          lemonsliceAvatars={lemonsliceAvatars}
          onCreateLemonsliceAvatar={(file, name) => {
            const data = new FormData()
            data.append('image', file)
            data.append('name', name)
            return axios.post(`${ENV.STORIES_API}/workspaces/${workspaceId}/lemonslice-avatars`, data, authHeaders)
              .then((res) => loadLemonsliceAvatars().then(() => res.data))
              .catch((err) => {
                showErrorsForResponse(err)
                throw err
              })
          }}
          onDeleteLemonsliceAvatar={(avatarId) => axios.delete(`${ENV.STORIES_API}/workspaces/${workspaceId}/lemonslice-avatars/${avatarId}`, authHeaders)
            .then(() => Promise.all([loadLemonsliceAvatars(), loadAgent()]))
            .then(() => toast.success('Avatar deleted'))
            .catch(showErrorsForResponse)}
          onGenerateLemonsliceClip={(avatarId) => axios.post(`${ENV.STORIES_API}/workspaces/${workspaceId}/lemonslice-avatars/${avatarId}/clip`, {}, authHeaders)
            .then(() => loadLemonsliceAvatars())
            .catch(showErrorsForResponse)}
          anamVoices={anamVoices}
          onSave={(updates) => patchAgent(updates).then(() => toast.success('Persona saved'))}
        />
      ),
    },
    {
      key: 'settings',
      label: 'Settings',
      children: (
        <S.HistoryList>
          <SummarySettings
            agent={agent}
            workspaceId={workspaceId}
            token={token}
            base={base}
            onSave={patchAgent}
          />
          <S.SectionTitle htmlFor="agent-theme">Theme</S.SectionTitle>
          <Select
            id="agent-theme"
            value={agent.theme || 'light'}
            options={AGENT_THEME_OPTIONS}
            onChange={(theme) => patchAgent({ theme }).then(() => toast.success('Theme saved'))}
          />
          <S.SectionTitle as="h4">History</S.SectionTitle>
          {history.revisions.length === 0 && <S.Muted>No edits yet.</S.Muted>}
          <S.HistoryScroll>
            {history.revisions.map((rev) => (
              <S.HistoryRow key={rev._id}>
                <span>{rev.actionLabel || 'edit'}</span>
                <S.HistoryMeta>
                  <S.Muted>{moment(rev.createdAt).fromNow()}</S.Muted>
                  <Button
                    size="small"
                    onClick={() => Modal.confirm({
                      title: 'Revert to this point in history?',
                      content: `This will restore the agent to its state at "${rev.actionLabel || 'edit'}" (${moment(rev.createdAt).format('lll')}).`,
                      okText: 'Revert',
                      onOk: () => axios.post(`${base}/history/${rev._id}/revert`, {}, authHeaders)
                        .then(reloadAfterHistoryJump)
                        .catch(showErrorsForResponse),
                    })}
                  >
                    Revert
                  </Button>
                </S.HistoryMeta>
              </S.HistoryRow>
            ))}
          </S.HistoryScroll>
        </S.HistoryList>
      ),
    },
  ]

  return (
    <S.Page>
      <S.Header>
        <S.NameInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (name !== agent.name) patchAgent({ name })
          }}
        />
        <S.HeaderRight>
          <Button icon={<UndoOutlined />} disabled={!history.canUndo} onClick={undo} />
          <Button icon={<RedoOutlined />} disabled={!history.canRedo} onClick={redo} />
          <Button
            icon={<ExportOutlined />}
            onClick={() => window.open(`/agents/${agentId}?preview=1&workspaceId=${workspaceId}`, '_blank')}
          >
            Preview
          </Button>
          <S.ShareTippy
            zIndex={9999}
            arrow={false}
            trigger="click"
            animation="scale"
            offset={[0, 5]}
            interactive={true}
            placement="bottom"
            popperOptions={{
              modifiers: [{ name: 'flip', options: { fallbackPlacements: ['top', 'right', 'left', 'bottom'] } }],
            }}
            content={(
              <AgentShareDropdown
                agent={agent}
                workspaceId={workspaceId}
                demos={shareDemos}
                patchAgent={patchAgent}
                setPublished={setPublished}
                onAgentUpdate={(updated) => {
                  setAgent(withLastSeen(updated))
                  loadHistory().catch(() => {})
                }}
              />
            )}
          >
            <Button icon={<ShareAltOutlined />}>Share</Button>
          </S.ShareTippy>
          <S.PublishWrap>
            <span>{agent.isPublished ? 'Published' : 'Draft'}</span>
            <Switch checked={agent.isPublished} onChange={setPublished} />
          </S.PublishWrap>
        </S.HeaderRight>
      </S.Header>

      <S.Body>
        <S.LeftColumn>
          <Tabs items={tabItems} />
        </S.LeftColumn>
        <S.RightColumn>
          <AgentSessionLayout
            agent={{ ...agent, workspaceId }}
            mode="editor"
            sessionId={sessionId}
            authToken={token}
          />
        </S.RightColumn>
      </S.Body>
    </S.Page>
  )
}

const S = {
  // Same transparent box as StoryDemoPage's share Tippy; the dropdown draws its own card
  ShareTippy: styled(Tippy)`
    background: none !important;
  `,
  Page: styled.div`
    display: flex;
    flex-direction: column;
    height: 100%;
    width: 100%;
    background: var(--ld-background, #ffffff);
    border-top: 1.6px solid var(--ld-frame, #1070ff);
    border-left: 1.6px solid var(--ld-frame, #1070ff);
    border-top-left-radius: 18px;
    overflow: hidden;
  `,
  Header: styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 12px 20px;
    border-bottom: 1px solid var(--ld-border, #f0f0f0);

    @media (max-width: 800px) {
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px 12px;
    }
  `,
  NameInput: styled(Input)`
    && {
      max-width: 320px;
      font-size: 16px;
      font-weight: 600;
      border: 1px solid transparent;

      &:hover, &:focus {
        border-color: var(--ld-border, #e5e7eb);
      }
    }

    @media (max-width: 800px) {
      && {
        max-width: 46vw;
      }
    }
  `,
  HeaderRight: styled.div`
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  `,
  PublishWrap: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: 8px;
    font-size: 13px;
    color: var(--ld-text, #374151);
  `,
  Body: styled.div`
    display: flex;
    flex: 1;
    min-height: 0;

    @media (max-width: 800px) {
      flex-direction: column;
    }
  `,
  LeftColumn: styled.div`
    width: 380px;
    min-width: 320px;
    border-right: 1px solid var(--ld-border, #f0f0f0);
    padding: 8px 16px;
    overflow-y: auto;

    @media (max-width: 800px) {
      width: 100%;
      min-width: 0;
      max-height: 42%;
      border-right: none;
      border-bottom: 1px solid var(--ld-border, #f0f0f0);
    }
  `,
  RightColumn: styled.div`
    flex: 1;
    padding: 12px;
    background: var(--ld-surface, #f5f6f8);
    min-width: 0;
    min-height: 0;

    @media (max-width: 800px) {
      padding: 0;
    }
  `,
  HistoryList: styled.div`
    display: flex;
    flex-direction: column;
    gap: 4px;
  `,
  HistoryRow: styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 10px;
    border-radius: 8px;
    font-size: 13px;

    &:hover {
      background: var(--ld-surface, #f3f4f6);
    }
  `,
  HistoryMeta: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
  `,
  SectionTitle: styled.label`
    margin: 16px 0 6px;
    font-size: 16px;
    font-weight: 700;
    color: var(--ld-text, #111827);
  `,
  HistoryScroll: styled.div`
    max-height: 400px;
    overflow-y: auto;
  `,
  SettingLabel: styled.label`
    margin: 12px 0 4px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ld-text, #374151);
  `,
  Muted: styled.span`
    color: var(--ld-text-muted, #5c6370);
    font-size: 12px;
  `,
  SpinnerWrapper: styled.div`
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    width: 100%;
  `,
}

function mapStateToProps(state) {
  return {
    authData: state.authReducer.authData,
  }
}

export default connect(mapStateToProps)(AIDemoAgentPage)
