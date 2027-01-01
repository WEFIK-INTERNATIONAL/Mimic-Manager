#!/usr/bin/env bash
# Builds and tests "Wefik Storage Cleaner", the small plugin for WordPress.org (ADR-0024).
#
#   scripts/storage-cleaner.sh build                            makes dist/wefik-storage-cleaner.zip
#   scripts/storage-cleaner.sh test [lint|php|browser|check]    builds it and tests the ZIP on a disposable WordPress in Docker
#
# WP_IMAGE     WordPress image (default wordpress:7.2-php8.3-apache)
# WP_VERSION   changes the WordPress version inside the image
# MULTISITE=1  test on a network
# SHOTS        folder for screenshots
# KEEP=1       leave the containers running
set -euo pipefail
cd "$(dirname "$0")/.."
slug=wefik-storage-cleaner
source=connectors/storage-cleaner
zip=dist/$slug.zip

stage=$(mktemp -d)
mkdir -p "$stage/$slug" dist
cp -r $source/{$slug.php,uninstall.php,readme.txt,includes,assets} "$stage/$slug/"
find "$stage" -type f -exec touch -d "$(date -u +%F) UTC" {} +
(cd "$stage" && find $slug -type f | LC_ALL=C sort | TZ=UTC zip -X -q -D -@ "$stage/$slug.zip")
# Renamed in one step, because tests can run side by side.
cp "$stage/$slug.zip" "$zip.$$" && mv -f "$zip.$$" "$zip"
echo "$zip: $(unzip -Z1 "$zip" | wc -l) files, $(stat -c %s "$zip") bytes, sha256 $(sha256sum "$zip" | cut -c1-64)"
[ "${1:-build}" = test ] || exit 0

what=${2:-all}
run() { [ "$what" = all ] || [ "$what" = "$1" ]; }
if run lint; then
  connectors/wordpress/vendor/bin/phpcs -q --standard=$source/phpcs.xml.dist
  echo "WordPress coding standards, PHP 7.4 and newer: passed"
  [ "$what" = all ] || exit 0
fi
id=wsc-test-$$
port=${PORT:-$((20000 + $$ % 20000))}
cleanup() { [ "${KEEP:-}" ] || { docker stop -t 1 "$id" "$id-db" >/dev/null 2>&1; docker network rm "$id" >/dev/null 2>&1; } || true; }
trap cleanup EXIT
trap 'exit 1' INT TERM
docker network create "$id" >/dev/null
docker run -d --rm --name "$id-db" --network "$id" -e MARIADB_ROOT_PASSWORD=root -e MARIADB_DATABASE=wp mariadb:10.11 >/dev/null
docker run -d --rm --name "$id" --network "$id" -p "127.0.0.1:$port:$port" -v "$(realpath $source):/src:ro" -v "$(realpath connectors/wordpress/vendor):/vendor:ro" \
  -e WORDPRESS_DB_HOST="$id-db" -e WORDPRESS_DB_USER=root -e WORDPRESS_DB_PASSWORD=root -e WORDPRESS_DB_NAME=wp \
  -e WORDPRESS_DEBUG=1 -e WORDPRESS_CONFIG_EXTRA="define( 'WP_DEBUG_LOG', '/tmp/php.log' ); define( 'WP_DEBUG_DISPLAY', false ); define( 'AUTOMATIC_UPDATER_DISABLED', true );" "${WP_IMAGE:-wordpress:7.2-php8.3-apache}" >/dev/null
# Serve on the public port inside the container too, so WordPress can reach itself.
docker exec "$id" sh -c "echo 'Listen $port' >> /etc/apache2/ports.conf; sed -i 's/\*:80>/*:80 *:$port>/' /etc/apache2/sites-enabled/000-default.conf"
docker cp -q "$(realpath "$(command -v wp || echo node_modules/.cache/wp-cli.phar)")" "$id:/usr/local/bin/wp"
docker cp -q "$stage/$slug.zip" "$id:/tmp/$slug.zip"
wp() { docker exec -u www-data "$id" wp "$@"; }
for _ in $(seq 60); do docker exec "$id" test -f wp-config.php && docker exec "$id-db" mariadb -uroot -proot wp -e 'select 1' >/dev/null 2>&1 && break; sleep 1; done
docker exec "$id" apachectl -k graceful 2>/dev/null
[ -z "${WP_VERSION:-}" ] || wp core download --version="$WP_VERSION" --force >/dev/null
wp core install --url="http://localhost:$port" --title="Harbour Bakery" --admin_user=admin --admin_password=admin-local-test --admin_email=admin@example.test --skip-email >/dev/null
[ -z "${MULTISITE:-}" ] || wp core multisite-convert >/dev/null
wp plugin install "/tmp/$slug.zip" "--activate${MULTISITE:+-network}" >/dev/null
echo "WordPress $(wp core version), PHP $(docker exec "$id" php -r 'echo PHP_VERSION;')${MULTISITE:+, network}: $slug $(wp plugin get $slug --field=version)"

if run php; then
  docker exec -u www-data -e MIMIC_ENV=test -e HTTP_HOST="localhost:$port" "$id" php /vendor/bin/phpunit -c /src/tests/phpunit.xml | tee "$stage/php.log"
  grep -q '^OK' "$stage/php.log" # WordPress can exit early with status 0.
fi
if run browser; then
  WP_URL="http://localhost:$port" CONTAINER="$id" node e2e/storage-cleaner.e2e.mjs ${SHOTS:-}
fi
if run check; then
  wp plugin install plugin-check --activate >/dev/null 2>&1
  echo "Plugin Check $(wp plugin get plugin-check --field=version):"
  # The directory refuses errors. We refuse warnings too.
  report=$(wp plugin check $slug --mode=new --include-low-severity-errors --include-low-severity-warnings --format=csv --fields=file,line,type,code,message 2>&1 || true)
  echo "$report"
  ! grep -qE ',(ERROR|WARNING),' <<<"$report"
fi
log=$(docker exec "$id" cat /tmp/php.log 2>/dev/null | grep -E 'PHP |Storage Cleaner' | grep -vE 'wp_update_|wp_version_check|plugin-check|phar://' || true)
if [ -n "$log" ]; then echo "Unexpected log entries:"; echo "$log" | sort | uniq -c | head -20; exit 1; fi
echo "Passed: $what"
