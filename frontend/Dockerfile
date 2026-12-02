FROM node:24-alpine AS development-dependencies-env
COPY . /app
WORKDIR /app
RUN npm ci

FROM node:24-alpine AS production-dependencies-env
COPY ./package.json package-lock.json /app/
WORKDIR /app
RUN npm ci --omit=dev

FROM node:24-alpine AS build-env
COPY . /app/
COPY --from=development-dependencies-env /app/node_modules /app/node_modules
WORKDIR /app
# ADDED: the public domain, passed in by docker-compose, so react-router.config.ts can read it during the build
ARG DOMAIN
ENV DOMAIN=$DOMAIN
# ADDED: stop the build when DOMAIN is empty. An empty DOMAIN builds a site that looks fine but rejects every
# form post and sign-in (React Router's origin check) once it is served over https behind Caddy.
# Build with: docker compose --env-file project.env up -d --build frontend
RUN if [ -z "$DOMAIN" ]; then \
      echo "ERROR: DOMAIN is empty, so this build would reject every form post and sign-in." >&2; \
      echo "Build with: docker compose --env-file project.env up -d --build frontend" >&2; \
      echo "(project.env must contain DOMAIN=your.domain.com, host only, no https://)" >&2; \
      exit 1; \
    fi
RUN npm run build

FROM node:24-alpine
COPY ./package.json package-lock.json /app/
COPY --from=production-dependencies-env /app/node_modules /app/node_modules
COPY --from=build-env /app/build /app/build
WORKDIR /app
CMD ["npm", "run", "start"]
