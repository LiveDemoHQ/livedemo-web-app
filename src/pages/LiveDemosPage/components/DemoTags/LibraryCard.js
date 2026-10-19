import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import mainColors from '../../../../constants/mainColors'
import { TagChips, TagMenu } from './tagBits.js'

function formatRelativeDate(dateString) {
    if (!dateString) {

        return ''
    }
    const date = new Date(dateString)
    const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays <= 0) return 'Edited today'
    if (diffDays === 1) return 'Edited yesterday'
    if (diffDays < 30) return `Edited ${diffDays} days ago`
    if (diffDays < 60) return 'Edited 1 month ago'
    const months = Math.floor(diffDays / 30)
    if (months < 12) return `Edited ${months} months ago`
    const years = Math.floor(months / 12)
    return `Edited ${years} year${years > 1 ? 's' : ''} ago`
}

function LibraryCard({
    name,
    image,
    date,
    catalog,
    itemTags,
    onToggleTag,
    selecting,
    selected,
    onSelect,
    onOpen,
    menuItems,
    footer,
    onCopyLink
}) {
    const [menuOpen, setMenuOpen] = useState(false)
    const [imageError, setImageError] = useState(false)
    const menuRef = useRef(null)

    useEffect(() => {
        if (!menuOpen) {

            return
        }
        function onDown(e) {
            if (menuRef.current && !menuRef.current.contains(e.target)) {

                setMenuOpen(false)
            }
        }
        document.addEventListener('mousedown', onDown)
        return () => document.removeEventListener('mousedown', onDown)
    }, [menuOpen])

    function onCardClick() {
        if (selecting) {

            onSelect()
            return
        }
        onOpen()
    }

    return (
        <Root data-selected={selected ? 'true' : 'false'} data-menu-open={menuOpen ? 'true' : 'false'} onClick={onCardClick}>
            <Thumb>
                <Frame>
                    {image && !imageError ? (
                        <Img src={image} alt="" onError={() => setImageError(true)} />
                    ) : (
                        <Fallback>{(name || 'D')[0].toUpperCase()}</Fallback>
                    )}
                </Frame>
                {selecting && <Mark $on={selected} />}
                <MenuWrap ref={menuRef} className="hover-actions">
                    <Actions>
                        {onCopyLink && (
                            <IconBtn
                                type="button"
                                aria-label="Copy share link"
                                title="Copy share link"
                                onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onCopyLink() }}
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path
                                        fill="none"
                                        stroke="currentColor"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                        d="m12.708 18.364-1.415 1.414a5 5 0 1 1-7.07-7.07l1.413-1.415m12.728 1.414 1.415-1.414a5 5 0 0 0-7.071-7.071l-1.415 1.414M8.5 15.5l7-7"
                                    />
                                </svg>
                            </IconBtn>
                        )}
                        <IconBtn
                            type="button"
                            aria-label="More options"
                            aria-expanded={menuOpen}
                            onClick={(e) => { e.stopPropagation(); setMenuOpen((open) => !open) }}
                        >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <circle cx="6" cy="12" r="1.4" fill="currentColor" />
                                <circle cx="12" cy="12" r="1.4" fill="currentColor" />
                                <circle cx="18" cy="12" r="1.4" fill="currentColor" />
                            </svg>
                        </IconBtn>
                    </Actions>
                    {menuOpen && (
                        <Menu onClick={(e) => e.stopPropagation()}>
                            {(menuItems || []).map((item) => (
                                <MenuItem
                                    key={item.label}
                                    data-danger={item.danger ? 'true' : 'false'}
                                    onClick={(e) => { e.stopPropagation(); setMenuOpen(false); item.onClick() }}
                                >
                                    {item.label}
                                </MenuItem>
                            ))}
                            {!!(catalog && catalog.length) && (
                                <>
                                    <MenuLabel>Add tag</MenuLabel>
                                    <TagMenu catalog={catalog} itemTags={itemTags} onToggle={onToggleTag} />
                                </>
                            )}
                        </Menu>
                    )}
                </MenuWrap>
            </Thumb>
            <Body>
                <Title title={name}>{name}</Title>
                <DateText>{formatRelativeDate(date)}</DateText>
                <Bottom>
                    {footer}
                    <TagChips ids={itemTags} catalog={catalog} />
                </Bottom>
            </Body>
        </Root>
    )
}

const Root = styled.div`
    position: relative;
    border-radius: 12px;
    background: ${mainColors.surfaceColor};
    cursor: pointer;
    display: flex;
    flex-direction: column;
    box-shadow: 0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04);
    border: 2px solid transparent;
    overflow: visible;
    transition: box-shadow 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275), border-color 0.2s ease;

    &:hover {
        box-shadow: 0 8px 24px rgba(0,0,0,0.12);
        border-color: ${mainColors.primaryColor};
    }

    &:hover .hover-actions {
        opacity: 1;
        visibility: visible;
    }

    &[data-selected='true'] {
        border-color: ${mainColors.primaryColor};
    }

    &[data-menu-open='true'] {
        z-index: 20;
    }

    &[data-menu-open='true'] .hover-actions {
        opacity: 1;
        visibility: visible;
    }
`

const Thumb = styled.div`
    position: relative;
    width: 100%;
    min-height: 0;
    flex: none;

    &::before {
        content: '';
        display: block;
        padding-bottom: 66.67%;
    }
`

const Frame = styled.div`
    position: absolute;
    top: 4px;
    right: 4px;
    bottom: 0;
    left: 4px;
    overflow: hidden;
    border-radius: 8px;
`

const Img = styled.img`
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
`

const Fallback = styled.div`
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, ${mainColors.primaryColor} 0%, ${mainColors.primaryColorDarker} 100%);
    color: white;
    font-size: 2.5rem;
    font-weight: 600;
`

const Mark = styled.span`
    position: absolute;
    top: 12px;
    left: 12px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 2px solid white;
    background: ${(p) => (p.$on ? mainColors.primaryColor : 'rgba(17,24,39,0.35)')};
    box-shadow: 0 1px 3px rgba(0,0,0,0.25);
`

const MenuWrap = styled.div`
    position: absolute;
    inset: 0;
    z-index: 30;
    pointer-events: none;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.2s ease, visibility 0.2s ease;
`

const Actions = styled.div`
    position: absolute;
    top: 12px;
    right: 12px;
    display: flex;
    gap: 4px;
    pointer-events: auto;
`

const IconBtn = styled.button`
    width: 24px;
    height: 24px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    pointer-events: auto;
    border: none;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.95);
    color: #111827;
    cursor: pointer;
    box-shadow: 0 1px 3px rgba(0,0,0,0.12);

    svg {
        width: 16px;
        height: 16px;
        display: block;
    }
`

const Menu = styled.div`
    position: absolute;
    top: 40px;
    right: 12px;
    box-sizing: border-box;
    width: max-content;
    max-width: calc(100% - 24px);
    max-height: 280px;
    overflow: auto;
    pointer-events: auto;
    background: ${mainColors.surfaceColor};
    border-radius: 10px;
    border: 1px solid rgba(0,0,0,0.07);
    box-shadow: 0 8px 24px rgba(0,0,0,0.12);
    padding: 4px;
    z-index: 50;
`

const MenuItem = styled.div`
    padding: 6px 10px;
    font-size: 0.8125rem;
    font-weight: 500;
    border-radius: 6px;
    cursor: pointer;
    white-space: nowrap;

    &:hover {
        background: rgba(150, 150, 150, 0.12);
    }

    &[data-danger='true'] {
        color: #dc2626;
    }
`

const MenuLabel = styled.div`
    margin: 4px 4px 2px;
    padding: 6px 8px 2px;
    border-top: 1px solid rgba(0,0,0,0.06);
    font-size: 11px;
    font-weight: 600;
    color: #6b7280;
`

const Body = styled.div`
    display: flex;
    flex-direction: column;
    padding: 12px;
    gap: 6px;
`

const Title = styled.div`
    font-size: 0.875rem;
    font-weight: 600;
    color: ${mainColors.primaryText};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
`

const DateText = styled.div`
    font-size: 0.75rem;
    color: #4b5563;
    min-height: 1.25em;
`

const Bottom = styled.div`
    display: flex;
    align-items: center;
    min-height: 22px;
`

export default LibraryCard
