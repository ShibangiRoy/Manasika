FROM node:22.14-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
# Import the datasets into SQLite now, so containers start in under a second instead of
# re-importing ~23,000 records on every start. A volume mounted at /app/data replaces this
# copy; the server then syncs into the volume as usual.
RUN MANASIKA_MEDIA_DATA_DIR=/app/data node scripts/prepare-data.mjs

FROM node:22.14-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/server.mjs ./server.mjs
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/shared ./shared
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/literature-data ./literature-data
COPY --from=build --chown=node:node /app/training/datasets ./training/datasets
COPY --from=build --chown=node:node /app/data ./data
USER node
EXPOSE 4174
CMD ["node", "server.mjs"]
