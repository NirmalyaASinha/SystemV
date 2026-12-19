module.exports = {
  apps: [
    {
      name: "systemv",
      script: "/home/civo/SystemV/server.mjs",
      cwd: "/home/civo/SystemV",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        HOST: "127.0.0.1",
        PORT: "3040",
      },
    },
  ],
};
