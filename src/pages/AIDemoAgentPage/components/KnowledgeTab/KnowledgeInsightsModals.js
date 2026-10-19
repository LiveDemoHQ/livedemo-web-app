import React, { useEffect, useState } from 'react'
import styled from 'styled-components'
import Alert from 'antd/es/alert'
import Button from 'antd/es/button'
import Collapse from 'antd/es/collapse'
import Modal from 'antd/es/modal'
import Select from 'antd/es/select'
import Spin from 'antd/es/spin'
import 'antd/es/alert/style'
import 'antd/es/button/style'
import 'antd/es/collapse/style'
import 'antd/es/modal/style'
import 'antd/es/select/style'
import 'antd/es/spin/style'
import { showErrorsForResponse } from '../../../../utils/helperFunctions'

// "What the agent actually reads" for one source: per-page extracted text + thin-page warning
export function ExtractionPreviewModal({ source, onLoad, onClose }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    setData(null)
    if (!source) return
    onLoad(source._id).then(setData).catch((err) => {
      showErrorsForResponse(err)
      onClose()
    })
  }, [source && source._id])

  return (
    <Modal open={!!source} title={`What the agent reads: ${(source && source.title) || ''}`} onCancel={onClose} footer={null} width={760}>
      {!data ? <S.Center><Spin /></S.Center> : (
        <S.Col>
          <S.Meta>
            {data.pages.length} page{data.pages.length === 1 ? '' : 's'} · {data.totalChars.toLocaleString()} characters
            {data.source.lastCrawledAt ? ` · last read ${new Date(data.source.lastCrawledAt).toLocaleString()}` : ''}
          </S.Meta>
          {data.thinPages.length > 0 && (
            <Alert
              type="warning"
              showIcon
              message={`${data.thinPages.length} page${data.thinPages.length === 1 ? ' has' : 's have'} almost no text`}
              description="Usually a login wall, a page drawn in canvas/images, or content loaded on click. Add that content as text or an FAQ instead."
            />
          )}
          {data.truncated && <S.Meta>Showing the first part only.</S.Meta>}
          <Collapse
            size="small"
            items={data.pages.map((page, i) => ({
              key: String(i),
              label: (
                <S.PageLabel>
                  <span>{page.title || page.url || 'Content'}</span>
                  <S.Chars $thin={page.chars < 300}>{page.chars.toLocaleString()} chars</S.Chars>
                </S.PageLabel>
              ),
              children: (
                <S.Col>
                  {page.url && <a href={page.url} target="_blank" rel="noopener noreferrer">{page.url}</a>}
                  <S.Text>{page.text || '(unchanged since the last crawl, text kept from before)'}</S.Text>
                </S.Col>
              )
            }))}
          />
        </S.Col>
      )}
    </Modal>
  )
}

// Weekly report of questions the agent could not answer, grouped by topic. "Add FAQ" drafts an answer.
export function KnowledgeGapsModal({ open, onLoad, onDraft, onAddFaq, onClose }) {
  const [days, setDays] = useState(7)
  const [data, setData] = useState(null)
  const [drafting, setDrafting] = useState('')

  useEffect(() => {
    if (!open) return
    setData(null)
    onLoad(days).then(setData).catch((err) => {
      showErrorsForResponse(err)
      setData({ groups: [], totalQuestions: 0 })
    })
  }, [open, days])

  function addFaq(group) {
    setDrafting(group.question)
    onDraft(group.question)
      .then(draft => onAddFaq({ title: `FAQ: ${group.topic}`, q: draft.q, a: draft.a }))
      .catch(showErrorsForResponse)
      .then(() => setDrafting(''))
  }

  return (
    <Modal open={open} title="Knowledge gaps" onCancel={onClose} footer={null} width={720}>
      <S.Col>
        <S.Toolbar>
          <S.Meta>Questions visitors asked that the agent could not answer from your knowledge.</S.Meta>
          <Select
            size="small"
            value={days}
            onChange={setDays}
            options={[{ value: 7, label: 'Last 7 days' }, { value: 30, label: 'Last 30 days' }, { value: 90, label: 'Last 90 days' }]}
          />
        </S.Toolbar>
        {!data ? <S.Center><Spin /></S.Center> : data.groups.length === 0 ? (
          <S.Meta>No unanswered questions in this period. Summaries are written when sessions end, so new ones show up within ~15 minutes.</S.Meta>
        ) : data.groups.map(group => (
          <S.Group key={group.topic + group.question}>
            <S.GroupHead>
              <div>
                <S.Topic>{group.topic}</S.Topic>
                <S.Meta>{group.count} question{group.count === 1 ? '' : 's'} · {group.sessions} session{group.sessions === 1 ? '' : 's'}</S.Meta>
              </div>
              <Button size="small" type="primary" loading={drafting === group.question} onClick={() => addFaq(group)}>
                Add FAQ
              </Button>
            </S.GroupHead>
            <S.Examples>
              {group.examples.map((example, i) => <li key={i}>{example}</li>)}
            </S.Examples>
          </S.Group>
        ))}
      </S.Col>
    </Modal>
  )
}

const S = {
  Col: styled.div`
    display: flex;
    flex-direction: column;
    gap: 10px;
  `,
  Center: styled.div`
    display: flex;
    justify-content: center;
    padding: 30px;
  `,
  Meta: styled.div`
    font-size: 12px;
    color: #4b5563;
  `,
  Toolbar: styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  `,
  PageLabel: styled.div`
    display: flex;
    justify-content: space-between;
    gap: 8px;
  `,
  Chars: styled.span`
    font-size: 12px;
    color: ${p => (p.$thin ? '#d97706' : '#6b7280')};
    white-space: nowrap;
  `,
  Text: styled.pre`
    max-height: 320px;
    overflow: auto;
    margin: 0;
    padding: 10px;
    background: #f9fafb;
    border-radius: 6px;
    font-size: 12px;
    white-space: pre-wrap;
  `,
  Group: styled.div`
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 10px 12px;
  `,
  GroupHead: styled.div`
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  `,
  Topic: styled.div`
    font-weight: 600;
    font-size: 14px;
  `,
  Examples: styled.ul`
    margin: 6px 0 0;
    padding-left: 18px;
    font-size: 13px;
    color: #374151;
  `
}
