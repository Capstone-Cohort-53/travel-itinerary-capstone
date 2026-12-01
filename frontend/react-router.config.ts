import type { Config } from "@react-router/dev/config";

export default {
  // Config options...
  // Server-side render by default, to enable SPA mode set this to `false`
  ssr: true,
  // ADDED: behind Caddy the server sees plain http:// while browsers send an https:// Origin, so
  // React Router's CSRF check rejected every form post with 400 "Bad Request". Allow our real domain.
  // DOMAIN comes from project.env through the Docker build argument (see frontend/Dockerfile and
  // docker-compose.yml): this file is read at BUILD time, when env_file values are not available.
  // Host only (no https://). When DOMAIN is not set (local dev, plain http) the list is empty.
  allowedActionOrigins: process.env.DOMAIN ? [process.env.DOMAIN] : [],
} satisfies Config;
