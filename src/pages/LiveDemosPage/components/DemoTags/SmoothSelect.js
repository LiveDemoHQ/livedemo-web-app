import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import mainColors from '../../../../constants/mainColors'

function SmoothSelect({ value, onChange, options, placeholder, ariaLabel }) {
    const [open, setOpen] = useState(false)
    const rootRef = useRef(null)
    const current = options.find((option) => option.value && option.value === value)

    useEffect(() => {
        if (!open) {

            return
        }
        function onPointerDown(event) {
            if (rootRef.current && !rootRef.current.contains(event.target)) {

                setOpen(false)
            }
        }
        function onKey(event) {
            if (event.key === 'Escape') {

                setOpen(false)
            }
        }
        document.addEventListener('mousedown', onPointerDown)
        document.addEventListener('keydown', onKey)
        return () => {
            document.removeEventListener('mousedown', onPointerDown)
            document.removeEventListener('keydown', onKey)
        }
    }, [open])

    return (
        <Root ref={rootRef}>
            <Trigger
                type="button"
                aria-label={ariaLabel}
                aria-expanded={open}
                $open={open}
                onClick={() => setOpen((was) => !was)}
            >
                <Value $placeholder={!current}>{current ? current.label : placeholder}</Value>
                <Chevron viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </Chevron>
            </Trigger>
            {open && (
                <Menu role="listbox">
                    {options.map((option) => (
                        <Option
                            key={option.value || 'any'}
                            type="button"
                            role="option"
                            aria-selected={option.value === value}
                            $on={option.value === value}
                            onClick={() => {
                                onChange(option.value)
                                setOpen(false)
                            }}
                        >
                            {option.label}
                        </Option>
                    ))}
                </Menu>
            )}
        </Root>
    )
}

const Root = styled.div`
    position: relative;
    min-width: 180px;
`

const Trigger = styled.button`
    box-sizing: border-box;
    width: 100%;
    height: 46px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0 14px;
    border-radius: 14px;
    border: 1px solid ${(p) => (p.$open ? mainColors.primaryColor : '#ddd')};
    background: white;
    color: ${mainColors.primaryText};
    font-size: 14px;
    cursor: pointer;
    box-shadow: ${(p) => (p.$open ? '0 0 0 3px rgba(16, 112, 255, 0.12)' : 'none')};
    transition: border-color 200ms ease, box-shadow 200ms ease;

    &:hover {
        border-color: ${mainColors.primaryColor};
    }
`

const Value = styled.span`
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: ${(p) => (p.$placeholder ? '#9ca3af' : 'inherit')};
`

const Chevron = styled.svg`
    width: 12px;
    height: 12px;
    flex-shrink: 0;
    color: #6b7280;
`

const Menu = styled.div`
    position: absolute;
    z-index: 30;
    top: calc(100% + 6px);
    left: 0;
    right: 0;
    max-height: 240px;
    overflow: auto;
    padding: 4px;
    border-radius: 14px;
    border: 1px solid rgba(0, 0, 0, 0.06);
    background: white;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    animation: smoothSelectIn 160ms ease;

    @keyframes smoothSelectIn {
        from {
            opacity: 0;
            transform: translateY(-4px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
`

const Option = styled.button`
    width: 100%;
    display: block;
    text-align: left;
    border: none;
    border-radius: 10px;
    padding: 8px 10px;
    background: ${(p) => (p.$on ? 'rgba(16, 112, 255, 0.1)' : 'transparent')};
    color: ${(p) => (p.$on ? mainColors.primaryColor : mainColors.primaryText)};
    font-size: 14px;
    font-weight: ${(p) => (p.$on ? 600 : 500)};
    cursor: pointer;

    &:hover {
        background: ${(p) => (p.$on ? 'rgba(16, 112, 255, 0.14)' : 'rgba(17, 24, 39, 0.05)')};
    }
`

export default SmoothSelect
