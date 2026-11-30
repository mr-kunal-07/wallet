import test from 'node:test'
import assert from 'node:assert/strict'
import { calculatePaise, maxPaise, readAmount } from '../src/amount.js'
import { walletConfig } from '../src/config.js'
import { offsetMonth, totals } from '../src/model.js'
import { signInEmail } from '../src/identity.js'

test('amounts are integer paise and obey the limit of each form', () => {
  const from = (amount, maximum) =>
    readAmount(new Map([['amount', amount]]), maximum)
  assert.equal(from('.01'), 1)
  assert.equal(from('10.10'), 1010)
  assert.equal(from('999999999.99'), maxPaise)
  for (const value of ['', '.', '0', '-1', '1.005', '1e3', '1000000000'])
    assert.throws(() => from(value))
  assert.throws(() => from('10.01', 1000))
})

test('calculator rounds only once, including half-paise divisions and products', () => {
  for (const [a, b, op, expected] of [
    ['2.01', '2', '÷', 101],
    ['10.05', '0.1', '×', 101],
    ['0.1', '0.2', '+', 30],
    ['1', '0.99', '−', 1],
    ['1', '3', '÷', 33],
    ['999999999.98', '.01', '+', maxPaise],
  ])
    assert.equal(calculatePaise(a, b, op).value, expected)
  for (const args of [
    ['1', '0', '÷'],
    ['.01', '2', '−'],
    ['x', '2', '×'],
    ['10', '1', '+', 1000],
  ]) {
    assert.ok(calculatePaise(...args).error)
  }
})

test('production requires complete live configuration, development can use emulators', () => {
  assert.equal(walletConfig({}, true).local, true)
  assert.throws(() => walletConfig({}, false), /Missing Firebase/)
  assert.throws(
    () => walletConfig({ VITE_FIREBASE_API_KEY: 'partial' }, true),
    /Missing Firebase/,
  )
  assert.throws(
    () => walletConfig({ VITE_WALLET_EMULATORS: 'true' }, false),
    /Production/,
  )
  const env = Object.fromEntries(
    ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID'].map((key) => [
      'VITE_FIREBASE_' + key,
      'demo',
    ]),
  )
  assert.equal(walletConfig(env, false).local, false)
})

test('wallet totals, month rollover and existing ID aliases remain compatible', () => {
  assert.equal(offsetMonth('2026-01', -1), '2025-12')
  assert.deepEqual(
    totals([
      { type: 'expense', amount: 120 },
      { type: 'income', amount: 345 },
    ]),
    { expense: 120, income: 345 },
  )
  assert.equal(signInEmail(' Local.User '), 'local.user@wallet-id.invalid')
})
