/* 旧链接兼容：/#/xxx 是原来的工作台路由，现在工作台在 /app */
if (/^#\//.test(location.hash)) location.replace("/app" + location.hash);
