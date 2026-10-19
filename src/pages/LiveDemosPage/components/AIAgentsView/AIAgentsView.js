import React from 'react'
import styled from 'styled-components'
import { useNavigate } from 'react-router-dom'
import Modal from 'antd/es/modal'
import Switch from 'antd/es/switch'
import 'antd/es/modal/style'
import 'antd/es/switch/style'
import { PlusOutlined } from '@ant-design/icons'
import mainColors from '../../../../constants/mainColors'
import Spinner from '../../../../components/Spinner/Spinner'
import { copyToClipboard, showCopiedNotification } from '../../../../components/ShareDropdown/ShareDropdown.js'
import LibraryCard from '../DemoTags/LibraryCard.js'
import useShareOrigin from '../../../../utils/shareOrigin.js'

const { confirm } = Modal

// Card grid for the AI Agents tab (§5.1). Click opens the agent editor.
function AIAgentsView({
  agents,
  workspaceId,
  onCreate,
  onDelete,
  onSetPublished,
  catalog,
  selecting,
  selectedIds,
  onToggleSelect,
  onToggleTag
}) {
  const navigate = useNavigate()
  const origin = useShareOrigin()

  if (agents === null) {
    return <S.SpinnerWrapper><Spinner /></S.SpinnerWrapper>
  }

  return (
    <S.Grid>
      <S.CreateCard onClick={onCreate}>
        <PlusOutlined style={{ fontSize: 22 }} />
        <span>New AI Demo Agent</span>
      </S.CreateCard>

      {agents.map((agent) => (
        <LibraryCard
          key={agent._id}
          name={agent.name || 'Untitled agent'}
          image={agent.avatarUrl}
          date={agent.updatedAt || agent.createdAt}
          catalog={catalog}
          itemTags={agent.tags}
          selecting={selecting}
          selected={(selectedIds || []).some((id) => String(id) === String(agent._id))}
          onSelect={() => onToggleSelect(agent._id)}
          onOpen={() => navigate(`/workspace/${workspaceId}/aidemoagent/${agent._id}`)}
          onCopyLink={() => {
            copyToClipboard(`${origin}/agents/${agent._id}`)
            showCopiedNotification()
          }}
          onToggleTag={(tagId) => onToggleTag(agent, tagId)}
          footer={(
            <S.Publish onClick={(e) => e.stopPropagation()}>
              <Switch
                size="small"
                checked={!!agent.isPublished}
                onChange={(checked) => onSetPublished(agent, checked)}
              />
              <span>{agent.isPublished ? 'Published' : 'Draft'}</span>
            </S.Publish>
          )}
          menuItems={[
            {
              label: 'Open',
              onClick: () => navigate(`/workspace/${workspaceId}/aidemoagent/${agent._id}`)
            },
            {
              label: 'Delete',
              danger: true,
              onClick: () => {
                confirm({
                  title: `Are you sure you want to delete "${agent.name}"?`,
                  okText: 'Confirm',
                  okButtonProps: { danger: true },
                  cancelText: 'Cancel',
                  onOk: () => onDelete(agent)
                })
              }
            }
          ]}
        />
      ))}
    </S.Grid>
  )
}

const S = {
  Grid: styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 20px;
    align-items: start;
    margin-top: 20px;
  `,
  CreateCard: styled.button`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 220px;
    border: 2px dashed #d1d5db;
    border-radius: 12px;
    background: ${mainColors.surfaceColor};
    color: ${mainColors.primaryColor};
    font-size: 14px;
    cursor: pointer;

    &:hover {
      border-color: ${mainColors.primaryColor};
    }
  `,
  Publish: styled.span`
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
    font-size: 12px;
    color: #4b5563;
  `,
  SpinnerWrapper: styled.div`
    display: flex;
    justify-content: center;
    padding: 60px;
  `,
}

export default AIAgentsView
