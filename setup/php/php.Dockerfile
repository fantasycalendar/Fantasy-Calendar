# Pinned to the Bref 2 / Amazon Linux 2 generation that production uses (bref/bref 2.x,
# bref/extra-php-extensions 1.x). The extra images' "latest" tags are Bref 3 / AL2023 builds
# which need a newer glibc than the Bref 2 base image has.
FROM bref/extra-redis-php-82:1 AS redisextra
FROM bref/extra-gmp-php-82:1 AS gmpextra
FROM bref/extra-imagick-php-82:1 AS imagickextra
FROM bref/php-82-fpm-dev:2
# Copy GMP first (no conflicts)
COPY --from=gmpextra /opt /opt
# Copy Redis extension selectively (avoid overwriting /opt entirely)
COPY --from=redisextra /opt/bref/extensions/redis.so /opt/bref/extensions/redis.so
COPY --from=redisextra /opt/bref/etc/php/conf.d/ /opt/bref/etc/php/conf.d/
COPY --from=imagickextra /opt /opt

RUN yum -y install mysql

WORKDIR /var/task

COPY . .

ENV APP_NAME FantasyCalendar
ENV DB_CONNECTION mysql
ENV DB_PORT 3306
ENV WEBADDRESS /
