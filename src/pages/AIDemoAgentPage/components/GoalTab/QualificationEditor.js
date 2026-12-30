import React from 'react'
import styled from 'styled-components'
import Button from 'antd/es/button'
import Input from 'antd/es/input'
import InputNumber from 'antd/es/input-number'
import Select from 'antd/es/select'
import Switch from 'antd/es/switch'
import 'antd/es/button/style'
import 'antd/es/input/style'
import 'antd/es/input-number/style'
import 'antd/es/select/style'
import 'antd/es/switch/style'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'

// Author-defined qualification questions. The agent asks one per reply and
// saves answers with record_field; the backend checks the rules (never the model).
const MAX_FIELDS = 10

const TYPE_OPTIONS = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Pick one' },
  { value: 'boolean', label: 'Yes / no' }
]

const RULE_OPTIONS = {
  text: [{ value: '', label: 'No rule' }, { value: 'any', label: 'Must be answered' }],
  number: [{ value: '', label: 'No rule' }, { value: 'any', label: 'Must be answered' }, { value: 'gte', label: 'At least' }, { value: 'lte', label: 'At most' }],
  select: [{ value: '', label: 'No rule' }, { value: 'any', label: 'Must be answered' }, { value: 'in', label: 'Is one of' }],
  boolean: [{ value: '', label: 'No rule' }, { value: 'any', label: 'Must be answered' }, { value: 'eq', label: 'Must be' }]
}

const keyFromLabel = label => String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40)

function QualificationEditor({ value, onChange }) {
  const fields = value.fields || []
  const setFields = next => onChange({ ...value, fields: next })
  const update = (i, patch) => setFields(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)))

  function addField() {
    setFields([...fields, {
      key: '',
      label: '',
      question: '',
      type: 'text',
      options: [],
      required: false,
      rule: { op: '', value: null }
    }])
  }

  function changeType(i, type) {
    update(i, { type, rule: { op: '', value: null }, options: type === 'select' ? fields[i].options || [] : [] })
  }

  return (
    <S.Box>
      <S.Row>
        <S.Label>Qualify visitors in the chat</S.Label>
        <Switch checked={!!value.enabled} onChange={v => onChange({ ...value, enabled: v })} />
      </S.Row>
      {value.enabled && (
        <>
          <S.Hint>
            The agent answers first, then asks at most one of these per reply. Name, email and company are always recorded.
            A visitor is qualified when every rule passes (or every required field is answered when there are no rules).
          </S.Hint>
          <S.Row>
            <S.Label>Only show the calendar to qualified visitors</S.Label>
            <Switch size="small" checked={value.gateBooking !== false} onChange={v => onChange({ ...value, gateBooking: v })} />
          </S.Row>

          {fields.map((field, i) => {
            const op = (field.rule && field.rule.op) || ''
            return (
              <S.Card key={i}>
                <S.Inline>
                  <Input
                    placeholder="Label, e.g. Team size"
                    value={field.label}
                    onChange={e => update(i, { label: e.target.value, key: field.keyLocked ? field.key : keyFromLabel(e.target.value) })}
                  />
                  <Select style={{ width: 130 }} value={field.type} options={TYPE_OPTIONS} onChange={t => changeType(i, t)} />
                  <Button type="text" danger icon={<DeleteOutlined />} aria-label="Remove field" onClick={() => setFields(fields.filter((f, j) => j !== i))} />
                </S.Inline>
                <Input
                  placeholder="How the agent asks it, e.g. How many people are on your team?"
                  value={field.question}
                  onChange={e => update(i, { question: e.target.value })}
                />
                {field.type === 'select' && (
                  <Select
                    mode="tags"
                    placeholder="Options (press Enter after each)"
                    value={field.options || []}
                    onChange={options => update(i, { options })}
                  />
                )}
                <S.Inline>
                  <S.Small>Qualifies when</S.Small>
                  <Select
                    style={{ width: 160 }}
                    value={op}
                    options={RULE_OPTIONS[field.type] || RULE_OPTIONS.text}
                    onChange={nextOp => update(i, { rule: { op: nextOp, value: nextOp === 'eq' ? true : nextOp === 'in' ? [] : null } })}
                  />
                  {(op === 'gte' || op === 'lte') && (
                    <InputNumber value={field.rule.value} onChange={v => update(i, { rule: { op, value: v } })} />
                  )}
                  {op === 'in' && (
                    <Select
                      mode="multiple"
                      style={{ flex: 1, minWidth: 140 }}
                      value={field.rule.value || []}
                      options={(field.options || []).map(o => ({ value: o, label: o }))}
                      onChange={v => update(i, { rule: { op, value: v } })}
                    />
                  )}
                  {op === 'eq' && (
                    <Select
                      style={{ width: 90 }}
                      value={field.rule.value === false ? 'no' : 'yes'}
                      options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]}
                      onChange={v => update(i, { rule: { op, value: v === 'yes' } })}
                    />
                  )}
                  <S.Spacer />
                  <S.Small>Required</S.Small>
                  <Switch size="small" checked={!!field.required} onChange={v => update(i, { required: v })} />
                </S.Inline>
              </S.Card>
            )
          })}
          {fields.length < MAX_FIELDS && (
            <Button size="small" onClick={addField}>
              <PlusOutlined /> Add question
            </Button>
          )}
        </>
      )}
    </S.Box>
  )
}

const S = {
  Box: styled.div`
    display: flex;
    flex-direction: column;
    gap: 10px;
  `,
  Row: styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
  `,
  Label: styled.label`
    font-size: 13px;
    color: var(--ld-text, #374151);
    font-weight: 500;
  `,
  Small: styled.span`
    font-size: 12px;
    color: #4b5563;
    white-space: nowrap;
  `,
  Hint: styled.div`
    font-size: 12px;
    color: #4b5563;
    line-height: 1.5;
  `,
  Card: styled.div`
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
  `,
  Inline: styled.div`
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;

    > .ant-input {
      flex: 1;
      min-width: 140px;
    }
  `,
  Spacer: styled.div`
    flex: 1;
  `
}

export default QualificationEditor
