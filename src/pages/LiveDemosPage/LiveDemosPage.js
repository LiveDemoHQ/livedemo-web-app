import React, { useEffect, useState, useCallback, useRef, useDeferredValue } from 'react'
import { useNavigate } from 'react-router-dom'
import StoryDemosView from './components/StoryDemosView/StoryDemosView'
import AIRecordingsView from './components/AIRecordingsView/AIRecordingsView'
import AIAgentsView from './components/AIAgentsView/AIAgentsView'
import Header from '../../components/Header/Header'
// //import { Button, Col, Layout, Modal } from 'antd'

import Button from 'antd/es/button'
import Col from 'antd/es/col'
import Row from 'antd/es/row'
import Layout from 'antd/es/layout'
import Modal from 'antd/es/modal'
import Tabs from 'antd/es/tabs'
import Input from 'antd/es/input'
import { SearchOutlined } from '@ant-design/icons'
import 'antd/es/button/style'
import 'antd/es/col/style'
import 'antd/es/row/style'
import 'antd/es/layout/style'
import 'antd/es/modal/style'
import 'antd/es/tabs/style'

const { TabPane } = Tabs

import { bindActionCreators } from 'redux'
import { connect } from 'react-redux'
import styled from 'styled-components'
import { authWithToken } from '../../actions/authActions'
import * as workspacesActions from '../../actions/workspacesActions'
import * as walkthroughActions from '../../actions/walkthroughActions'
import mainColors from '../../constants/mainColors'
import axios from '../../utils/axiosInstance'
import * as ENV from '../../config.json'
import TippyPremium from '../../components/TippyPremium/TippyPremium'
import TagsModal from './components/DemoTags/TagsModal.js'
import SmoothSelect from './components/DemoTags/SmoothSelect.js'

import { chromeAppAuthenticate, showErrorsForResponse } from '../../utils/helperFunctions'
import { updateCurrentSelectedWorkspace } from "../../actions/workspacesActions";

const { confirm } = Modal

const { Content, Footer, Sider } = Layout

const DEFAULT_REPORTS_LIMIT = 3

var chrome = chrome

var chromeRuntimeExists = false

if (chrome) {
  chromeRuntimeExists = true
}

const TABS = {
  LIVE_DEMOS: 'LiveDemos',
  AI_RECORDINGS: 'AI Recordings',
  AI_AGENTS: 'AI Agents',
}

function LiveDemosPage(props) {
  const navigate = useNavigate()
  let [liveDemos, setLiveDemos] = useState([])
  let [storyDemos, setStoryDemos] = useState(null)
  let [storyPage, setStoryPage] = useState({ page: 1, total: 0, pageSize: 50 })
  let [autoRecordings, setAutoRecordings] = useState(null)
  let [aiAgents, setAiAgents] = useState(null)
  let [activeTab, setActiveTab] = useState(TABS.LIVE_DEMOS)
  const [search, setSearch] = useState('')
  const [catalog, setCatalog] = useState([])
  const [tagsOpen, setTagsOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filters, setFilters] = useState({ tag: '', notTag: '' })
  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [massTag, setMassTag] = useState('')
  // Deferred: typing stays smooth while the card grid re-filters
  const query = useDeferredValue(search.trim().toLowerCase())
  const matchesSearch = useCallback((name) => !query || String(name || '').toLowerCase().includes(query), [query])
  const filterCount = (filters.tag ? 1 : 0) + (filters.notTag ? 1 : 0)
  const tagsPass = useCallback((tags) => {
    const ids = (tags || []).map(String)
    if (filters.tag && !ids.includes(filters.tag)) {

      return false
    }
    if (filters.notTag && ids.includes(filters.notTag)) {

      return false
    }
    return true
  }, [filters])
  const storyMatches = useCallback((story) => matchesSearch(story.name) && tagsPass(story.tags), [matchesSearch, tagsPass])
  const loadMoreSentinelRef = useRef(null)
  const loadingMoreRef = useRef(false)
  const workspaceIdRef = useRef(null)
  workspaceIdRef.current = props.currentSelectedWorkspace?._id
  const allowAIAgents = props.authData?.featureFlags?.allowAIAgents === true

  function getLiveDemos(workspaceId, authToken) {
    return axios.get(`/workspaces/${workspaceId}/livedemos`, {
      headers: {
        Authorization: `Bearer ${authToken}`
      }
    })
      .then((res) => res.data)
  }

  function getStoryDemos(workspaceId, authToken, page = 1) {
    return axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/stories`, {
      params: { page },
      headers: {
        Authorization: `Bearer ${authToken}`
      }
    })
      .then((res) => {
        const { stories, ...pageInfo } = res.data
        setStoryPage(pageInfo)
        return stories
      })
  }

  function getAutoRecordings(workspaceId, authToken) {
    return axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/auto-recordings`, {
      headers: {
        Authorization: `Bearer ${authToken}`
      }
    })
      .then((res) => res.data)
  }

  function getAiAgents(workspaceId, authToken) {
    return axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/agents`, {
      headers: {
        Authorization: `Bearer ${authToken}`
      }
    })
      .then((res) => res.data)
  }


  useEffect(() => {
    if (props.authData.email) {


      if (chromeRuntimeExists) {

        chromeAppAuthenticate(props.authData)
      }
    }


  }, [])

  useEffect(() => {

    if (props.currentSelectedWorkspace && props.currentSelectedWorkspace._id) {

      setStoryDemos(null)
      setAutoRecordings(null)
      setAiAgents(null)
      setCatalog([])
      setSelectedIds([])

      const headers = { Authorization: `Bearer ${props.authData.token}` }
      const workspaceId = props.currentSelectedWorkspace._id
      Promise.all([
        getStoryDemos(workspaceId, props.authData.token)
          .then((storyDemosArray) => {
            setStoryDemos(storyDemosArray)
          }),
        getAutoRecordings(workspaceId, props.authData.token)
          .then((autoRecordingsArray) => {
            setAutoRecordings(autoRecordingsArray)
          }),
        axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/tags`, { headers })
          .then((res) => setCatalog(res.data.tags || [])),
        ...(allowAIAgents ? [
          getAiAgents(workspaceId, props.authData.token)
            .then((agentsArray) => {
              setAiAgents(agentsArray)
            }),
        ] : []),
      ])
    }


  }, [props.currentSelectedWorkspace, allowAIAgents])


  useEffect(() => {
    if (!allowAIAgents && activeTab === TABS.AI_AGENTS) {
      setActiveTab(TABS.LIVE_DEMOS)
    }
  }, [allowAIAgents, activeTab])

  const refreshStoryDemos = useCallback(function refreshStoryDemos() {
    if (!props.currentSelectedWorkspace?._id) return Promise.resolve()

    return getStoryDemos(props.currentSelectedWorkspace._id, props.authData.token)
      .then((storyDemosArray) => {
        setStoryDemos(storyDemosArray)
      })
  }, [props.currentSelectedWorkspace, props.authData.token])

  const hasMoreStoryDemos = storyDemos !== null && storyDemos.length < storyPage.total
  // Search filters loaded pages only. With no match yet, the sentinel stays in
  // view and keeps paging, so older demos are still found.
  const noStoryMatches = (!!query || filterCount > 0) && storyDemos !== null && !storyDemos.some(storyMatches)
  const recordingName = (recording) => recording.aiName || recording.firstDemoSuggestion?.name
  const filteredRecordings = autoRecordings && autoRecordings.filter((recording) => matchesSearch(recordingName(recording)) && tagsPass(recording.tags))
  const filteredAgents = aiAgents && aiAgents.filter((agent) => matchesSearch(agent.name) && tagsPass(agent.tags))
  const activeKind = activeTab === TABS.AI_RECORDINGS ? 'recording' : activeTab === TABS.AI_AGENTS ? 'agent' : 'story'
  const emptyLabel = query ? `No results for “${search.trim()}”` : 'No results for these filters'

  const loadMoreStoryDemos = useCallback(function loadMoreStoryDemos() {
    const workspaceId = props.currentSelectedWorkspace?._id
    if (!workspaceId || !hasMoreStoryDemos || loadingMoreRef.current) return

    loadingMoreRef.current = true
    getStoryDemos(workspaceId, props.authData.token, storyPage.page + 1)
      .then((nextStories) => {
        if (workspaceIdRef.current !== workspaceId) return
        setStoryDemos((prev) => {
          const seen = new Set(prev.map((s) => s._id))
          return [...prev, ...nextStories.filter((s) => !seen.has(s._id))]
        })
      })
      .catch((err) => showErrorsForResponse(err))
      .finally(() => { loadingMoreRef.current = false })
  }, [props.currentSelectedWorkspace, props.authData.token, storyPage.page, hasMoreStoryDemos])

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current
    if (!sentinel || !hasMoreStoryDemos) return

    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        loadMoreStoryDemos()
      }
    }, { rootMargin: '300px' })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadMoreStoryDemos, hasMoreStoryDemos, activeTab])

  const refreshAiAgents = useCallback(function refreshAiAgents() {
    if (!props.currentSelectedWorkspace?._id) return Promise.resolve()

    return getAiAgents(props.currentSelectedWorkspace._id, props.authData.token)
      .then((agentsArray) => setAiAgents(agentsArray))
  }, [props.currentSelectedWorkspace, props.authData.token])

  const createAiAgent = useCallback(function createAiAgent() {
    const workspaceId = props.currentSelectedWorkspace._id

    return axios.post(
      `${ENV.STORIES_API}/workspaces/${workspaceId}/agents`,
      { name: 'Untitled agent' },
      { headers: { Authorization: `Bearer ${props.authData.token}` } }
    )
      .then((res) => {
        navigate(`/workspace/${workspaceId}/aidemoagent/${res.data._id}`)
      })
      .catch((err) => showErrorsForResponse(err))
  }, [props.currentSelectedWorkspace, props.authData.token, navigate])

  const deleteAiAgent = useCallback(function deleteAiAgent(agent) {
    return axios.delete(
      `${ENV.STORIES_API}/workspaces/${agent.workspaceId}/agents/${agent._id}`,
      { headers: { Authorization: `Bearer ${props.authData.token}` } }
    )
      .then(() => refreshAiAgents())
      .catch((err) => showErrorsForResponse(err))
  }, [props.authData.token, refreshAiAgents])

  const setAiAgentPublished = useCallback(function setAiAgentPublished(agent, isPublished) {
    return axios.post(
      `${ENV.STORIES_API}/workspaces/${agent.workspaceId}/agents/${agent._id}/publish`,
      { isPublished },
      { headers: { Authorization: `Bearer ${props.authData.token}` } }
    )
      .then(() => refreshAiAgents())
      .catch((err) => showErrorsForResponse(err))
  }, [props.authData.token, refreshAiAgents])

  const cloneLiveDemo = useCallback(function cloneLiveDemo(liveDemo) {
    const authToken = props.authData.token

    return axios.post(
      `${ENV.STORIES_API}/workspaces/${liveDemo.workspaceId}/stories/${liveDemo._id.toString()}/clone`,
      {},
      { headers: { Authorization: `Bearer ${authToken}` } }
    )
      .then(() => refreshStoryDemos())
      .catch((err) => showErrorsForResponse(err))
  }, [props.authData.token, refreshStoryDemos])

  const showConfirmDeleteLiveDemo = useCallback(function showConfirmDeleteLiveDemo(liveDemo) {

    let authToken = props.authData.token

    return confirm({
      title: `Are you sure you want to delete "${liveDemo.name}"?`,
      content: '',
      okText: 'Confirm',
      okButtonProps: { type: 'danger' },
      cancelText: 'Cancel',
      onOk() {
        return axios.delete(`${ENV.STORIES_API}/workspaces/${liveDemo.workspaceId}/stories/${liveDemo._id.toString()}`, { headers: { 'Authorization': `Bearer ${authToken}` } })
          .then(req => {

            return props.actions.authWithToken(authToken)
              .then(() => {
                return props.actions.updateCurrentSelectedWorkspace(authToken, liveDemo.workspaceId)
              })
          })
          .catch(err => {

            return showErrorsForResponse(err)
          })
      },
      onCancel() {
      },
    })
  }, [props.authData, props.actions])

  function patchItemTags(kind, ids, tagId, on) {
    const chosen = new Set(ids.map(String))
    const mapList = (list) => (list || []).map((item) => {
      if (!chosen.has(String(item._id))) {

        return item
      }
      const tags = item.tags || []
      const has = tags.map(String).includes(String(tagId))
      if (on === has) {

        return item
      }
      return {
        ...item,
        tags: on ? [...tags, String(tagId)] : tags.filter((id) => String(id) !== String(tagId))
      }
    })
    if (kind === 'story') {

      setStoryDemos(mapList)
    } else if (kind === 'recording') {

      setAutoRecordings(mapList)
    } else {

      setAiAgents(mapList)
    }
  }

  function assignTags(kind, ids, tagId, on) {
    const workspaceId = props.currentSelectedWorkspace?._id
    if (!workspaceId || !ids.length || !tagId) {

      return Promise.resolve()
    }
    return axios.post(`${ENV.STORIES_API}/workspaces/${workspaceId}/tags/assign`, {
      kind,
      ids,
      tagId,
      on
    }, { headers: { Authorization: `Bearer ${props.authData.token}` } })
      .then(() => {
        patchItemTags(kind, ids, tagId, on)
        return true
      })
      .catch((err) => {
        showErrorsForResponse(err)
        return false
      })
  }

  function toggleItemTag(kind, item, tagId) {
    const on = !(item.tags || []).map(String).includes(String(tagId))
    return assignTags(kind, [item._id], tagId, on)
  }

  function toggleSelected(id) {
    const key = String(id)
    setSelectedIds((prev) => (
      prev.some((item) => String(item) === key) ? prev.filter((item) => String(item) !== key) : [...prev, key]
    ))
  }

  function createTag(name) {
    const workspaceId = props.currentSelectedWorkspace?._id
    return axios.post(`${ENV.STORIES_API}/workspaces/${workspaceId}/tags`, { name }, {
      headers: { Authorization: `Bearer ${props.authData.token}` }
    })
      .then((res) => setCatalog(res.data.tags || []))
      .catch((err) => showErrorsForResponse(err))
  }

  function deleteTag(tag) {
    const workspaceId = props.currentSelectedWorkspace?._id
    return axios.delete(`${ENV.STORIES_API}/workspaces/${workspaceId}/tags/${tag._id}`, {
      headers: { Authorization: `Bearer ${props.authData.token}` }
    })
      .then((res) => {
        setCatalog(res.data.tags || [])
        const gone = String(tag._id)
        const strip = (list) => (list || []).map((item) => ({
          ...item,
          tags: (item.tags || []).filter((id) => String(id) !== gone)
        }))
        setStoryDemos(strip)
        setAutoRecordings(strip)
        setAiAgents(strip)
        setFilters((prev) => ({
          tag: prev.tag === gone ? '' : prev.tag,
          notTag: prev.notTag === gone ? '' : prev.notTag
        }))
        if (massTag === gone) {

          setMassTag('')
        }
      })
      .catch((err) => showErrorsForResponse(err))
  }

  function applyMassTag() {
    if (!massTag || !selectedIds.length) {

      return
    }
    assignTags(activeKind, selectedIds, massTag, true).then((ok) => {
      if (ok) {

        setSelectedIds([])
      }
    })
  }

  return (
    <React.Fragment>

      <Header title={'Demos'} />
      <S.Content>

        <S.DashboardContainer id={'dashboard-container'}>
          <S.DashboardRow gutter={[16, 16]}>
            <S.WorkspacesCol xs={24} lg={24}>
              <S.TabsContainer>
                <S.Tabs
                  animated={false}
                  defaultActiveKey={activeTab}
                  activeKey={activeTab}
                  onChange={(newActiveTab) => {
                    if (newActiveTab === TABS.AI_AGENTS && !allowAIAgents) return
                    setActiveTab(newActiveTab)
                    setSelectedIds([])
                  }}
                  tabPosition={'top'}
                >
                  <TabPane tab={'LiveDemos'} key={TABS.LIVE_DEMOS} />
                  <TabPane tab={'AI Recordings'} key={TABS.AI_RECORDINGS} />
                  <TabPane
                    tab={
                      <TippyPremium
                        title="Unlock AI Agents"
                        description="Upgrade your plan to create and manage AI Demo Agents."
                        placement="bottom"
                        disabled={allowAIAgents}
                      >
                        <span style={{ cursor: allowAIAgents ? 'pointer' : 'not-allowed' }}>AI Agents</span>
                      </TippyPremium>
                    }
                    key={TABS.AI_AGENTS}
                  />
                </S.Tabs>
                <S.Search
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${activeTab === TABS.LIVE_DEMOS ? 'demos' : activeTab === TABS.AI_RECORDINGS ? 'recordings' : 'agents'}`}
                  prefix={<SearchOutlined />}
                  allowClear
                  aria-label="Search"
                />
                <S.ToolButton type="button" onClick={() => setTagsOpen(true)}>Tags</S.ToolButton>
                <S.ToolButton
                  type="button"
                  $on={selecting}
                  onClick={() => { setSelecting((on) => !on); setSelectedIds([]) }}
                >
                  Selection
                </S.ToolButton>
                <S.ToolButton type="button" $on={filtersOpen || filterCount > 0} onClick={() => setFiltersOpen((open) => !open)}>
                  Filters{filterCount ? ` (${filterCount})` : ''}
                </S.ToolButton>
                {filterCount > 0 && (
                  <S.ClearButton type="button" onClick={() => setFilters({ tag: '', notTag: '' })}>Clear filters</S.ClearButton>
                )}
              </S.TabsContainer>
              {filtersOpen && (
                <S.FilterPanel>
                  <S.FilterField>
                    <span>Tag</span>
                    <SmoothSelect
                      ariaLabel="Tag"
                      value={filters.tag}
                      placeholder="Any"
                      options={[{ value: '', label: 'Any' }, ...catalog.map((tag) => ({ value: tag._id, label: tag.name }))]}
                      onChange={(tag) => setFilters((prev) => ({ ...prev, tag }))}
                    />
                  </S.FilterField>
                  <S.FilterField>
                    <span>Without tag</span>
                    <SmoothSelect
                      ariaLabel="Without tag"
                      value={filters.notTag}
                      placeholder="Any"
                      options={[{ value: '', label: 'Any' }, ...catalog.map((tag) => ({ value: tag._id, label: tag.name }))]}
                      onChange={(notTag) => setFilters((prev) => ({ ...prev, notTag }))}
                    />
                  </S.FilterField>
                </S.FilterPanel>
              )}
              {selecting && (
                <S.MassBar>
                  <span>{selectedIds.length} selected</span>
                  <SmoothSelect
                    ariaLabel="Tag to add"
                    value={massTag}
                    placeholder="Choose a tag"
                    options={[{ value: '', label: 'Choose a tag' }, ...catalog.map((tag) => ({ value: tag._id, label: tag.name }))]}
                    onChange={setMassTag}
                  />
                  <S.ToolButton type="button" disabled={!massTag || !selectedIds.length} onClick={applyMassTag}>Add tag</S.ToolButton>
                </S.MassBar>
              )}
              {activeTab === TABS.LIVE_DEMOS && (noStoryMatches && !hasMoreStoryDemos ? (
                <S.NoResults>{emptyLabel}</S.NoResults>
              ) : (
                <StoryDemosView
                  onDeleteLiveDemo={showConfirmDeleteLiveDemo}
                  onCloneLiveDemo={cloneLiveDemo}
                  storydemos={noStoryMatches ? null : storyDemos}
                  matchesItem={storyMatches}
                  catalog={catalog}
                  selecting={selecting}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelected}
                  onToggleTag={(story, tagId) => toggleItemTag('story', story, tagId)}
                  isChromeAppAuthorized={props.isChromeAppAuthorized}
                  noDemoLimit={props.authData?.featureFlags?.noDemoLimit === true}
                />
              ))}
              {activeTab === TABS.LIVE_DEMOS && hasMoreStoryDemos && (
                <div ref={loadMoreSentinelRef} style={{ height: 1 }} />
              )}
              {activeTab === TABS.AI_RECORDINGS && ((!!query || filterCount > 0) && filteredRecordings && !filteredRecordings.length ? (
                <S.NoResults>{emptyLabel}</S.NoResults>
              ) : (
                <AIRecordingsView
                  autoRecordings={filteredRecordings}
                  catalog={catalog}
                  selecting={selecting}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelected}
                  onToggleTag={(recording, tagId) => toggleItemTag('recording', recording, tagId)}
                />
              ))}
              {allowAIAgents && activeTab === TABS.AI_AGENTS && (!!query || filterCount > 0) && filteredAgents && !filteredAgents.length && (
                <S.NoResults>{emptyLabel}</S.NoResults>
              )}
              {allowAIAgents && activeTab === TABS.AI_AGENTS && (
                <AIAgentsView
                  agents={filteredAgents}
                  catalog={catalog}
                  selecting={selecting}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelected}
                  onToggleTag={(agent, tagId) => toggleItemTag('agent', agent, tagId)}
                  workspaceId={props.currentSelectedWorkspace?._id}
                  onCreate={createAiAgent}
                  onDelete={deleteAiAgent}
                  onSetPublished={setAiAgentPublished}
                />
              )}
            </S.WorkspacesCol>
          </S.DashboardRow>
        </S.DashboardContainer>

      </S.Content>
      <TagsModal
        open={tagsOpen}
        tags={catalog}
        onClose={() => setTagsOpen(false)}
        onCreate={createTag}
        onDelete={deleteTag}
      />

    </React.Fragment>
  )
}


const S = {
  ColTitle: styled.div`
    font-size: 1.3em;
    color: ${mainColors.primaryText};
    text-align: left;
    margin-left: 30px;
  `,
  TabsContainer: styled.div`
    font-size: 19px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-left: 30px;
    margin-bottom: 8px;

    && div[role="tab"] {
      margin: 0px;
    }
  `,
  Search: styled(Input)`
    && {
      box-sizing: border-box;
      width: 220px;
      height: 46px;
      border-radius: 14px;
      border-color: #ddd;
      font-size: 14px;
      transition: width 250ms ease, border-color 200ms ease, box-shadow 200ms ease;
    }

    &&:hover {
      border-color: ${mainColors.primaryColor};
    }

    &&:focus-within {
      width: 300px;
      border-color: ${mainColors.primaryColor};
      box-shadow: 0 0 0 3px rgba(16, 112, 255, 0.12);
    }

    && .ant-input-prefix {
      color: #6b7280;
      margin-right: 8px;
    }

    && input::placeholder {
      color: #6b7280;
    }

    @media (max-width: 900px) {
      && {
        width: 160px;
      }

      &&:focus-within {
        width: 200px;
      }
    }
  `,
  ToolButton: styled.button`
    box-sizing: border-box;
    height: 46px;
    padding: 0 14px;
    border-radius: 14px;
    border: 1px solid ${(p) => (p.$on ? mainColors.primaryColor : '#ddd')};
    background: ${(p) => (p.$on ? 'rgba(16, 112, 255, 0.08)' : 'white')};
    color: ${(p) => (p.$on ? mainColors.primaryColor : mainColors.primaryText)};
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 200ms ease, background 200ms ease, box-shadow 200ms ease;

    &:hover {
      border-color: ${mainColors.primaryColor};
    }

    &:disabled {
      opacity: 0.45;
      cursor: default;
    }
  `,
  ClearButton: styled.button`
    height: 46px;
    padding: 0 8px;
    border: none;
    background: transparent;
    color: #4b5563;
    font-size: 13px;
    cursor: pointer;

    &:hover {
      color: ${mainColors.primaryText};
    }
  `,
  FilterPanel: styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    margin: 0 16px 12px 30px;
    padding: 14px 16px;
    border: 1px solid #e5e7eb;
    border-radius: 14px;
    background: white;
  `,
  FilterField: styled.label`
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    color: #4b5563;
  `,
  MassBar: styled.div`
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 16px 12px 30px;
    padding: 10px 14px;
    border-radius: 14px;
    background: rgba(16, 112, 255, 0.06);
    font-size: 14px;
  `,
  NoResults: styled.p`
    margin: 40px 0 0 30px;
    font-family: ${mainColors.fontFamily};
    color: ${mainColors.primaryText};
    opacity: 0.7;
  `,
  Tabs: styled(Tabs)`
    && .ant-tabs-tab {
      font-family: ${mainColors.fontFamily};
      justify-content: center;
      margin: 0px;
    }

    && .ant-tabs-nav-list {
    width: 350px;

    }

    && .ant-tabs-bar {
      margin: 0 0px 0 0;
      border-bottom: none;
    }

    && .ant-tabs {
      overflow: initial;
    }

    && .ant-tabs-nav {
      height: 46px;
      border-bottom: none;
      margin-bottom: 0;
    }

    && .ant-tabs-nav::before {
      border-bottom: none;
    }

    && .ant-tabs-nav-wrap {
      height: 46px;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      border: 1px solid #ddd;
      border-radius: 14px;
    }

    && .ant-tabs-tab {
      height: 44px;
      padding: 0 16px;
      display: flex;
      align-items: center;
    }

    && .ant-tabs-nav-container {
      border: 1px solid #ddd;
      border-radius: 14px;
    }

    @media (min-width: 900px) {
      && .ant-tabs-nav {
        width: 100%;
      }

      && .ant-tabs-nav > div {
        width: 100%;
        display: flex;
        justify-content: space-evenly;
      }

      && .ant-tabs-nav > div .ant-tabs-tab {
        font-size: 1.1em;
        padding: 0;
        height: 44px;
        display: flex;
        align-items: center;
        text-align: center;
        width: 50%;
        margin: 0;
      }
    }
  `,
  Content: styled(Content)`
    && {
      background: ${mainColors.App.sidebarColor};
      padding: 16px;
      overflow: scroll;
      overflow-x: hidden;
      border-top-left-radius: 18px;
      border-top-right-radius: 4px;
      width: 100%;
      height: 100%;

      border-top: 1.6px solid var(--ld-frame, #1070ff);
      border-left: 1.6px solid var(--ld-frame, #1070ff);
    }

`,
  Wrapper: styled.div`
    display: block;
    height: 100%;
    width: 100%;
    background: ${mainColors.App.sidebarColor};
`,
  TutorialButton: styled(Button)`
      && {

        background: ${mainColors.primaryColor};
        color: white;
        display: inline-block;
        //margin: 0 20px;
        //padding: 5px 15px;
        border: 0.125rem solid ${mainColors.primaryColor};
        border-radius: 2rem;
        font-family: 'Baloo Chettan 2', cursive;
        font-size: 1.0em;
        text-decoration: none;
        transition: all 0.2s;
        cursor: pointer;
      }
      &&:hover {
        background: white;
        color: ${mainColors.primaryColor};
      }

`,
  DashboardContainer: styled.div`
    background: ${mainColors.App.sidebarColor};
    width: 100%;
  `,
  DashboardRow: styled(Row)`
    && {
      width: 100%;
    }
  `,
  WorkspacesCol: styled(Col)`
    && {
      display: flex;
      flex-direction: column;
    }
  `,
  WorkspacesColRight: styled(Col)`
    && {
      display: flex;
      flex-direction: column;
      text-align: center;
    }

    @media (max-width: 992px) {
      & {
        margin-top: 30px;
      }
    }
  `,
  ExitDemoButton: styled(Button)`
   margin-left: 25px;
  `
}


function mapStateToProps(state) {

  return {
    workspaces: state.workspacesReducer.workspaces,
    currentSelectedWorkspace: state.workspacesReducer.currentSelectedWorkspace,
    isChromeAppAuthorized: state.workspacesReducer.isChromeAppAuthorized,
    authData: state.authReducer.authData
  }
}

function mapDispatchToProps(dispatch) {
  return {

    actions: bindActionCreators({
      authWithToken: authWithToken,
      updateAllWorkspacesForUser: workspacesActions.updateAllWorkspacesForUser,
      updateCurrentSelectedWorkspace: workspacesActions.updateCurrentSelectedWorkspace,
      runWalkthrough: walkthroughActions.runWalkthrough
    }, dispatch)

  }
}

export default connect(mapStateToProps, mapDispatchToProps)(LiveDemosPage)
