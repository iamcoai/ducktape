const path = require('path');
const fs = require('fs');

const ROOT = __dirname;
const APP = path.join(ROOT, 'app');
const CLI = path.join(ROOT, 'cocreatie-cli');

// Docker standalone build produces server.js; local dev uses next start
const hasStandaloneServer = fs.existsSync(path.join(APP, 'server.js'));

module.exports = {
  apps: [
    {
      name: 'solarif-web',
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
    {
      name: 'cocreatie-daemon',
      script: 'server.js',
      cwd: CLI,
      env: {
        NODE_ENV: 'production',
        DAEMON_PORT: 18800,
        SOLARIF_ROOT: APP,
        NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || 'solarif-dev-secret-change-in-production',
      },
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '2G',
      kill_timeout: 10000,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
