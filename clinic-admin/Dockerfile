# AWS CodeBuild (from clinic-admin/): docker build -f Dockerfile ..
# Build context is the monorepo root (..).

FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat

FROM base AS deps
WORKDIR /app/clinic-admin
COPY clinic-admin/package.json clinic-admin/package-lock.json ./
RUN npm ci

FROM base AS builder
WORKDIR /app/clinic-admin
COPY --from=deps /app/clinic-admin/node_modules ./node_modules
COPY clinic-admin/ ./

ENV NEXT_TELEMETRY_DISABLED=1

# NEXT_PUBLIC_* values are baked in at build time (set in CodeBuild / platform env).
ARG NEXT_PUBLIC_COGNITO_USER_POOL_ID
ARG NEXT_PUBLIC_COGNITO_CLIENT_ID
ARG NEXT_PUBLIC_COGNITO_DOMAIN
ARG NEXT_PUBLIC_MAIN_APP_URL
ARG NEXT_PUBLIC_AUTH_BYPASS
ARG NEXT_PUBLIC_OAUTH_REDIRECT_SIGN_IN
ARG NEXT_PUBLIC_OAUTH_REDIRECT_SIGN_OUT

ENV NEXT_PUBLIC_COGNITO_USER_POOL_ID=$NEXT_PUBLIC_COGNITO_USER_POOL_ID
ENV NEXT_PUBLIC_COGNITO_CLIENT_ID=$NEXT_PUBLIC_COGNITO_CLIENT_ID
ENV NEXT_PUBLIC_COGNITO_DOMAIN=$NEXT_PUBLIC_COGNITO_DOMAIN
ENV NEXT_PUBLIC_MAIN_APP_URL=$NEXT_PUBLIC_MAIN_APP_URL
ENV NEXT_PUBLIC_AUTH_BYPASS=$NEXT_PUBLIC_AUTH_BYPASS
ENV NEXT_PUBLIC_OAUTH_REDIRECT_SIGN_IN=$NEXT_PUBLIC_OAUTH_REDIRECT_SIGN_IN
ENV NEXT_PUBLIC_OAUTH_REDIRECT_SIGN_OUT=$NEXT_PUBLIC_OAUTH_REDIRECT_SIGN_OUT

RUN npm run build

FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/clinic-admin/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/clinic-admin/.next/static ./.next/static

USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
