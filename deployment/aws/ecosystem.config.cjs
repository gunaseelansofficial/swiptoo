module.exports = {
  apps: [
    {
      name: 'swiptoo-api',
      cwd: '/opt/swiptoo/api',
      script: 'dist/main.js',
      instances: 1, // REQUIRED: in-memory Socket.IO partner map, dispatch timers, and @Cron
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      max_memory_restart: '900M',
      kill_timeout: 10000,
      node_args: '--max-old-space-size=1024',
      env: {
        NODE_ENV: 'production',
      },
      time: true,
    },
  ],
};
