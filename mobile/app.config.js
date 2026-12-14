const fs = require('fs')
const path = require('path')

// Payment alerts with the app closed go through Firebase Cloud Messaging, which needs the Firebase
// project's google-services.json. On expo.dev it is a file environment variable, GOOGLE_SERVICES_JSON,
// so it never sits in the repository; for a build on your own computer, a google-services.json in this
// folder works too. Without either, the app builds the same and shows alerts while it is open.
module.exports = ({ config }) => {
  const local = path.join(__dirname, 'google-services.json')
  const file = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(local) ? './google-services.json' : null)
  if (file) config.android = { ...config.android, googleServicesFile: file }
  return config
}
