import assert from 'node:assert/strict'
import { test } from 'node:test'
import { portalRoutes } from '../src/routes/portalRoutes.ts'
import { portalHoje } from '../src/lib/portalDate.ts'
const secret = 'portal-logout-test-secret'
async function token(nonce) {
  const payload = Buffer.from(JSON.stringify({ id: 'user-1', login: 'cotista', exp: Math.floor(Date.now() / 1000) + 3600, nonce })).toString('base64url')
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = Buffer.from(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))).toString('base64url')
  return `${payload}.${signature}`
}
class FakeD1 {
  revoked = new Map()
  prepare(sql) {
    const db = this
    return {
      values: [],
      bind(...values) { this.values = values; return this },
      async all() { return { results: ['cotista_id', 'principal_id', 'permissoes'].map(name => ({ name })) } },
      async first() {
        if (sql.includes('FROM portal_sessoes_revogadas')) return db.revoked.has(this.values[0]) ? { token_hash: this.values[0] } : null
        if (sql.includes('FROM user_cliente')) return { id: 'user-1', login: 'cotista', cliente_id: 'cliente-1' }
        return null
      },
      async run() {
        if (sql.startsWith('INSERT INTO portal_sessoes_revogadas')) db.revoked.set(this.values[0], this.values[1])
        return { success: true }
      },
    }
  }
}
test('logout invalida o mesmo Bearer em me e mantém outra sessão válida', async () => {
  const db = new FakeD1()
  const env = { SHARE_DB: db, CLIENT_SESSION_SECRET: secret }
  const bearer = await token('first')
  const other = await token('second')
  const call = (path, method, value) => portalRoutes.request(`/api/portal/${path}`, { method, headers: { authorization: `Bearer ${value}` } }, env)
  assert.equal((await call('me', 'GET', bearer)).status, 200)
  assert.equal((await call('logout', 'POST', bearer)).status, 204)
  assert.equal((await call('me', 'GET', bearer)).status, 401)
  assert.equal((await call('me', 'GET', other)).status, 200)
  assert.equal(db.revoked.size, 1)
  assert.ok(![...db.revoked.keys()].includes(bearer), 'banco guarda hash, não token bruto')
})
test('logout sem Bearer é recusado', async () => {
  const response = await portalRoutes.request('/api/portal/logout', { method: 'POST' }, { SHARE_DB: new FakeD1(), CLIENT_SESSION_SECRET: secret })
  assert.equal(response.status, 401)
})
test('datas civis usam Brasília na virada do dia e do mês', () => {
  assert.equal(portalHoje(new Date('2026-11-01T02:30:00Z')), '2026-10-31')
  assert.equal(portalHoje(new Date('2026-11-01T03:00:00Z')), '2026-11-01')
})
