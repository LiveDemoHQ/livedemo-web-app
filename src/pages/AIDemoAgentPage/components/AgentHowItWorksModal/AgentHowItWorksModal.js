import React from 'react'
import styled from 'styled-components'
import { AudioOutlined, AimOutlined, ThunderboltOutlined, CheckOutlined } from '@ant-design/icons'
import { ModalStyles } from '../AgentConnectModal/AgentConnectModal'

// Modal 2 — "Here's how it works" (§7.3). Product copy, not author-editable.
const ROWS = [
  {
    icon: <AudioOutlined />,
    title: 'Ask by voice or text',
    text: "Talk to it or type — whatever's easiest.",
  },
  {
    icon: <AimOutlined />,
    title: "Tell it what you're solving",
    text: 'Share the goal or problem you have in mind.',
  },
  {
    icon: <ThunderboltOutlined />,
    title: 'Get the right content',
    text: 'Relevant demos, videos and PDFs, recommended live.',
  },
]

function AgentHowItWorksModal({ onGetStarted }) {
  return (
    <S.Card>
      <ModalStyles.Logo>LiveDemo</ModalStyles.Logo>
      <S.Kicker>SETTING UP YOUR DEMO SESSION</S.Kicker>
      <ModalStyles.Title>Here&apos;s how it works</ModalStyles.Title>

      <S.Rows>
        {ROWS.map((row, i) => (
          <S.Row key={i}>
            <S.IconCircle>{row.icon}</S.IconCircle>
            <div>
              <S.RowTitle>{row.title}</S.RowTitle>
              <S.RowText>{row.text}</S.RowText>
            </div>
          </S.Row>
        ))}
      </S.Rows>

      <S.Short>Ask by voice or text, and the right demo shows up as you go.</S.Short>

        <S.Footer>
        <ModalStyles.Status>
          <CheckOutlined style={{ color: '#22c55e' }} /> Ready when you are
        </ModalStyles.Status>
        <ModalStyles.Primary type="button" onClick={onGetStarted}>
          Get started
        </ModalStyles.Primary>
      </S.Footer>
    </S.Card>
  )
}

const compact = '@media (max-width: 600px), (max-height: 520px)'

const S = {
  Card: styled(ModalStyles.Card)`
    ${compact} {
      padding: 16px;
      max-height: calc(100vh - 24px);
      overflow: auto;

      h2 {
        font-size: 18px;
        margin-bottom: 8px;
      }
    }
  `,
  Kicker: styled.div`
    font-size: 11px;
    letter-spacing: 1.4px;
    text-transform: uppercase;
    color: #5c6370;
    margin-bottom: 8px;

    ${compact} {
      display: none;
    }
  `,
  Rows: styled.div`
    display: flex;
    flex-direction: column;
    gap: 10px;

    ${compact} {
      display: none;
    }
  `,
  Short: styled.p`
    display: none;
    margin: 0 0 16px;
    font-size: 14px;
    line-height: 1.4;
    color: #4b5563;

    ${compact} {
      display: block;
    }
  `,
  Row: styled.div`
    display: flex;
    align-items: center;
    gap: 14px;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    padding: 14px;

    @media (max-width: 480px), (max-height: 500px) {
      gap: 10px;
      padding: 10px;
    }
  `,
  IconCircle: styled.div`
    width: 40px;
    height: 40px;
    min-width: 40px;
    border-radius: 50%;
    background: #f3f4f6;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 17px;
    color: #374151;

    @media (max-width: 480px), (max-height: 500px) {
      width: 32px;
      height: 32px;
      min-width: 32px;
      font-size: 15px;
    }
  `,
  RowTitle: styled.div`
    font-size: 14px;
    font-weight: 600;
    color: #111827;
  `,
  RowText: styled.div`
    font-size: 13px;
    color: #4b5563;
  `,
  Footer: styled(ModalStyles.Footer)`
    ${compact} {
      margin-top: 0;

      > div:first-child {
        display: none;
      }

      button {
        width: 100%;
        min-height: 44px;
      }
    }
  `,
}

export default AgentHowItWorksModal
