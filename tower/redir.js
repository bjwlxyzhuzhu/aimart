/* 旧链接兼容：原来的行业超市用 #home、#ind/xxx 这类地址，现在它在 /app */
if (location.hash.length > 1) location.replace("/app" + location.hash);
