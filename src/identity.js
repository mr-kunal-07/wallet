const aliasDomain = '@wallet-id.invalid'

export function signInEmail(input) {
  const id = input.trim().toLowerCase()
  if (id.includes('@')) return id
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(id)) {
    throw new Error(
      'Enter an email or a user ID of 3–40 letters, numbers, dots, underscores or hyphens.',
    )
  }
  return id + aliasDomain
}

export function loginId(user) {
  const email = user.email || ''
  return email.endsWith(aliasDomain)
    ? email.slice(0, -aliasDomain.length)
    : email
}
