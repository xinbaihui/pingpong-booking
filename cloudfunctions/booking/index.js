const cloud = require('wx-server-sdk')
const { createApi } = require('./api')
const { cloudStore } = require('./store')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const handle = createApi(cloudStore(cloud.database({ throwOnNotFound: false })))
exports.main = async (event) => {
  const { OPENID, APPID } = cloud.getWXContext()
  const owner =
    APPID && APPID === (process.env.BOOKING_APP_ID || 'wx475aaea2927cffc7') ? OPENID : null
  return handle(event, owner)
}
