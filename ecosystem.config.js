// Load secrets from .env.production at startup so PM2 always hands the app its
// runtime environment — the Next standalone server does NOT read .env files on
// its own. Previously the vars only existed because pm2 inherited them from a
// shell that had sourced the file; `pm2 delete && pm2 start` (or a fresh host)
// silently lost AUTH_SECRET/DATABASE_URL/R2_* and broke auth and uploads.
const fs = require('fs')
const path = require('path')

function loadEnvFile(file) {
  const out = {}
  try {
    for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const line = raw.trim()
      if (!line || line.startsWith('#')) continue
      const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line)
      if (!m) continue
      let v = m[2].trim()
      if (v.startsWith("'") && v.endsWith("'")) {
        v = v.slice(1, -1).replace(/'\\''/g, "'")
      } else if (v.startsWith('"') && v.endsWith('"')) {
        v = v.slice(1, -1).replace(/\\"/g, '"')
      }
      out[m[1]] = v
    }
  } catch {
    // missing file → fall back to whatever PM2 inherited
  }
  return out
}

const fileEnv = loadEnvFile(path.join(__dirname, '.env.production'))

module.exports = {
  apps: [
    {
      name: 'chapturs',
      // standalone output: Next.js copies everything needed into .next/standalone/.
      // Run server.js directly instead of 'next start' — lower memory, faster startup.
      script: '.next/standalone/server.js',
      // Explicit CWD so anything relative resolves against the app root.
      cwd: '/opt/chapturs',
      instances: 1, // single core — cluster mode does nothing useful here
      exec_mode: 'fork',
      node_args: '--max-old-space-size=1400', // hard cap Node.js heap at 1.4GB
      max_memory_restart: '1500M',            // PM2 auto-restarts if RSS hits 1.5GB
      env_production: {
        ...fileEnv,
        NODE_ENV: 'production',
        PORT: 3000,
        HOSTNAME: '127.0.0.1', // nginx proxies from loopback — never expose Next directly
      },
      // Restart policy: don't spin-loop on a broken deploy
      restart_delay: 3000,
      max_restarts: 5,
      min_uptime: '10s',
      // Log rotation
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
    },
  ],
}
