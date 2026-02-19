module.exports = {
  apps: [
    {
      name: 'linkedin-post-automate-backend',
      script: 'src/server.js',
      cwd: './backend',
      instances: 1, // Increase to 'max' for cluster mode after ensuring stateless design
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'development',
        PORT: 5000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      error_file: './backend/logs/pm2-error.log',
      out_file: './backend/logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
