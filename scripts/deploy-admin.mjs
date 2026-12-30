import { createRequire } from 'node:module'
import { mkdtemp, copyFile } from 'node:fs/promises'
import path from 'node:path'

// The workflow installs miniprogram-ci in the runner's temporary NODE_PATH.
const require = createRequire(import.meta.url)
const ci = require('miniprogram-ci')

async function deploy() {
  const project = new ci.Project({
    appid: require('../release/project.config.json').appid,
    type: 'miniProgram',
    projectPath: 'release',
    privateKeyPath: path.join(process.env.RUNNER_TEMP, 'wechat-upload.key'),
  })
  const options = { project, env: process.env.CLOUDBASE_ENV_ID }
  await ci.cloud.uploadFunction({
    ...options,
    name: 'adminBooking',
    path: 'release/cloudfunctions/adminBooking',
    remoteNpmInstall: true,
  })
  const entry = await mkdtemp(path.join(process.env.RUNNER_TEMP, 'admin-entry-'))
  await copyFile('release/admin-web/index.html', path.join(entry, 'index.html'))
  await ci.cloud.uploadStaticStorage({
    ...options,
    path: 'release/admin-web/assets',
    remotePath: 'admin/assets',
  })
  await ci.cloud.uploadStaticStorage({ ...options, path: entry, remotePath: 'admin' })
}
deploy().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
