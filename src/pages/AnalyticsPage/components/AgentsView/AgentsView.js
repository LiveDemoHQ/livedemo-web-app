import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import axios from 'axios'
import moment from 'moment'
import { useNavigate } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { MdTouchApp, MdPerson, MdPercent, MdPlayCircleOutline, MdEvent, MdDescription } from 'react-icons/md'
import Modal from 'antd/es/modal'
import Table from 'antd/es/table'
import Tag from 'antd/es/tag'
import 'antd/es/modal/style'
import 'antd/es/table/style'
import 'antd/es/tag/style'

import ENV from '../../../../config'
import mainColors from '../../../../constants/mainColors'
import Spinner from '../../../../components/Spinner/Spinner'
import ViewSession from '../ViewSession/ViewSession'
import DemoView from '../DemoView/DemoView'
import SummaryEmailsList from '../../../../components/SummaryEmails/SummaryEmailsList'

// AI Agents analytics tab, same flow as the Sessions tab: views chart +
// agents table -> agent drill-in (metric tiles + sessions) -> session modal
// (§9.2): rrweb replay of the agent page (Session type 'agent'), chat
// transcript and event timeline.
const INTENT_COLORS = { high: 'red', medium: 'orange', low: 'default' }

const VIEW_TYPES_SUB_DAYS = { '48H': '2', '7D': '7', '30D': '30' }

const VIEW_TYPES_FORMAT = { '48H': 'YYYY-MM-DD hh A', '7D': 'YYYY-MM-DD', '30D': 'YYYY-MM-DD' }

const flatFields = fields => Object.entries(fields || {}).map(([key, entry]) => [key, entry && typeof entry === 'object' && 'value' in entry ? entry.value : entry])

const agentIdOf = session => String((session.agentId && session.agentId._id) || session.agentId)

const percentOf = (count, total) => total ? (count / total * 100).toFixed(1) : 0

function AgentsView({ workspaceId, authToken, currentViewType, advanceInsights, openSession }) {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [agentDocs, setAgentDocs] = useState([])
  const [sessions, setSessions] = useState([])
  const [selectedAgent, setSelectedAgent] = useState(null)
  const [drillIn, setDrillIn] = useState(null) // { session, messages, events }
  const [drillInLoading, setDrillInLoading] = useState(false)

  useEffect(() => {
    if (!workspaceId) return
    setLoading(true)

    axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/agent-sessions?viewType=${currentViewType}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => {
        const docs = res.data.agentDocsWithMetrics || []
        setAgentDocs(docs)
        setSessions(res.data.sessions || [])
        setSelectedAgent(prev => prev && (docs.find(doc => doc._id === prev._id) || null))
      })
      .catch((err) => console.log(err))
      .then(() => setLoading(false))
  }, [workspaceId, currentViewType])

  useEffect(() => {
    if (workspaceId && openSession && /^[a-f0-9]{24}$/i.test(openSession._id) && /^[a-f0-9]{24}$/i.test(openSession.agentId)) openTranscript(openSession)
  }, [workspaceId, openSession && openSession._id])

  function openTranscript(session) {
    const agentId = session.agentId && (session.agentId._id || session.agentId)
    setDrillInLoading(true)
    setDrillIn({ session, messages: [], events: [] })

    axios.get(`${ENV.STORIES_API}/workspaces/${workspaceId}/agents/${agentId}/sessions/${session._id}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((res) => setDrillIn(res.data))
      .catch((err) => console.log(err))
      .then(() => setDrillInLoading(false))
  }

  const lockedCell = (value) => <span className="locked-cell-value">{value || 0}</span>

  const agentColumns = [
    { title: 'Name', dataIndex: 'name', key: 'name', render: (v) => <span style={{ fontWeight: 500 }}>{v || 'Untitled agent'}</span> },
    {
      title: 'Time Spent', dataIndex: 'timeSpent', key: 'timeSpent',
      render: (ms) => ms ? moment.duration(ms).humanize() : '0 seconds',
      sorter: (a, b) => a.timeSpent - b.timeSpent,
    },
    { title: 'Views', dataIndex: 'views', key: 'views', render: (v) => v || 0, sorter: (a, b) => a.views - b.views },
    { title: 'Unique Users', dataIndex: 'uniqueUsers', key: 'uniqueUsers', render: lockedCell, sorter: (a, b) => a.uniqueUsers - b.uniqueUsers },
    { title: 'Messages', dataIndex: 'messages', key: 'messages', render: lockedCell, sorter: (a, b) => a.messages - b.messages },
    { title: 'Demos Opened', dataIndex: 'demosOpened', key: 'demosOpened', render: lockedCell, sorter: (a, b) => a.demosOpened - b.demosOpened },
    { title: 'CTA Clicks', dataIndex: 'ctaClicks', key: 'ctaClicks', render: lockedCell, sorter: (a, b) => a.ctaClicks - b.ctaClicks },
    { title: 'Leads', dataIndex: 'leads', key: 'leads', render: lockedCell, sorter: (a, b) => a.leads - b.leads },
  ]

  const viewFormat = VIEW_TYPES_FORMAT[currentViewType]
  const chartBuckets = sessions.reduce((acc, session) => {
    const key = moment(session.startTimestamp).format(viewFormat)
    const agentId = agentIdOf(session)
    acc[key] = acc[key] || { count: 0 }
    acc[key].count++
    acc[key][agentId] = (acc[key][agentId] || 0) + 1
    return acc
  }, {})
  const chartData = Object.entries(chartBuckets)
    .map(([key, counts]) => ({ startTimestamp: moment(key, viewFormat).valueOf(), ...counts }))
    .sort((a, b) => a.startTimestamp - b.startTimestamp)
  const agentNames = agentDocs.reduce((acc, agent) => ({ ...acc, [String(agent._id)]: agent.name || 'Untitled agent' }), {})

  const agentSessions = selectedAgent ? sessions.filter(s => agentIdOf(s) === String(selectedAgent._id)) : []
  const agentMetrics = selectedAgent && [
    {
      icon: MdTouchApp,
      title: 'Total Views',
      value: selectedAgent.views || 0,
      unit: '',
      tooltip: 'Total number of times this agent has been visited'
    },
    {
      icon: MdPerson,
      title: 'Unique Users',
      value: selectedAgent.uniqueUsers || 0,
      unit: '',
      tooltip: 'Number of unique visitors based on IP addresses',
      hidden: true
    },
    {
      icon: MdPercent,
      title: 'Engagement rate',
      value: percentOf(agentSessions.filter(s => s.messageCount > 0).length, agentSessions.length),
      unit: '%',
      tooltip: 'Percentage of sessions where the visitor sent at least one message',
      hidden: true
    },
    {
      icon: MdPlayCircleOutline,
      title: 'Demo open rate',
      value: percentOf(agentSessions.filter(s => s.demosOpenedCount > 0).length, agentSessions.length),
      unit: '%',
      tooltip: 'Percentage of sessions where the agent opened at least one demo',
      hidden: true
    },
    {
      icon: MdEvent,
      title: 'Meetings Booked',
      value: agentSessions.filter(s => s.meetingBookedAt).length,
      unit: '',
      tooltip: 'Number of sessions where the visitor booked a meeting',
      hidden: true
    },
    {
      icon: MdDescription,
      title: 'Captured Leads',
      value: selectedAgent.leads || 0,
      unit: '',
      tooltip: 'Total number of leads captured by this agent',
      hidden: true
    }
  ]

  const sessionColumns = [
    {
      title: 'Visitor', key: 'visitor',
      render: (s) => {
        const flag = s.clientIpData && s.clientIpData.flag && s.clientIpData.flag.emoji
        const place = s.clientIpData && s.clientIpData.city
          ? `${s.clientIpData.city}, ${s.clientIpData.region || s.clientIpData.country || ''}`
          : (s.clientIpData && s.clientIpData.ip) || 'Unknown'
        const who = s.visitorName || s.visitorEmail
        return `${flag || ''} ${who ? `${who} — ` : ''}${place}`
      },
    },
    {
      title: 'Duration', key: 'duration',
      render: (s) => s.duration ? `${Math.round(moment.duration(s.duration, 'milliseconds').asSeconds())}s` : '—',
    },
    { title: 'Messages', dataIndex: 'messageCount', key: 'messageCount' },
    { title: 'Demos', dataIndex: 'demosOpenedCount', key: 'demosOpenedCount' },
    {
      title: 'Summary', key: 'summary', width: 320,
      render: (s) => <S.Summary title={s.summary || ''}>{s.summary || '—'}</S.Summary>,
    },
    {
      title: 'Intent', key: 'intent',
      render: (s) => (
        <React.Fragment>
          {s.intent ? <Tag color={INTENT_COLORS[s.intent]}>{s.intent}</Tag> : null}
          {s.qualified ? <Tag color="green">qualified</Tag> : null}
          {s.meetingBookedAt ? <Tag color="purple">booked</Tag> : null}
        </React.Fragment>
      ),
    },
    {
      title: 'Date', key: 'date',
      render: (s) => moment(s.startTimestamp).format('hh:mm A, D MMM YYYY'),
    },
  ]

  if (loading) {
    return <S.SpinnerWrapper><Spinner /></S.SpinnerWrapper>
  }

  return (
    <S.Wrapper>
      <S.ChartWrapper>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            {agentDocs.map(agent => (
              <Line key={agent._id} type="monotone" dataKey={String(agent._id)} stroke={mainColors.primaryColor}/>
            ))}
            <CartesianGrid stroke="#eeeeee"/>
            <XAxis
              dataKey={'startTimestamp'}
              tickFormatter={unixTime => moment(unixTime).format(viewFormat)}
              domain={[moment().valueOf(), moment().subtract(VIEW_TYPES_SUB_DAYS[currentViewType], 'day').valueOf()]}
              type="number"
            />
            <YAxis
              allowDecimals={false}
              dataKey="count"
              label={{ value: 'views', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip
              labelFormatter={unixTime => moment(unixTime).format('YYYY-MM-DD')}
              formatter={(value, name) => [value, agentNames[name] || '']}
            />
          </LineChart>
        </ResponsiveContainer>
      </S.ChartWrapper>

      <S.Panel className={!advanceInsights ? 'locked' : ''}>
        {selectedAgent ? (
          <DemoView
            demo={selectedAgent}
            advanceInsights={advanceInsights}
            backLabel="All Agents"
            metrics={agentMetrics}
            onOpen={() => navigate(`/workspace/${workspaceId}/aidemoagent/${selectedAgent._id}`)}
            onBack={() => setSelectedAgent(null)}
          >
            <S.Panel>
              <S.PanelTitle>Sessions</S.PanelTitle>
              <Table
                rowKey="_id"
                columns={sessionColumns}
                dataSource={agentSessions}
                pagination={{ position: 'bottom', size: 'small', pageSize: 25 }}
                onRow={(session) => ({
                  onClick: () => openTranscript(session),
                  style: { cursor: 'pointer' },
                })}
              />
            </S.Panel>
          </DemoView>
        ) : (
          <React.Fragment>
            <S.PanelTitle>Agents</S.PanelTitle>
            <Table
              rowKey="_id"
              columns={agentColumns}
              dataSource={agentDocs}
              onRow={(agent) => ({
                onClick: () => setSelectedAgent(agent),
                style: { cursor: 'pointer' },
              })}
              pagination={{
                position: 'bottom',
                size: 'small',
                showSizeChanger: true,
                showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`,
              }}
            />
          </React.Fragment>
        )}
      </S.Panel>

      <Modal
        open={!!drillIn}
        title="Session"
        footer={null}
        width={drillIn && drillIn.hasRecording ? 1100 : 640}
        destroyOnHidden
        onCancel={() => setDrillIn(null)}
      >
        {drillInLoading && <S.SpinnerWrapper><Spinner /></S.SpinnerWrapper>}
        {!drillInLoading && drillIn && drillIn.hasRecording && (
          <S.Replay>
            {advanceInsights ? (
              <ViewSession
                key={drillIn.session._id}
                workspaceId={workspaceId}
                sessionId={drillIn.session._id}
                sessionIndex={0}
                eventsUrl={`${ENV.STORIES_API}/workspaces/${workspaceId}/agents/${drillIn.session.agentId}/sessions/${drillIn.session._id}/recording`}
              />
            ) : (
              <S.Muted>Upgrade to unlock Session Recordings.</S.Muted>
            )}
          </S.Replay>
        )}
        {!drillInLoading && drillIn && drillIn.session && (drillIn.session.summary || flatFields(drillIn.session.fields).length > 0) && (
          <S.Insights>
            {drillIn.session.summary && <S.MessageContent>{drillIn.session.summary}</S.MessageContent>}
            <div>
              {drillIn.session.intent && <Tag color={INTENT_COLORS[drillIn.session.intent]}>intent: {drillIn.session.intent}</Tag>}
              {drillIn.session.qualified && <Tag color="green">qualified</Tag>}
              {drillIn.session.meetingBookedAt && <Tag color="purple">meeting booked</Tag>}
              {drillIn.session.recapViews ? <Tag>recap viewed {drillIn.session.recapViews}× · {(drillIn.session.recapViewerIps || []).length} other viewer(s)</Tag> : null}
              {(drillIn.session.topics || []).map(topic => <Tag key={topic} color="blue">{topic}</Tag>)}
            </div>
            {flatFields(drillIn.session.fields).length > 0 && (
              <S.Fields>
                {flatFields(drillIn.session.fields).map(([key, value]) => (
                  <React.Fragment key={key}>
                    <S.Muted>{key}</S.Muted>
                    <span>{String(value)}</span>
                  </React.Fragment>
                ))}
              </S.Fields>
            )}
            {(drillIn.session.unanswered || []).length > 0 && (
              <div>
                <S.Muted>Could not answer:</S.Muted>
                <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 13 }}>
                  {drillIn.session.unanswered.map((q, i) => <li key={i}>{q}</li>)}
                </ul>
              </div>
            )}
          </S.Insights>
        )}
        {!drillInLoading && drillIn && (
          <S.Transcript>
            {(drillIn.messages || []).map((message) => (
              <S.MessageRow key={message._id} $role={message.role}>
                <S.MessageRole>{message.role === 'user' ? 'Visitor' : 'Agent'}</S.MessageRole>
                <S.MessageContent>{message.content}</S.MessageContent>
                {(message.actions || []).map((action, i) => (
                  <Tag key={i} color="blue">
                    opened {action.name || 'demo'} · step {action.stepNumber}
                  </Tag>
                ))}
              </S.MessageRow>
            ))}
            {(drillIn.messages || []).length === 0 && <S.Muted>No messages in this session.</S.Muted>}

            <S.SectionTitle>Emails sent</S.SectionTitle>
            <SummaryEmailsList
              workspaceId={workspaceId}
              token={authToken}
              query={{ sessionId: drillIn.session._id }}
              emptyText="No emails sent for this session."
            />

            <S.SectionTitle>Events</S.SectionTitle>
            {(drillIn.events || []).map((event) => (
              <S.EventRow key={event._id}>
                <Tag>{event.type}</Tag>
                <S.Muted>{moment(event.timestamp).format('hh:mm:ss A')}</S.Muted>
              </S.EventRow>
            ))}
          </S.Transcript>
        )}
      </Modal>
    </S.Wrapper>
  )
}

const S = {
  Wrapper: styled.div`
    display: flex;
    flex-direction: column;
    gap: 20px;
  `,
  ChartWrapper: styled.div`
    padding: 20px;
    border: 2px solid var(--ld-surface, #F3F4F6);
    border-radius: 8px;

    .recharts-cartesian-axis-tick-value,
    .recharts-label {
      fill: #4b5563;
    }
  `,
  Panel: styled.div`
    padding: 20px;
    border: 2px solid var(--ld-surface, #F3F4F6);
    border-radius: 8px;

    &.locked .locked-cell-value {
      filter: blur(4px);
      user-select: none;
      pointer-events: none;
    }
  `,
  PanelTitle: styled.p`
    margin: 0px 0px 20px 0px;
    font-size: 1.3em;
    color: ${mainColors.primaryText};
    font-family: ${mainColors.fontFamily};
  `,
  SectionTitle: styled.p`
    margin: 10px 0 4px 0;
    font-size: 1.1em;
    font-weight: 600;
    color: #111827;
  `,
  SpinnerWrapper: styled.div`
    display: flex;
    justify-content: center;
    padding: 40px;
  `,
  Replay: styled.div`
    margin-bottom: 16px;
    overflow-x: auto;
  `,
  Summary: styled.div`
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    font-size: 12px;
    color: #374151;
  `,
  Insights: styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 14px;
    padding: 12px;
    background: #f9fafb;
    border-radius: 8px;
  `,
  Fields: styled.div`
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 2px 12px;
    font-size: 13px;
  `,
  Transcript: styled.div`
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-height: 60vh;
    overflow-y: auto;
  `,
  MessageRow: styled.div`
    background: ${props => props.$role === 'user' ? '#f3f4f6' : '#eef4ff'};
    border-radius: 8px;
    padding: 8px 12px;
  `,
  MessageRole: styled.div`
    font-size: 11px;
    font-weight: 600;
    color: #4b5563;
    text-transform: uppercase;
    margin-bottom: 2px;
  `,
  MessageContent: styled.div`
    font-size: 13px;
    color: #111827;
    white-space: pre-wrap;
  `,
  EventRow: styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
  `,
  Muted: styled.span`
    color: #5c6370;
    font-size: 12px;
  `,
}

export default AgentsView
