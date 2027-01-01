#!/usr/bin/env bash
# Tests the plugin on a disposable WordPress in Docker.
#
#   scripts/plugin/test.sh [php|files|site|mobile|check|all]
#   scripts/plugin/test.sh update   installs a newer version over an older one; not part of "all"
#   RELEASE=1 scripts/plugin/test.sh update   the same with the signed files in apps/pwa/public
#
# WP_IMAGE  WordPress image (default wordpress:7.2-php8.3-apache)
# PLUGIN    source or path of an unpacked build (default connectors/wordpress)
# MULTISITE=1  test on a network
# KEEP=1    leave the containers running
set -euo pipefail
cd "$(dirname "$0")/../.."
what=${1:-all}
image=${WP_IMAGE:-wordpress:7.2-php8.3-apache}
id=mm-test-$$
port=${PORT:-$((20000 + $$ % 20000))}
plugin=$(realpath "${PLUGIN:-connectors/wordpress}")
tests=$(realpath connectors/wordpress)
# An update replaces files, so that test works on a copy.
target=/var/www/html/wp-content/plugins/mimic-manager
auto="define( 'AUTOMATIC_UPDATER_DISABLED', true );"
# Our test sites must not count as installs of this name on WordPress.org, so they answer its update check themselves (ADR-0024).
quiet="\$GLOBALS['wp_filter']['pre_http_request'][10][] = [ 'accepted_args' => 3, 'function' => fn( \$r, \$a, \$url ) => strpos( \$url, '/update-check/' ) ? [ 'headers' => [], 'cookies' => [], 'response' => [ 'code' => 200, 'message' => 'OK' ], 'body' => '{\"plugins\":[],\"themes\":[],\"no_update\":[],\"translations\":[]}' ] : \$r ];"
[ "$what" != update ] || { target=/mm-plugin; auto=; }
cleanup() { [ "${KEEP:-}" ] || { docker rm -fv "$id" "$id-db" >/dev/null 2>&1; docker network rm "$id" >/dev/null 2>&1; } || true; }
trap cleanup EXIT
trap 'exit 1' INT TERM

[ -x "$tests/vendor/bin/phpunit" ] || composer --working-dir="$tests" install --no-interaction --quiet
docker network create "$id" >/dev/null
docker run -d --name "$id-db" --network "$id" -e MARIADB_ROOT_PASSWORD=root -e MARIADB_DATABASE=wp mariadb:10.11 >/dev/null
docker run -d --name "$id" --network "$id" -p "127.0.0.1:$port:$port" -v "$plugin:$target:ro" -v "$tests:/mm-tests:ro" -v "$(realpath apps/pwa/public):/mm-site:ro" \
  -e WORDPRESS_DB_HOST="$id-db" -e WORDPRESS_DB_USER=root -e WORDPRESS_DB_PASSWORD=root -e WORDPRESS_DB_NAME=wp \
  -e WORDPRESS_DEBUG=1 -e WORDPRESS_CONFIG_EXTRA="define( 'WP_DEBUG_LOG', true ); define( 'WP_DEBUG_DISPLAY', false ); $auto $quiet" "$image" >/dev/null
# Serve on the public port inside the container too, so WordPress can reach itself.
# The PHP tests change files from the command line, which cannot clear the web server's compiled code, so that is off for them.
docker exec "$id" sh -c "echo 'Listen $port' >> /etc/apache2/ports.conf; sed -i 's/\*:80>/*:80 *:$port>/' /etc/apache2/sites-enabled/000-default.conf; echo 'opcache.revalidate_freq=0' > /usr/local/etc/php/conf.d/zz-test.ini"
cli=$(command -v wp || true)
if [ -z "$cli" ]; then
  cli=node_modules/.cache/wp-cli.phar
  [ -s "$cli" ] || { mkdir -p node_modules/.cache; curl -fsSL --max-time 60 https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar -o "$cli"; chmod +x "$cli"; }
fi
docker cp -q "$(realpath "$cli")" "$id:/usr/local/bin/wp"
wp() { docker exec -u www-data "$id" wp "$@"; }
for _ in $(seq 60); do docker exec "$id" test -f wp-config.php && docker exec "$id-db" mariadb -uroot -proot wp -e 'select 1' >/dev/null 2>&1 && break; sleep 1; done
for _ in $(seq 30); do docker exec "$id" curl -s -o /dev/null http://localhost/ && break; sleep 1; done
docker exec "$id" apachectl -k graceful 2>/dev/null
wp core install --url="http://localhost:$port" --title="Harbour Bakery" --admin_user=admin --admin_password=admin-local-test --admin_email=admin@example.test --skip-email >/dev/null
[ "$what" != update ] || docker exec -u www-data "$id" php /mm-tests/tests/update/prepare.php /mm-plugin /var/www/html ${RELEASE:+/mm-site}
if [ "${MULTISITE:-}" ]; then
  wp core multisite-convert >/dev/null
  wp plugin activate mimic-manager --network
else
  wp plugin activate mimic-manager
fi
echo "WordPress $(wp core version), PHP $(docker exec "$id" php -r 'echo PHP_VERSION;')"

run() { [ "$what" = all ] || [ "$what" = "$1" ]; }
if run php; then
  docker exec -u www-data -e MIMIC_ENV=test -e HTTP_HOST="localhost:$port" -e WP_LOAD=/var/www/html/wp-load.php -w /mm-tests "$id" php vendor/bin/phpunit | tee "/tmp/$id.log"
  grep -q "^OK" "/tmp/$id.log" # WordPress can exit early with status 0.
  rm "/tmp/$id.log"
fi
if run files || run site || run mobile; then
  # From here on like a real host: PHP keeps compiled code for a minute instead of looking at each file every time.
  docker exec "$id" sh -c "echo 'opcache.revalidate_freq=60' > /usr/local/etc/php/conf.d/zz-test.ini; apachectl -k graceful 2>/dev/null"
  docker exec -u www-data "$id" sh -c 'mkdir -p wp-content/plugins/mm-cached/one wp-content/plugins/mm-cached/two wp-content/plugins/mm-cached/three && cd wp-content/plugins/mm-cached &&
    { echo "<?php // Plugin Name: MM Cached"; for file in one/a.php two/a.php three/a.php trashed.php replaced.php edited.inc; do echo "<?php" > $file; echo "require __DIR__ . \"/$file\";"; done; } > mm-cached.php &&
    touch -d "1 hour ago" *.* */*.php'
  wp plugin activate mm-cached >/dev/null
  docker exec -u www-data "$id" php -r '$i = imagecreatetruecolor( 1600, 1000 ); for ( $x = 0; $x < 1600; $x++ ) { for ( $y = 0; $y < 1000; $y++ ) { imagesetpixel( $i, $x, $y, (int) ( 128 + 100 * sin( $x / 90 ) + rand( 0, 20 ) ) << 16 | (int) ( 120 + 90 * cos( $y / 70 ) ) << 8 | (int) ( $x / 7 ) ); } } imagejpeg( $i, "/tmp/sunrise.jpg", 95 );'
  wp media import /tmp/sunrise.jpg --porcelain >/dev/null
  group=$what
  [ "$what" = all ] && group=
  WP_URL="http://localhost:$port" MM_GROUP="$group" node e2e/plugin.e2e.mjs ${SHOTS:-}
fi
if [ "$what" = update ]; then
  WP_URL="http://localhost:$port" MM_GROUP=update node e2e/plugin.e2e.mjs ${SHOTS:-}
fi
if run check; then
  wp plugin install plugin-check --activate >/dev/null
  # Updates from our own website are not allowed on WordPress.org. This plugin cannot be there anyway (docs/operations/SEO.md).
  report=$(wp plugin check mimic-manager --format=csv --exclude-directories=vendor,tests --ignore-codes=plugin_updater_detected || true)
  echo "$report"
  if grep -qE ',ERROR,' <<<"$report"; then exit 1; fi
fi
if docker exec "$id" test -f wp-content/debug.log; then
  # The crash tests cause fatal errors on purpose, in mm-* files only.
  log=$(docker exec "$id" cat wp-content/debug.log | grep -E 'PHP (Warning|Notice|Deprecated)|Mimic Manager:' | grep -vE 'mm[-_]|Conditional query tags|wp_update_|wp-cli|wp_version_check|wrong with WordPress.org' || true)
  [ "${KEEP:-}" ] && docker exec "$id" cat wp-content/debug.log | grep "Mimic Manager:" | sort | uniq -c | head -5
  if [ -n "$log" ]; then echo "Unexpected log entries:"; echo "$log" | sort | uniq -c | head -20; exit 1; fi
fi
echo "Passed: $what"
