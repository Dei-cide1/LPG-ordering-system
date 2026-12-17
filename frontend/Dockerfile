FROM nginx:1.27-alpine

COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/index.html /usr/share/nginx/html/index.html
COPY frontend/pages /usr/share/nginx/html/pages
COPY frontend/assets /usr/share/nginx/html/assets

EXPOSE 80
