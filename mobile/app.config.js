const fs = require('fs')
const path = require('path')

// Payment alerts with the app closed go through Firebase Cloud Messaging. Drop the Firebase
// project's google-services.json into this folder and the next build uses it; without it the
// app builds the same and shows alerts while it is open.
module.exports = ({ config }) => {
  if (fs.existsSync(path.join(__dirname, 'google-services.json'))) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' }
  }
  return config
}
