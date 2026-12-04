FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
# 构建期自检：关键文件存在、服务端语法正确、单测通过
RUN test -s public/index.html && test -s public/app.html && test -s public/admin.html && test -s public/core/tower/vendor/three/three.module.min.js \
 && node --check server.js && for f in core/*.js agents/*.js; do node --check "$f"; done \
 && node --test test/*.test.js
ENV PORT=80 DATA_DIR=/data NODE_ENV=production
VOLUME /data
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1/api/health || exit 1
CMD ["node", "server.js"]
