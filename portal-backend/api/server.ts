import config from 'config'

import { app } from './src/app.ts'

const port = config.get<number>('port')
app.listen(port, function () {
  const version = config.get<string>('version')
  console.log(`Portal backend v${version} running on port ${port}`)
})
