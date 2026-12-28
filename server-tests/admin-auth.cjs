const { test } = require('node:test')
const assert = require('node:assert/strict')
const { scryptSync, randomBytes } = require('node:crypto')
const { createAuth } = require('../cloudfunctions/adminBooking/auth')

test('共享存储：并发限速、成功清零、跨实例到期和撤销', async () => {
  const rows = new Map()
  let now = 1000, unavailable = false
  const store = {
    get: (c,k) => rows.get(c+k),
    change(c,k,update) {
      if (unavailable) throw Error('storage unavailable')
      const change = update(rows.get(c+k))
      if (change.data) rows.set(c+k, change.data)
      return change.result
    },
  }
  const origin = 'https://test.invalid', password = randomBytes(16).toString('hex')
  const salt = randomBytes(16)
  const options = { store, origin, username:'admin', now:()=>now,
    passwordHash:salt.toString('hex')+':'+scryptSync(password,salt,64).toString('hex') }
  const first = createAuth(options), second = createAuth(options)
  const call = (fn,path,body,cookie) => fn({path:'/api/admin/'+path,method:path==='session'?'GET':'POST',
    headers:{origin,cookie},source:'test',body})
  const login = pass => call(first,'login',{username:'admin',password:pass})
  assert.equal((await login('')).statusCode,400)
  const failures = await Promise.all(Array.from({length:6},()=>login('incorrect')))
  assert.deepEqual(failures.map(r=>r.statusCode).sort(),[401,401,401,401,401,429])
  now+=600000
  for(let i=0;i<4;i++) await login('incorrect')
  const success=await login(password)
  assert.equal(success.statusCode,200)
  assert.equal((await login('incorrect')).statusCode,401)
  const cookie=success.headers['Set-Cookie'].split(';')[0]
  assert.equal((await call(second,'session',null,cookie)).statusCode,200)
  unavailable=true
  await assert.rejects(call(first,'logout',{},cookie))
  unavailable=false
  assert.equal((await call(second,'session',null,cookie)).statusCode,200)
  for(let i=0;i<2;i++) assert.equal((await call(first,'logout',{},cookie)).statusCode,204)
  assert.equal((await call(second,'session',null,cookie)).statusCode,401)
  const fresh=(await login(password)).headers['Set-Cookie'].split(';')[0]
  now+=8*3600000
  assert.equal((await call(second,'session',null,fresh)).statusCode,401)
})
