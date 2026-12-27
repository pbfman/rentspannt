# Kleiner Webserver, der nur fertige Dateien ausliefert.
FROM node:24-alpine AS bau
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/sicherheit.conf /etc/nginx/sicherheit.conf
COPY --from=bau /app/dist /usr/share/nginx/html
EXPOSE 8080
