const cloud = require('wx-server-sdk')
const { createAuth } = require('./auth')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database({ throwOnNotFound: false })
const ref = (client, collection, id) => client.collection(collection).doc(id)
const store = {
  async get(collection, id) { return (await ref(db, collection, id).get()).data },
  async orders(ids) {
    return (await db.collection('bookings').where({ _id: db.command.in(ids) }).limit(ids.length).get()).data
  },
  transaction(fn) {
    return db.runTransaction(tx=>fn({
      get:async (collection,id)=>(await ref(tx,collection,id).get()).data,
      put:(collection,id,data)=>ref(tx,collection,id).set({data}),
    }))
  },
  change(collection, id, update) {
    return db.runTransaction(async tx => {
      const doc = ref(tx, collection, id)
      const row = (await doc.get()).data
      if (row) delete row._id
      const change = update(row)
      if (change.data) await doc.set({ data: change.data })
      return change.result
    })
  },
}
const handle = createAuth({ store, origin: process.env.ADMIN_ORIGIN, username: process.env.ADMIN_USERNAME,
  passwordHash: process.env.ADMIN_PASSWORD_HASH })
exports.main = async event => {
  try {
    const headers = Object.fromEntries(Object.entries(event.headers || {}).map(([k,v]) => [k.toLowerCase(),v]))
    return await handle({ path: event.path, bookingId: event.queryStringParameters?.bookingId ?? event.queryString?.bookingId, date: event.queryStringParameters?.date ?? event.queryString?.date, method: event.httpMethod, headers,
      source: event.requestContext?.identity?.sourceIp,
      body: typeof event.body === 'string' && event.body ? JSON.parse(event.body) : event.body })
  } catch {
    return { statusCode: 503, headers: { 'Cache-Control': 'no-store' }, body: '{"code":"UNAVAILABLE"}' }
  }
}
