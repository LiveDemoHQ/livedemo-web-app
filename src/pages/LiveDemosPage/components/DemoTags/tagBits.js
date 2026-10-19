import React from 'react'
import styled from 'styled-components'

const COLORS = ['#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#e0e7ff', '#ffedd5']

export function tagColor(name) {
    let n = 0
    const text = String(name || '')
    for (let i = 0; i < text.length; i++) {

        n = (n + text.charCodeAt(i)) % COLORS.length
    }
    return COLORS[n]
}

export function tagsOf(ids, catalog) {
    return (ids || [])
        .map((id) => (catalog || []).find((tag) => String(tag._id) === String(id)))
        .filter(Boolean)
}

export function TagChips({ ids, catalog }) {
    const named = tagsOf(ids, catalog)
    if (!named.length) {

        return null
    }
    const shown = named.slice(0, 2)
    return (
        <Chips>
            {shown.map((tag) => (
                <Chip key={tag._id} $bg={tagColor(tag.name)} title={tag.name}>{tag.name}</Chip>
            ))}
            {named.length > 2 && <Chip>+{named.length - 2}</Chip>}
        </Chips>
    )
}

export function TagMenu({ catalog, itemTags, onToggle }) {
    const ids = (itemTags || []).map(String)
    if (!catalog.length) {

        return null
    }
    return catalog.map((tag) => (
        <Item key={tag._id} onClick={(e) => { e.stopPropagation(); onToggle(tag._id) }}>
            <Mark>{ids.includes(String(tag._id)) ? '✓' : ''}</Mark>
            <Name>{tag.name}</Name>
        </Item>
    ))
}

const Chips = styled.span`
    display: flex;
    justify-content: flex-end;
    gap: 4px;
    min-width: 0;
    margin-left: auto;
`

const Chip = styled.span`
    max-width: 72px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 2px 6px;
    border-radius: 999px;
    background: ${(p) => p.$bg || '#f3f4f6'};
    color: #374151;
    font-size: 10px;
    font-weight: 600;
    line-height: 16px;
`

const Item = styled.div`
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding: 6px 10px;
    font-size: 0.8125rem;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;

    &:hover {
        background: rgba(150, 150, 150, 0.12);
    }
`

const Name = styled.span`
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
`

const Mark = styled.span`
    width: 12px;
    color: #2563eb;
    font-size: 12px;
`

