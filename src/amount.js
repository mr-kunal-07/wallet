import { preciseMoney } from './model.js'

export const maxPaise = 99_999_999_999

export function readAmount(form, maximum = maxPaise) {
  const text = String(form.get('amount') ?? '').trim()
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(text)
  if (match && (match[1] || match[2])) {
    const paise =
      Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'))
    if (Number.isSafeInteger(paise) && paise > 0 && paise <= maximum)
      return paise
  }
  throw new Error(
    'Enter ₹0.01 to ' +
      preciseMoney(maximum) +
      ' using up to two decimal places.',
  )
}

// Keep decimal operands exact until the final half-up rounding to one paise.
function fraction(input) {
  const text = input.trim()
  if (text.length > 32 || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null
  const [whole, decimals = ''] = text.split('.')
  return [BigInt(whole + decimals), 10n ** BigInt(decimals.length)]
}

export function calculatePaise(left, right, operator, maximum = maxPaise) {
  const a = fraction(left)
  const b = fraction(right)
  if (!a || !b) return { error: 'Enter two decimal numbers.' }
  const [l, ls] = a
  const [r, rs] = b
  let numerator
  let denominator = ls * rs
  switch (operator) {
    case '+':
      numerator = l * rs + r * ls
      break
    case '−':
      numerator = l * rs - r * ls
      break
    case '×':
      numerator = l * r
      break
    case '÷':
      if (r === 0n) return { error: 'Cannot divide by zero.' }
      numerator = l * rs
      denominator = ls * r
      break
    default:
      return { error: 'Choose an operation.' }
  }
  const paise = (numerator * 200n + denominator) / (2n * denominator)
  if (paise <= 0n || paise > BigInt(maximum)) return { error: 'range' }
  return { value: Number(paise) }
}
