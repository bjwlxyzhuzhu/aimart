FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=80 DATA_DIR=/data TZ=Asia/Shanghai
COPY package.json ./
RUN npm install --omit=dev --omit=optional --no-audit --no-fund && npm cache clean --force
COPY server.js agents.js industries.js kb.js index.html admin.html app.js scene.js ./
COPY tower ./tower
# 三个行业完整平台（挂在 /huxi/ /haiguan/ /jianglian/），各装各的依赖，构建期跑单测
COPY huxi/package*.json ./huxi/
COPY haiguan/package*.json ./haiguan/
COPY jianglian/package*.json ./jianglian/
RUN for d in huxi haiguan jianglian; do (cd $d && npm ci --omit=dev --no-audit --no-fund) || exit 1; done && npm cache clean --force
COPY huxi ./huxi
COPY haiguan ./haiguan
COPY jianglian ./jianglian
RUN for d in huxi haiguan jianglian; do (cd $d && node --check server.js && node --test test/*.test.js) || exit 1; done
RUN mkdir -p /data && node --check server.js && node --check agents.js && node --check industries.js && node --check kb.js \
 && test -s tower/index.html && test -s tower/vendor/three/three.module.min.js && test -s node_modules/three/build/three.module.min.js && test -s node_modules/react-dom/umd/react-dom.production.min.js \
 && test -s node_modules/pdfjs-dist/build/pdf.min.mjs && test -s node_modules/mammoth/mammoth.browser.min.js
VOLUME ["/data"]
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget --spider -q http://127.0.0.1/healthz || exit 1
CMD ["node", "server.js"]
