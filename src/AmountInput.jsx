import { useId, useRef, useState } from 'react'
import { Calculator, Check } from 'lucide-react'
import { preciseMoney } from './model'

import { calculatePaise, maxPaise } from './amount'

const operators = {
  '+': 'Add',
  '−': 'Subtract',
  '×': 'Multiply',
  '÷': 'Divide',
}

export function AmountInput({ amount, maximum = maxPaise }) {
  const id = useId()
  const input = useRef(null)
  const toggle = useRef(null)
  const [open, setOpen] = useState(false)
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [operator, setOperator] = useState('+')
  const ready = left.trim() && right.trim()
  const { value: result, error } = calculatePaise(
    left,
    right,
    operator,
    maximum,
  )
  const valid = result !== undefined

  function apply() {
    if (!valid) return
    input.current.value = (result / 100).toFixed(2)
    setOpen(false)
    input.current.focus()
  }

  return (
    <div className="udhari-amount">
      <label htmlFor={id}>Amount (₹)</label>
      <div className="udhari-amount-line">
        <input
          ref={input}
          id={id}
          name="amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          max={maximum / 100}
          step="0.01"
          required
          placeholder="0.00"
          defaultValue={amount == null ? '' : amount / 100}
        />
        <button
          ref={toggle}
          type="button"
          className="button secondary"
          aria-label="Amount calculator"
          aria-expanded={open}
          aria-controls={open ? id + '-calculator' : undefined}
          onClick={() => {
            if (!open) {
              setLeft(input.current.value)
              setRight('')
              setOperator('+')
            }
            setOpen(!open)
          }}
        >
          <Calculator size={15} />
        </button>
      </div>
      {open && (
        <div
          id={id + '-calculator'}
          className="amount-calculator"
          role="group"
          aria-label="Amount calculator"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.target.tagName === 'INPUT') {
              event.preventDefault()
              apply()
            }
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              setOpen(false)
              toggle.current.focus()
            }
          }}
        >
          <div className="calculator-operands">
            <label>
              First number
              <input
                inputMode="decimal"
                maxLength={32}
                placeholder="0"
                value={left}
                onChange={(event) => setLeft(event.target.value)}
              />
            </label>
            <label>
              Second number
              <input
                inputMode="decimal"
                maxLength={32}
                placeholder="0"
                value={right}
                onChange={(event) => setRight(event.target.value)}
              />
            </label>
          </div>
          <div
            className="calculator-operators"
            role="group"
            aria-label="Operation"
          >
            {Object.entries(operators).map(([symbol, item]) => (
              <button
                key={symbol}
                type="button"
                aria-label={item}
                aria-pressed={operator === symbol}
                onClick={() => setOperator(symbol)}
              >
                {symbol}
              </button>
            ))}
          </div>
          <div className="calculator-result">
            <output aria-live="polite">
              {ready && valid ? preciseMoney(result) : '—'}
            </output>
            <button
              className="button primary"
              type="button"
              disabled={!valid}
              onClick={apply}
            >
              <Check size={16} aria-hidden="true" /> Use result
            </button>
          </div>
          {ready && !valid && (
            <p className="form-error">
              {error !== 'range'
                ? error
                : 'Result must be between ₹0.01 and ' +
                  preciseMoney(maximum) +
                  '.'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
