import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import axios from 'axios'
import moment from 'moment'
import { connect } from 'react-redux'
import { toast } from 'react-hot-toast'
import Switch from 'antd/es/switch'
import Select from 'antd/es/select'
import Input from 'antd/es/input'
import 'antd/es/switch/style'
import 'antd/es/select/style'
import 'antd/es/input/style'
import {
    MdSettings,
    MdKeyboardArrowUp,
    MdKeyboardArrowDown,
    MdKeyboardArrowLeft,
    MdKeyboardArrowRight,
    MdFilterCenterFocus,
    MdZoomIn,
    MdZoomOut
} from 'react-icons/md'

import * as ENV from '../../config.json'
import Colors from '../../constants/mainColors'
import IconTextButton from '../IconTextButton/IconTextButton'
import TippyPremium from '../TippyPremium/TippyPremium'
import { SD, copyToClipboard, showCopiedNotification } from './ShareDropdown'
import createLauncher, { isVideoUrl } from '../../embedSdk/launcher.js'
import useShareOrigin from '../../utils/shareOrigin.js'

// Agent editor's Share dropdown — same card/rows/tabs as the story ShareDropdown,
// with website-embed (livedemo-embed.js) options instead of custom links.

const SDK_SRC = ['dev', 'local'].includes(ENV.ENV)
    ? 'http://localhost.mine:8082/embedSdk.bundle.js'
    : 'https://livedemo-cdn.s3.us-east-1.amazonaws.com/static/livedemo-embed.js'
const QUEUE_STUB = '<script>window.LiveDemo=window.LiveDemo||function(){(LiveDemo.q=LiveDemo.q||[]).push(arguments)}</script>'

const TAB_KEYS = {
    embed: 'embed',
    settings: 'settings'
}

const BUTTON_STYLES = {
    boxShadow: 'none',
    justifyContent: 'space-between',
    width: 'auto',
    height: '30px',
    borderRadius: '6px'
}
const TEXT_STYLES = {
    fontSize: '0.9em',
    color: 'var(--ld-text, #111)'
}

function SmallButton({ text, onClick, disabled, img = null }) {
    return (
        <IconTextButton
            loading={false}
            onClick={onClick}
            disabled={disabled}
            img={img}
            text={text}
            textStyles={TEXT_STYLES}
            buttonStyles={BUTTON_STYLES}
        />
    )
}

function copy(text) {
    copyToClipboard(text)
    showCopiedNotification()
}

// Popups go to the Tippy root: inside the scrolling form they get clipped and covered by later rows,
// and in document.body a click on an option would count as "outside" and close the Share menu
const popupInPlace = trigger => trigger.closest('[data-tippy-root]') || trigger.parentNode

// % the avatar pill position arrows move the face per click
const FACE_STEP = 3
const FACE_ZOOM_STEP = 10

// Animated CSS spheres drawn by embedSdk/launcher.js
const SPHERE_OPTIONS = [
    { value: 'orb', label: 'AI sphere' },
    { value: 'glow', label: 'Glow sphere' },
    { value: 'aurora', label: 'Aurora sphere' },
    { value: 'plasma', label: 'Plasma sphere' },
    { value: 'pulse', label: 'Pulse sphere' },
    { value: 'blue', label: 'Blue sphere' }
]

const EMBED_TYPES = [
    { value: 'pill', label: 'Email pill' },
    { value: 'bubble', label: 'Chat bubble' },
    { value: 'smartbar', label: 'Smart search bar' },
    { value: 'button', label: 'Button trigger' },
    { value: 'inline', label: 'Inline (iframe)' }
]
const TYPE_TO_LAUNCHER = {
    bubble: 'bubble',
    pill: 'pill',
    smartbar: 'smartbar',
    button: 'none'
}
const LAUNCHER_TO_TYPE = {
    bubble: 'bubble',
    pill: 'pill',
    smartbar: 'smartbar',
    none: 'button'
}

// Free-text tags with no popup. rc-select only hides the placeholder while open, so do it while typing.
function TagsInput({ placeholder, onChange, ...props }) {
    const [typing, setTyping] = useState(false)
    return (
        <Select
            {...props}
            mode="tags"
            style={{ width: '100%' }}
            open={false}
            getPopupContainer={popupInPlace}
            placeholder={typing ? undefined : placeholder}
            onSearch={value => setTyping(!!value)}
            onBlur={() => setTyping(false)}
            onChange={(value) => {
                setTyping(false)
                onChange(value)
            }}
        />
    )
}

const AgentShareDropdown = ({ agent, workspaceId, demos = [], patchAgent, setPublished, onAgentUpdate, authData }) => {
    const embed = agent.embed || {}
    const featureFlags = authData.featureFlags || {}
    const canRemoveBranding = featureFlags.allowRemoveWatermark === true
    const origin = useShareOrigin()
    const shareUrl = `${origin}/agents/${agent._id}`

    const [activeTab, setActiveTab] = useState(TAB_KEYS.embed)
    const [customizing, setCustomizing] = useState(null)
    const [isPublishing, setIsPublishing] = useState(false)
    // 'inline' is an iframe, not a launcher, so it only lives here; the rest is embed.launcher
    const [embedType, setEmbedType] = useState(LAUNCHER_TO_TYPE[embed.launcher] || 'pill')

    // No data-launcher: the type picked here is read live, so switching needs no site change
    function sdkSnippet() {
        return `<script\n    src="${SDK_SRC}"\n    data-agent-id="${agent._id}"\n    async></script>`
    }

    function pickType(type) {
        setEmbedType(type)
        const launcher = TYPE_TO_LAUNCHER[type]
        if (launcher && launcher !== embed.launcher) patchAgent({ embed: { launcher } }).catch(() => {})
    }

    function copySdk(code) {
        copy(code)
        if (embed.enabled) return
        patchAgent({ embed: { enabled: true } })
            .then(() => toast.success('Website widget turned on'))
            .catch(() => {})
    }

    const inlineCode = '<div style="position: relative; padding-bottom: 62.5%; height: 0;">\n' +
        `    <iframe src="${ENV.STORIES_API}/agents/${agent._id}/player" frameBorder="0" loading="lazy"\n` +
        '            allow="microphone; autoplay; clipboard-write; fullscreen"\n' +
        '            style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border-radius: 6px;"></iframe>\n' +
        '</div>'
    const buttonCode = `${QUEUE_STUB}\n${sdkSnippet()}\n\n<button data-livedemo-open>Talk to our demo agent</button>`

    const embedTab = (
        <S.Form>
            <S.Field>
                <S.Label>Embed type</S.Label>
                <Select
                    size="small"
                    style={{ width: 170 }}
                    styles={{ popup: { root: { zIndex: 10000 } } }}
                    value={embedType}
                    getPopupContainer={popupInPlace}
                    options={EMBED_TYPES}
                    onChange={pickType}
                />
            </S.Field>
            <S.Field>
                <S.Label>{embedType === 'inline' ? 'Iframe code' : 'Install code'}</S.Label>
                <S.Actions>
                    {embedType === 'inline' || agent.isPublished ? null : <S.Hint>Publish first</S.Hint>}
                    {embedType === 'inline'
                        ? <SmallButton text="Copy code" onClick={() => copy(inlineCode)} />
                        : <SmallButton text="Copy code" disabled={!agent.isPublished} onClick={() => copySdk(embedType === 'button' ? buttonCode : sdkSnippet())} />}
                </S.Actions>
            </S.Field>
            {embedType === 'inline' ? null : (
                <CustomizeView
                    key={embedType}
                    kind={embedType}
                    agent={agent}
                    workspaceId={workspaceId}
                    demos={demos}
                    authData={authData}
                    patchAgent={patchAgent}
                    onAgentUpdate={onAgentUpdate}
                    sdkSnippet={sdkSnippet}
                />
            )}
        </S.Form>
    )

    const settingsTab = (
        <S.Form>
            <S.Field>
                <S.FieldText>
                    <SD.TitleText style={{ fontSize: '1em' }}>Show on my website</SD.TitleText>
                    <SD.DescText>Turn off to hide every installed widget</SD.DescText>
                </S.FieldText>
                <Switch
                    checked={!!embed.enabled}
                    disabled={!agent.isPublished}
                    onChange={enabled => patchAgent({ embed: { enabled } }).catch(() => {})}
                />
            </S.Field>
            <S.FieldText>
                <SD.TitleText style={{ fontSize: '1em' }}>Installed on</SD.TitleText>
                <SD.DescText>
                    {embed.lastSeen ? `${embed.lastSeen.pageUrl || 'Unknown page'} · ${moment(embed.lastSeen.at).fromNow()}` : 'Not installed yet'}
                </SD.DescText>
            </S.FieldText>
            <S.Label>Allowed domains</S.Label>
            <TagsInput
                placeholder="acme.com, *.acme.com"
                value={embed.allowedDomains || []}
                tokenSeparators={[',', ' ']}
                onChange={allowedDomains => patchAgent({ embed: { allowedDomains } }).catch(() => {})}
            />
            <SD.DescText style={{ fontSize: '0.85em' }}>Empty = any site. Use *.acme.com for subdomains.</SD.DescText>
            <S.Field>
                <S.FieldText>
                    <SD.TitleText style={{ fontSize: '1em' }}>Page rules</SD.TitleText>
                    <SD.DescText>{(embed.rules || []).length ? `${embed.rules.length} rule${embed.rules.length === 1 ? '' : 's'}` : 'Different teaser, questions, auto-open or hide per page'}</SD.DescText>
                </S.FieldText>
                <S.Gear type="button" aria-label="Edit page rules" onClick={() => setCustomizing('rules')}>
                    <MdSettings />
                </S.Gear>
            </S.Field>
            <TippyPremium
                title="Remove LiveDemo branding"
                description="Upgrade your plan to hide Powered by LiveDemo on your website widget."
                placement="left"
                arrow={true}
                disabled={canRemoveBranding}
            >
                <S.Field>
                    <S.FieldText>
                        <SD.TitleText style={{ fontSize: '1em' }}>Show Powered by LiveDemo</SD.TitleText>
                    </S.FieldText>
                    <Switch
                        checked={embed.showBranding !== false || !canRemoveBranding}
                        disabled={!canRemoveBranding}
                        onChange={showBranding => patchAgent({ embed: { showBranding } }).catch(() => {})}
                    />
                </S.Field>
            </TippyPremium>
        </S.Form>
    )

    const tabItems = [
        { key: TAB_KEYS.embed, label: 'Embed', children: embedTab },
        { key: TAB_KEYS.settings, label: 'Settings', children: settingsTab }
    ]

    return (
        <SD.Wrapper>
            <SD.FirstLine>
                <SD.Row>
                    <SD.LeftSide>
                        <SD.TitleText>Public access</SD.TitleText>
                        <SD.DescText>{agent.isPublished ? 'Anyone with the link can talk to this agent' : 'Only you can use this agent'}</SD.DescText>
                    </SD.LeftSide>
                    <SD.RightSide>
                        <Switch
                            loading={isPublishing}
                            checked={!!agent.isPublished}
                            onChange={(checked) => {
                                setIsPublishing(true)
                                Promise.resolve(setPublished(checked)).finally(() => setIsPublishing(false))
                            }}
                        />
                    </SD.RightSide>
                </SD.Row>
                <SD.LinkWrapper>
                    <SD.Link disabled={true} readOnly value={shareUrl} />
                    <SD.CopyButtonWrapper>
                        <SmallButton text="Copy link" onClick={() => copy(shareUrl)} />
                    </SD.CopyButtonWrapper>
                </SD.LinkWrapper>
            </SD.FirstLine>
            <SD.SecondLine>
                {customizing === 'rules' ? (
                    <PageRulesView rules={embed.rules || []} patchAgent={patchAgent} onBack={() => setCustomizing(null)} />
                ) : (
                    <SD.Row>
                        <SD.CustomTabs>
                            <SD.TabsNav>
                                <SD.TabsNavList>
                                    {tabItems.map(item => (
                                        <SD.Tab key={item.key} $active={activeTab === item.key} onClick={() => setActiveTab(item.key)}>
                                            {item.label}
                                        </SD.Tab>
                                    ))}
                                </SD.TabsNavList>
                                <SD.TabsBar />
                            </SD.TabsNav>
                            <SD.TabsContent>
                                {tabItems.find(item => item.key === activeTab).children}
                            </SD.TabsContent>
                        </SD.CustomTabs>
                    </SD.Row>
                )}
            </SD.SecondLine>
            {!customizing && activeTab === TAB_KEYS.embed ? (
                <EmbedPreview agent={agent} type={embedType} />
            ) : null}
        </SD.Wrapper>
    )
}

const PREVIEW_BG = 'https://livedemo-cdn.s3.us-east-1.amazonaws.com/backgrounds/resized/bpxl_wp001_29_resized.jpg'
// Stage is wide enough for the expanded large pill (625px); PAD = background visible above and below the widget
const STAGE_WIDTH = 650
const PAD = 30

// Strip of web page with the real SDK launcher on it, rebuilt whenever the saved settings change
function EmbedPreview({ agent, type }) {
    const frameRef = useRef(null)
    const stageRef = useRef(null)
    const [scale, setScale] = useState(0)
    const [height, setHeight] = useState(PAD * 2 + 58)
    const embed = agent.embed || {}
    const accent = embed.accentColor || '#1070ff'

    useEffect(() => {
        const stage = stageRef.current
        let launcher = null
        if (TYPE_TO_LAUNCHER[type] && type !== 'button') {

            // Card and branding would make the strip tall; the pill/bar/bubble is what's being previewed
            launcher = createLauncher({
                agent,
                embed: {
                    ...embed,
                    launcher: type,
                    showBranding: false,
                    preview: { source: 'none' }
                },
                landingUrl: ENV.LANDING_URL,
                onOpen: () => {},
                onPrewarm: () => {},
                mount: stage
            })
            stage.lastElementChild.style.bottom = `${PAD}px`
        }

        // Measured live: the Tippy popup can mount hidden (width 0), and the bubble teaser appears late
        const frame = frameRef.current
        const fit = () => {
            const content = stage.lastElementChild
            if (frame.clientWidth) setScale(frame.clientWidth / STAGE_WIDTH)
            if (content && content.offsetHeight) setHeight(content.offsetHeight + PAD * 2)
        }
        const observer = new ResizeObserver(fit)
        observer.observe(frame)
        if (stage.lastElementChild) observer.observe(stage.lastElementChild)
        fit()
        return () => {
            observer.disconnect()
            if (launcher) launcher.destroy()
        }
    }, [agent, type])

    return (
        <S.PreviewFrame ref={frameRef} style={{ height: height * scale }}>
            <S.PreviewStage ref={stageRef} style={{ height, transform: `scale(${scale})` }}>
                {type === 'button' ? <S.PreviewButton style={{ background: accent }}>Talk to our demo agent</S.PreviewButton> : null}
                {type === 'inline' ? <S.PreviewInline>{agent.name || 'Your demo agent'}</S.PreviewInline> : null}
            </S.PreviewStage>
        </S.PreviewFrame>
    )
}

// Saves `value` 600ms after the last change; a pending save is flushed when the view closes
function useDebouncedSave(value, save, skip) {
    const savedJson = useRef(JSON.stringify(value))
    const pending = useRef(null)

    useEffect(() => {
        const json = JSON.stringify(value)
        if (skip || json === savedJson.current) return
        pending.current = () => {
            pending.current = null
            savedJson.current = json
            save(value)
        }
        const timer = setTimeout(pending.current, 600)
        return () => clearTimeout(timer)
    }, [value])

    useEffect(() => () => pending.current && pending.current(), [])
}

// Options for the picked embed type, rendered inside the Embed tab
function CustomizeView({ kind, agent, workspaceId, demos, authData, patchAgent, onAgentUpdate, sdkSnippet }) {
    const saved = agent.embed || {}
    const [draft, setDraft] = useState({
        position: saved.position || (kind === 'pill' || kind === 'smartbar' ? 'center' : 'right'),
        accentColor: saved.accentColor || '',
        teaserText: saved.teaserText || '',
        teaserDelayMs: saved.teaserDelayMs ?? 3000,
        pill: { ...saved.pill },
        smartbar: {
            placeholder: (saved.smartbar && saved.smartbar.placeholder) || '',
            icon: (saved.smartbar && saved.smartbar.icon) || 'orb'
        },
        preview: {
            source: (saved.preview && saved.preview.source) || 'demo',
            demoId: (saved.preview && saved.preview.demoId) || null,
            animateCursor: !saved.preview || saved.preview.animateCursor !== false
        }
    })
    const [isUploading, setIsUploading] = useState(false)
    const fileRef = useRef(null)

    const set = (key, value) => setDraft(prev => ({ ...prev, [key]: value }))
    const setIn = (group, key, value) => setDraft(prev => ({ ...prev, [group]: { ...prev[group], [key]: value } }))
    // Same ±30% range the backend accepts
    const shiftFace = (value, direction) => Math.max(-30, Math.min(30, (value || 0) + direction * FACE_STEP))
    const nudgeFace = (dx, dy) => setDraft(prev => ({
        ...prev,
        pill: {
            ...prev.pill,
            faceX: shiftFace(prev.pill.faceX, dx),
            faceY: shiftFace(prev.pill.faceY, dy)
        }
    }))

    function save(draft) {
        const fields = kind === 'smartbar'
            ? { position: draft.position, accentColor: draft.accentColor, smartbar: draft.smartbar }
            : kind === 'bubble'
            ? {
                position: draft.position,
                accentColor: draft.accentColor,
                teaserText: draft.teaserText,
                teaserDelayMs: Number(draft.teaserDelayMs) || 0
            }
            : {
                position: draft.position,
                accentColor: draft.accentColor,
                pill: draft.pill,
                preview: draft.preview
            }
        patchAgent({ embed: fields }).catch(() => {})
    }

    useDebouncedSave(draft, save, kind === 'button')

    function upload(file) {
        if (!file) return
        const form = new FormData()
        form.append('image', file)
        setIsUploading(true)
        axios.post(`${ENV.STORIES_API}/workspaces/${workspaceId}/agents/${agent._id}/embed/preview-image`, form, {
            headers: { Authorization: `Bearer ${authData.token}` }
        })
            .then((res) => {
                onAgentUpdate(res.data)
                setIn('preview', 'source', 'custom')
            })
            .catch(() => toast.error('Upload failed — use a JPG, PNG, WebP, MP4 or WebM under 25 MB'))
            .finally(() => setIsUploading(false))
    }

    const positionOptions = (kind === 'pill' || kind === 'smartbar' ? ['center', 'right', 'left'] : ['right', 'left'])
        .map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))
    const pill = draft.pill || {}
    const faceZoom = pill.faceZoom || 100

    const accentField = (
        <S.Field>
            <S.Label>Accent color</S.Label>
            <S.Inline>
                <input type="color" value={draft.accentColor || '#1070ff'} onChange={e => set('accentColor', e.target.value)} aria-label="Accent color" />
                {draft.accentColor ? <S.LinkButton type="button" onClick={() => set('accentColor', '')}>Reset</S.LinkButton> : null}
            </S.Inline>
        </S.Field>
    )

    const toggle = (label, checked, onChange) => (
        <S.Field>
            <S.Label>{label}</S.Label>
            <Switch size="small" checked={checked} onChange={onChange} />
        </S.Field>
    )

    if (kind === 'button') {
        const examples = [
            ['Open the agent', '<button data-livedemo-open>Talk to our demo agent</button>'],
            ['Ask a first question', '<a href="#" data-livedemo-open data-livedemo-question="How does SSO work?">See SSO</a>'],
            ['Open a specific demo', `<button data-livedemo-open data-livedemo-demo="${(demos[0] && demos[0]._id) || 'DEMO_ID'}">Watch the tour</button>`],
            ['JS API', "LiveDemo('open', { question: 'Show me pricing' })\nLiveDemo('identify', { email: 'jane@acme.com' })\nLiveDemo('on', 'lead', lead => console.log(lead))"],
            ['Install snippet', `${QUEUE_STUB}\n${sdkSnippet()}`]
        ]
        return (
            <React.Fragment>
                {examples.map(([label, code]) => (
                    <S.CodeBlock key={label}>
                        <S.Inline style={{ justifyContent: 'space-between' }}>
                            <S.Label>{label}</S.Label>
                            <SmallButton text="Copy" onClick={() => copy(code)} />
                        </S.Inline>
                        <S.Code>{code}</S.Code>
                    </S.CodeBlock>
                ))}
            </React.Fragment>
        )
    }

    return (
        <React.Fragment>
            <S.Field>
                <S.Label>Position</S.Label>
                <Select size="small" style={{ width: 120 }} value={draft.position} options={positionOptions} getPopupContainer={popupInPlace} onChange={v => set('position', v)} />
            </S.Field>
            {accentField}

            {kind === 'smartbar' ? (
                <React.Fragment>
                    <S.Field>
                        <S.Label>Icon</S.Label>
                        <Select
                            size="small"
                            style={{ width: 150 }}
                            value={draft.smartbar.icon}
                            getPopupContainer={popupInPlace}
                            options={[...SPHERE_OPTIONS, { value: 'avatar', label: 'Agent avatar' }]}
                            onChange={v => setIn('smartbar', 'icon', v)}
                        />
                    </S.Field>
                    <S.Label>Placeholder</S.Label>
                    <Input
                        size="small"
                        maxLength={80}
                        placeholder={`Ask anything about ${agent.name || 'the product'}`}
                        value={draft.smartbar.placeholder}
                        onChange={e => setIn('smartbar', 'placeholder', e.target.value)}
                    />
                    <SD.DescText style={{ fontSize: '0.85em' }}>Starter questions show as chips when the bar is open.</SD.DescText>
                </React.Fragment>
            ) : kind === 'bubble' ? (
                <React.Fragment>
                    <S.Label>Teaser text</S.Label>
                    <Input size="small" maxLength={200} placeholder={agent.welcomeMessage || 'Uses the welcome message'} value={draft.teaserText} onChange={e => set('teaserText', e.target.value)} />
                    <S.Field>
                        <S.Label>Teaser delay (seconds)</S.Label>
                        <Input
                            size="small"
                            type="number"
                            min={0}
                            max={60}
                            style={{ width: 80 }}
                            value={Math.round(draft.teaserDelayMs / 1000)}
                            onChange={e => set('teaserDelayMs', Math.min(60, Math.max(0, Number(e.target.value) || 0)) * 1000)}
                        />
                    </S.Field>
                </React.Fragment>
            ) : (
                <React.Fragment>
                    <S.Field>
                        <S.Label>Expand on</S.Label>
                        <Select
                            size="small"
                            style={{ width: 120 }}
                            value={pill.expand || 'hover'}
                            getPopupContainer={popupInPlace}
                            options={[
                                { value: 'hover', label: 'Hover' },
                                { value: 'click', label: 'Click' },
                                { value: 'always', label: 'Always open' }
                            ]}
                            onChange={v => setIn('pill', 'expand', v)}
                        />
                    </S.Field>
                    <S.Field>
                        <S.Label>Size</S.Label>
                        <Select
                            size="small"
                            style={{ width: 120 }}
                            value={pill.size || 'medium'}
                            getPopupContainer={popupInPlace}
                            options={[
                                { value: 'small', label: 'Small' },
                                { value: 'medium', label: 'Medium' },
                                { value: 'large', label: 'Large' }
                            ]}
                            onChange={v => setIn('pill', 'size', v)}
                        />
                    </S.Field>
                    <S.Field>
                        <S.Label>Icon</S.Label>
                        <Select
                            size="small"
                            style={{ width: 150 }}
                            value={pill.icon || 'avatar'}
                            getPopupContainer={popupInPlace}
                            options={[
                                { value: 'avatar', label: 'Avatar image' },
                                ...(agent.avatarVideoUrl ? [{ value: 'video', label: 'Avatar video' }] : []),
                                ...SPHERE_OPTIONS
                            ]}
                            onChange={v => setIn('pill', 'icon', v)}
                        />
                    </S.Field>
                    <S.Label>Placeholder</S.Label>
                    <Input size="small" maxLength={60} value={pill.placeholder ?? 'Enter your work email'} onChange={e => setIn('pill', 'placeholder', e.target.value)} />
                    {toggle('Require work email', !!pill.requireWorkEmail, v => setIn('pill', 'requireWorkEmail', v))}
                    {toggle('Email optional', !!pill.emailOptional, v => setIn('pill', 'emailOptional', v))}
                    {toggle('Show mic button', pill.showMic !== false, v => setIn('pill', 'showMic', v))}
                    <S.Field>
                        <S.Label>Preview content</S.Label>
                        <Select
                            size="small"
                            style={{ width: 120 }}
                            value={draft.preview.source}
                            getPopupContainer={popupInPlace}
                            options={[
                                { value: 'demo', label: 'Demo' },
                                { value: 'custom', label: 'Custom' },
                                { value: 'none', label: 'None' }
                            ]}
                            onChange={v => setIn('preview', 'source', v)}
                        />
                    </S.Field>
                    {draft.preview.source === 'demo' ? (
                        <Select
                            size="small"
                            style={{ width: '100%' }}
                            placeholder="Default demo"
                            allowClear
                            value={draft.preview.demoId || undefined}
                            getPopupContainer={popupInPlace}
                            options={demos.map(d => ({ value: d._id, label: d.name || 'Untitled demo' }))}
                            onChange={v => setIn('preview', 'demoId', v || null)}
                        />
                    ) : null}
                    {draft.preview.source === 'custom' ? (
                        <S.Inline>
                            {saved.preview && saved.preview.imageUrl
                                ? isVideoUrl(saved.preview.imageUrl)
                                    ? <S.Thumb as="video" src={saved.preview.imageUrl} muted loop autoPlay playsInline />
                                    : <S.Thumb src={saved.preview.imageUrl} alt="" />
                                : null}
                            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" hidden onChange={e => upload(e.target.files[0])} />
                            <IconTextButton
                                loading={isUploading}
                                onClick={() => fileRef.current && fileRef.current.click()}
                                img={null}
                                text="Upload image or video"
                                textStyles={TEXT_STYLES}
                                buttonStyles={BUTTON_STYLES}
                            />
                        </S.Inline>
                    ) : null}
                    {draft.preview.source !== 'none'
                        ? toggle('Animated cursor', draft.preview.animateCursor, v => setIn('preview', 'animateCursor', v))
                        : null}
                    {['avatar', 'video'].includes(pill.icon || 'avatar') ? (
                        <S.Collapse>
                            <summary>Avatar custom positioning</summary>
                            <S.Field>
                                <S.Label>Avatar pill position</S.Label>
                                <S.Pad>
                                    <S.PadButton type="button" style={{ gridArea: 'up' }} aria-label="Move face up" onClick={() => nudgeFace(0, -1)}><MdKeyboardArrowUp /></S.PadButton>
                                    <S.PadButton type="button" style={{ gridArea: 'left' }} aria-label="Move face left" onClick={() => nudgeFace(-1, 0)}><MdKeyboardArrowLeft /></S.PadButton>
                                    <S.PadButton type="button" style={{ gridArea: 'reset' }} aria-label="Center face" disabled={!pill.faceX && !pill.faceY} onClick={() => setDraft(prev => ({ ...prev, pill: { ...prev.pill, faceX: 0, faceY: 0 } }))}><MdFilterCenterFocus /></S.PadButton>
                                    <S.PadButton type="button" style={{ gridArea: 'right' }} aria-label="Move face right" onClick={() => nudgeFace(1, 0)}><MdKeyboardArrowRight /></S.PadButton>
                                    <S.PadButton type="button" style={{ gridArea: 'down' }} aria-label="Move face down" onClick={() => nudgeFace(0, 1)}><MdKeyboardArrowDown /></S.PadButton>
                                </S.Pad>
                            </S.Field>
                            <S.Field>
                                <S.Label>Avatar zoom</S.Label>
                                <S.Inline>
                                    <S.PadButton type="button" aria-label="Zoom out" disabled={faceZoom <= 50} onClick={() => setIn('pill', 'faceZoom', faceZoom - FACE_ZOOM_STEP)}><MdZoomOut /></S.PadButton>
                                    <S.Label>{faceZoom}%</S.Label>
                                    <S.PadButton type="button" aria-label="Zoom in" disabled={faceZoom >= 200} onClick={() => setIn('pill', 'faceZoom', faceZoom + FACE_ZOOM_STEP)}><MdZoomIn /></S.PadButton>
                                </S.Inline>
                            </S.Field>
                            <S.Field>
                                <S.Label>Avatar background</S.Label>
                                <S.Inline>
                                    <input type="color" value={pill.faceBg || '#1c1c1e'} onChange={e => setIn('pill', 'faceBg', e.target.value)} aria-label="Avatar background color" />
                                    {pill.faceBg ? <S.LinkButton type="button" onClick={() => setIn('pill', 'faceBg', '')}>Reset</S.LinkButton> : null}
                                </S.Inline>
                            </S.Field>
                        </S.Collapse>
                    ) : null}
                </React.Fragment>
            )}
        </React.Fragment>
    )
}

// Same check as the backend; half-typed patterns are skipped instead of failing the whole save
const isValidPattern = pattern => /^(\*|\/[^\s]*)$/.test(pattern.trim())

// Per-page overrides, first match wins
function PageRulesView({ rules, patchAgent, onBack }) {
    const [draft, setDraft] = useState(rules.map(rule => ({ ...rule, starterQuestions: rule.starterQuestions || [] })))
    const [isSaving, setIsSaving] = useState(false)
    const update = (i, patch) => setDraft(prev => prev.map((rule, j) => (j === i ? { ...rule, ...patch } : rule)))

    function save(draft) {
        setIsSaving(true)
        patchAgent({ embed: { rules: draft.filter(rule => isValidPattern(rule.urlPattern)).map(rule => ({ ...rule, urlPattern: rule.urlPattern.trim() })) } })
            .catch(() => {})
            .finally(() => setIsSaving(false))
    }

    useDebouncedSave(draft, save)

    return (
        <S.Form>
            <S.BackRow>
                <S.LinkButton type="button" onClick={onBack}>← Back</S.LinkButton>
                <SD.TitleText style={{ fontSize: '1em' }}>Page rules</SD.TitleText>
                {isSaving ? <SD.DescText style={{ marginLeft: 'auto' }}>Saving…</SD.DescText> : null}
            </S.BackRow>
            <SD.DescText style={{ fontSize: '0.85em' }}>Path patterns: /pricing, /docs/*, /home#pricing or * for every page. The first matching rule wins.</SD.DescText>
            {draft.map((rule, i) => (
                <S.RuleCard key={i}>
                    <S.Inline>
                        <Input size="small" placeholder="/pricing" value={rule.urlPattern} onChange={e => update(i, { urlPattern: e.target.value })} />
                        <S.LinkButton type="button" onClick={() => setDraft(prev => prev.filter((r, j) => j !== i))}>Remove</S.LinkButton>
                    </S.Inline>
                    <S.Field>
                        <S.Label>Hide the widget on this page</S.Label>
                        <Switch size="small" checked={!!rule.hidden} onChange={hidden => update(i, { hidden })} />
                    </S.Field>
                    {rule.hidden ? null : (
                        <>
                            <Input size="small" maxLength={200} placeholder="Teaser text (empty = default)" value={rule.teaserText} onChange={e => update(i, { teaserText: e.target.value })} />
                            <TagsInput
                                size="small"
                                placeholder="Starter questions for this page (Enter after each, up to 4)"
                                value={rule.starterQuestions}
                                onChange={v => update(i, { starterQuestions: v.slice(0, 4) })}
                            />
                            <S.Field>
                                <S.Label>Auto-open after (seconds, 0 = never)</S.Label>
                                <Input
                                    size="small"
                                    type="number"
                                    min={0}
                                    max={60}
                                    style={{ width: 80 }}
                                    value={Math.round((rule.autoOpenAfterMs || 0) / 1000)}
                                    onChange={e => update(i, { autoOpenAfterMs: Math.min(60, Math.max(0, Number(e.target.value) || 0)) * 1000 })}
                                />
                            </S.Field>
                        </>
                    )}
                </S.RuleCard>
            ))}
            <S.Inline style={{ justifyContent: 'space-between' }}>
                {draft.length < 20 ? (
                    <S.LinkButton type="button" onClick={() => setDraft(prev => [...prev, { urlPattern: '', teaserText: '', starterQuestions: [], autoOpenAfterMs: 0, hidden: false }])}>
                        + Add rule
                    </S.LinkButton>
                ) : <span />}
            </S.Inline>
        </S.Form>
    )
}

const S = {
    PreviewFrame: styled.div`
        position: relative;
        margin: 0 16px 16px;
        overflow: hidden;
        border-radius: 14px;
        background: url(${PREVIEW_BG}) center / cover no-repeat;
        box-shadow: inset 0 0 0 1px rgba(17, 24, 39, 0.08);
    `,
    PreviewStage: styled.div`
        position: absolute;
        top: 0;
        left: 0;
        width: ${STAGE_WIDTH}px;
        transform-origin: top left;
        display: flex;
        align-items: center;
        justify-content: center;
    `,
    PreviewButton: styled.span`
        padding: 12px 22px;
        border-radius: 10px;
        color: #fff;
        font-size: 18px;
        font-weight: 600;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
    `,
    PreviewInline: styled.div`
        width: 70%;
        aspect-ratio: 16 / 10;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 12px;
        background: rgba(17, 19, 24, 0.85);
        color: #fff;
        font-size: 20px;
        box-shadow: 0 16px 48px rgba(0, 0, 0, 0.3);
    `,
    RuleCard: styled.div`
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px;
        border: 1px solid var(--ld-border-subtle, #eee);
        border-radius: 8px;
    `,
    Actions: styled.span`
        display: flex;
        align-items: center;
        gap: 6px;
    `,
    Gear: styled.button`
        width: 30px;
        height: 30px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--ld-border, #dae3f2);
        border-radius: 6px;
        background: var(--ld-surface, #fff);
        color: var(--ld-text-muted, #555);
        font-size: 16px;
        cursor: pointer;
    `,
    Hint: styled.span`
        font-size: 0.8em;
        color: var(--ld-text-muted, #888);
    `,
    Form: styled.div`
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 16px;
        max-height: 420px;
        overflow-y: auto;

        .ant-input {
            height: 32px;
            padding: 4px 10px;
            background: var(--ld-background, #f3f4f6);
            color: var(--ld-text, rgba(37, 36, 36, 0.81));
            border: 1px solid var(--ld-border, #ccc);
            border-radius: 6px;
            transition: border-color 0.2s, background 0.2s;
        }
        .ant-input:hover {
            border-color: #bbb;
        }
        .ant-input:focus {
            background: var(--ld-surface, #fff);
            border-color: ${Colors.primaryColor};
            box-shadow: none;
        }
        .ant-select {
            --ant-select-height: 32px;
            --ant-select-border-radius: 6px;
            --ant-select-border-color: var(--ld-border, #ccc) !important;
            --ant-select-background-color: var(--ld-background, #f3f4f6) !important;
            color: var(--ld-text, rgba(37, 36, 36, 0.81));
            transition: border-color 0.2s, background 0.2s;
        }
        .ant-select:not(.ant-select-disabled):hover {
            --ant-select-border-color: #bbb !important;
        }
        .ant-select.ant-select-focused {
            --ant-select-border-color: ${Colors.primaryColor} !important;
            --ant-select-background-color: var(--ld-surface, #fff) !important;
            box-shadow: none !important;
        }
        .ant-select-dropdown {
            border-radius: 8px;
            padding: 4px;
        }
        .ant-select-item {
            border-radius: 4px;
        }
        input[type='color'] {
            width: 44px;
            height: 28px;
            padding: 2px;
            background: var(--ld-background, #f3f4f6);
            border: 1px solid var(--ld-border, #ccc);
            border-radius: 6px;
            cursor: pointer;
        }
        input[type='color']::-webkit-color-swatch-wrapper {
            padding: 0;
        }
        input[type='color']::-webkit-color-swatch {
            border: none;
            border-radius: 4px;
        }
    `,
    Field: styled.div`
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
    `,
    FieldText: styled.span`
        display: flex;
        flex-direction: column;
        gap: 4px;

        h1 {
            margin: 0;
            line-height: 1.4;
        }
    `,
    Label: styled.span`
        font-size: 0.9em;
        color: var(--ld-text, #111);
    `,
    Collapse: styled.details`
        summary {
            font-size: 0.9em;
            color: var(--ld-text, #111);
            cursor: pointer;
        }
        &[open] summary {
            margin-bottom: 12px;
        }
        & > div + div {
            margin-top: 12px;
        }
    `,
    Pad: styled.div`
        display: grid;
        grid-template-areas: '. up .' 'left reset right' '. down .';
        grid-template-columns: repeat(3, 26px);
        grid-auto-rows: 26px;
        gap: 2px;
    `,
    PadButton: styled.button`
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 1px solid #d9d9d9;
        border-radius: 6px;
        background: #fff;
        color: #374151;
        font-size: 18px;
        cursor: pointer;
        &:hover:not(:disabled) {
            border-color: ${Colors.primaryColor};
            color: ${Colors.primaryColor};
        }
        &:disabled {
            opacity: 0.35;
            cursor: default;
        }
    `,
    Inline: styled.span`
        display: flex;
        align-items: center;
        gap: 8px;
    `,
    BackRow: styled.div`
        display: flex;
        align-items: center;
        gap: 10px;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--ld-border-subtle, #eee);

        h1 {
            margin: 0;
            font-weight: 600;
            line-height: 1.4;
        }

        button {
            font-size: 0.9em;
            line-height: 1.4;
        }
    `,
    LinkButton: styled.button`
        border: none;
        background: none;
        padding: 0;
        color: #1890ff;
        cursor: pointer;
    `,
    Thumb: styled.img`
        width: 64px;
        height: 36px;
        object-fit: cover;
        border-radius: 4px;
    `,
    CodeBlock: styled.div`
        display: flex;
        flex-direction: column;
        gap: 6px;
    `,
    Code: styled.pre`
        margin: 0;
        padding: 8px;
        font-size: 0.75em;
        white-space: pre-wrap;
        word-break: break-all;
        background: var(--ld-background, #f3f4f6);
        color: var(--ld-text, #111);
        border-radius: 6px;
    `
}

function mapStateToProps(state) {
    return { authData: state.authReducer.authData }
}

export default connect(mapStateToProps)(AgentShareDropdown)
