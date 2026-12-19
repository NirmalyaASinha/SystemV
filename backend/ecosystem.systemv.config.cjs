module.exports = {
  apps: [
    {
      name: "systemv-api",
      cwd: "/home/civo/SystemV/backend",
      script: "src/server.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: 4100,
        HOST: "127.0.0.1"
      },
      error_file: "/home/civo/SystemV/logs/systemv-api-error.log",
      out_file: "/home/civo/SystemV/logs/systemv-api-out.log",
      time: true
    }
  ]
};
