const path = require('path');
const fs = require('fs');

const ROOT = __dirname;
const APP = path.join(ROOT, 'app');

// Docker standalone build produces server.js; local dev uses next start
const hasStandaloneServer = fs.existsSync(path.join(APP, 'server.js'));

module.exports = {
  apps: [
    {
      name: 'cocreators-web',
      script: hasStandaloneServer ? 'server.js' : 'node_modules/.bin/next',
      args: hasStandaloneServer ? '' : 'start',
      cwd: APP,
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOSTNAME: '0.0.0.0',
      },
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
    // cocreatie-daemon removed — unified engine handles tools + chat in the web app
  ],
};
