FROM node:22-slim

WORKDIR /app

# Dev dependencies stay installed: next build needs them and npm start runs server.ts through tsx.
COPY package.json package-lock.json ./
RUN npm ci

COPY next.config.ts tsconfig.json server.ts theme.template.ts ./
COPY public ./public
COPY src ./src
RUN npm run build

ENV NODE_ENV=production
# Render sets PORT; 3000 is the local default.
EXPOSE 3000
CMD ["npm", "start"]
