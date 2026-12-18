# Keep these tags in sync with setup/php/php.Dockerfile
FROM bref/extra-redis-php-82:1 AS redisextra
FROM bref/extra-gmp-php-82:1 AS gmpextra
FROM bref/extra-imagick-php-82:1 AS imagickextra
FROM bref/php-82-fpm-dev:2
COPY --from=gmpextra /opt /opt
COPY --from=redisextra /opt/bref/extensions/redis.so /opt/bref/extensions/redis.so
COPY --from=redisextra /opt/bref/etc/php/conf.d/ /opt/bref/etc/php/conf.d/
COPY --from=imagickextra /opt /opt
COPY --from=composer:latest /usr/bin/composer /usr/local/bin/composer

WORKDIR /var/task
