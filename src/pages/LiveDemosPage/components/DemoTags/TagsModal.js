import React, { useState } from 'react'
import styled from 'styled-components'
import Modal from 'antd/es/modal'
import 'antd/es/modal/style'
import mainColors from '../../../../constants/mainColors'
import { tagColor } from './tagBits.js'

function TagsModal({ open, tags, onClose, onCreate, onDelete }) {
    const [name, setName] = useState('')
    const [busy, setBusy] = useState(false)

    function create() {
        const next = name.trim()
        if (!next || busy) {

            return
        }
        setBusy(true)
        Promise.resolve(onCreate(next))
            .then(() => setName(''))
            .finally(() => setBusy(false))
    }

    return (
        <Modal
            title="Tags"
            open={open}
            onCancel={onClose}
            footer={null}
        >
            <CreateRow>
                <NameInput
                    value={name}
                    maxLength={40}
                    placeholder="New tag"
                    aria-label="New tag"
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') create() }}
                />
                <CreateButton type="button" disabled={busy || !name.trim()} onClick={create}>
                    Create
                </CreateButton>
            </CreateRow>
            {!tags.length && <Empty>No tags yet.</Empty>}
            <List>
                {tags.map((tag) => (
                    <Row key={tag._id}>
                        <Swatch $bg={tagColor(tag.name)} />
                        <TagName>{tag.name}</TagName>
                        <Remove type="button" onClick={() => onDelete(tag)}>Delete</Remove>
                    </Row>
                ))}
            </List>
        </Modal>
    )
}

const CreateRow = styled.div`
    display: flex;
    gap: 8px;
    margin-bottom: 16px;
`

const NameInput = styled.input`
    flex: 1;
    height: 36px;
    border: 1px solid #ddd;
    border-radius: 10px;
    padding: 0 12px;
    font-size: 14px;
    outline: none;

    &:focus {
        border-color: ${mainColors.primaryColor};
        box-shadow: 0 0 0 3px rgba(16, 112, 255, 0.12);
    }
`

const CreateButton = styled.button`
    height: 36px;
    padding: 0 14px;
    border: none;
    border-radius: 10px;
    background: ${mainColors.primaryColor};
    color: white;
    font-weight: 600;
    cursor: pointer;

    &:disabled {
        opacity: 0.5;
        cursor: default;
    }
`

const List = styled.div`
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 320px;
    overflow: auto;
`

const Row = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 4px;
`

const Swatch = styled.span`
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: ${(p) => p.$bg};
    flex-shrink: 0;
`

const TagName = styled.span`
    flex: 1;
    font-size: 14px;
    color: ${mainColors.primaryText};
`

const Remove = styled.button`
    border: none;
    background: transparent;
    color: #dc2626;
    cursor: pointer;
    font-size: 13px;
`

const Empty = styled.p`
    margin: 0 0 8px;
    color: #4b5563;
    font-size: 13px;
`

export default TagsModal
