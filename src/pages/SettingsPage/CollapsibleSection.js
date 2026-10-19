import React, { useId, useState } from 'react'
import styled from 'styled-components'
import { DownOutlined } from '@ant-design/icons'

// Settings sub-section: the header (title + description) toggles the body, collapsed by default
function CollapsibleSection({ header, children }) {
  const [open, setOpen] = useState(false)
  const bodyId = useId()

  function onKeyDown(e) {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return

    e.preventDefault()
    setOpen(!open)
  }

  return (
    <S.Root>
      <S.Header
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen(!open)}
        onKeyDown={onKeyDown}
      >
        <S.HeaderText>{header}</S.HeaderText>
        <S.Chevron $open={open}><DownOutlined /></S.Chevron>
      </S.Header>
      <S.Body id={bodyId} $open={open}>
        <S.BodyInner>{children}</S.BodyInner>
      </S.Body>
    </S.Root>
  )
}

const S = {
  // gap is inherited from the section wrapper so the body keeps the wrapper's spacing
  Root: styled.div`
    gap: inherit;
  `,
  Header: styled.div`
    display: flex;
    align-items: flex-start;
    gap: 12px;
    cursor: pointer;
    user-select: none;
    border-radius: 8px;
    outline: none;

    &:focus-visible {
      box-shadow: 0 0 0 2px rgba(64, 120, 255, 0.4);
    }

    &:hover h3 {
      opacity: 0.8;
    }
  `,
  HeaderText: styled.div`
    flex: 1;
    min-width: 0;
  `,
  Chevron: styled.span`
    flex: none;
    margin-top: 4px;
    font-size: 12px;
    color: #6b7280;
    transform: rotate(${p => (p.$open ? '180deg' : '0deg')});
    transition: transform 0.25s ease;
  `,
  // grid-template-rows 0fr -> 1fr animates to the content's natural height; visibility keeps the collapsed body out of tab order
  Body: styled.div`
    display: grid;
    gap: inherit;
    grid-template-rows: ${p => (p.$open ? '1fr' : '0fr')};
    opacity: ${p => (p.$open ? 1 : 0)};
    visibility: ${p => (p.$open ? 'visible' : 'hidden')};
    transition: grid-template-rows 0.3s ease, opacity 0.25s ease, visibility 0s linear ${p => (p.$open ? '0s' : '0.3s')};

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
  // The empty ::before item puts one wrapper gap between the header and the first child
  BodyInner: styled.div`
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: inherit;
    min-height: 0;
    overflow: hidden;

    &::before {
      content: '';
    }
  `
}

export default CollapsibleSection
