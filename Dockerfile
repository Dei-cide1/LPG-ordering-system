FROM php:8.2-apache

RUN docker-php-ext-install pdo pdo_mysql
RUN a2enmod rewrite proxy proxy_http

# Copy backend (PHP API)
COPY backend /var/www/html

# Copy frontend (static files served at /)
COPY frontend /var/www/html/public

# Copy updated Apache config
COPY backend/apache.conf /etc/apache2/sites-available/000-default.conf

RUN mkdir -p /var/www/html/logs \
    && chown -R www-data:www-data /var/www/html/logs

RUN sed -i 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf

EXPOSE 80