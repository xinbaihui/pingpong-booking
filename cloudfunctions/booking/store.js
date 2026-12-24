const { BusinessError } = require('./api')
function documents(client) {
  return {
    async get(collection, id) {
      const { data } = await client.collection(collection).doc(id).get()
      if (!data) return null
      const { _id, ...record } = data
      return record
    },
    async put(collection, id, data) {
      await client.collection(collection).doc(id).set({ data })
    },
  }
}
function cloudStore(db) {
  return {
    ...documents(db),
    async transaction(operation) {
      for (let attempt = 1; ; attempt++) {
        const tx = await db.startTransaction()
        try {
          const result = await operation(documents(tx))
          await tx.commit()
          return result
        } catch (error) {
          try {
            await tx.rollback()
          } catch {
            /* The service may already have aborted this transaction. */
          }
          if (error instanceof BusinessError || attempt >= 3) throw error
        }
      }
    },
    async list(owner, tab, now, cursor, limit) {
      const cmd = db.command,
        upcoming = tab === 'upcoming'
      const match = { owner }
      if (cursor) match.sortKey = upcoming ? cmd.gt(cursor) : cmd.lt(cursor)
      const filter = upcoming
        ? { ...match, state: 'ACTIVE', lastEnd: cmd.gt(now) }
        : cmd.or([
            { ...match, state: 'CANCELLED' },
            { ...match, state: 'ACTIVE', lastEnd: cmd.lte(now) },
          ])
      const { data } = await db
        .collection('bookings')
        .where(filter)
        .orderBy('sortKey', upcoming ? 'asc' : 'desc')
        .limit(limit)
        .get()
      return data
    },
  }
}
module.exports = { cloudStore }
