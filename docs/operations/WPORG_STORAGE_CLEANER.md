# Wefik Storage Cleaner on WordPress.org

**Status:** READY TO SUBMIT
**Last-reviewed:** 2027-01-01
**Applies-to-version:** 1.0.0

This is the small plugin in `connectors/storage-cleaner`. Why it exists, and why Mimic Manager itself cannot be submitted, is in [ADR-0024](../architecture/adr/0024-small-storage-plugin-for-wordpress-org.md).

## Submit

1. `scripts/storage-cleaner.sh test` builds `dist/wefik-storage-cleaner.zip` and tests exactly that file.
2. Open <https://wordpress.org/plugins/developers/add/> with the WordPress.org account of Wefik (`wefikofficial`).
3. Read the FAQ and the guidelines that the form links to, then tick the boxes. What they ask for is checked below.
4. Choose `dist/wefik-storage-cleaner.zip`. Never `mimic-manager.zip`.
5. Paste this into **Additional Information**:

```text
This plugin helps administrators whose hosting is full. It measures wp-content, lists old backups, database copies and log files, and moves the ones the administrator chooses to a trash. From there they can be restored for 30 days.

It is not a file manager, and it cannot insert or run code:
- It cannot create, upload, open, edit, rename or download files.
- The server only moves files whose name is that of a backup archive, a database copy or a log. PHP, JavaScript and all other types are refused, on the way into the trash and on the way back. See Scanner::type(), Scanner::kind() and Scanner::leftover().
- Files in the plugin, theme and language folders are only measured. The only exceptions are PHP's own error_log and debug.log.
- Every REST route needs manage_options, on a network manage_network_options.
- It contacts no other server. It has no update checker, no third-party code and no minified files.

What is different from disk usage plugins: it recognizes what was left behind, says which backup plugin made it, marks the newest backup, and every cleanup can be undone.

Files are moved with WP_Filesystem_Direct. It is used directly, because the FTP methods would need a password in every REST request. The trash is a folder with a random name below wp_upload_dir(). Tested with Plugin Check 2.2.0 without errors or warnings, on WordPress 6.4 to 7.2, PHP 7.4 to 8.5, and multisite.
```

## What the form asks for

| The form says | This plugin |
|---|---|
| Complies with all guidelines | No tracking, no ads, no locked features, GPL-2.0-or-later, readable code without a build step |
| Tested with Plugin Check | 2.2.0, no errors and no warnings, also none of low severity |
| Distinct name | Starts with the name of the company. Nothing similar in the directory or on the web (searched on 2027-01-01) |
| The account is the owner | `wefikofficial`. WordPress.org checks owners by their email address. An address at wefik.in would be a stronger proof than one at Gmail |
| No artificial limits | None |
| No code insertion, no file manager | See the text above |
| No code from elsewhere | No requests to other servers at all |
| Not like hundreds of others | There are plugins that show disk usage, and plugins that clean the database, one of them with undo. We found none that recognizes old backup files and can undo their removal (descriptions of seven plugins, 2027-01-01) |

Only one plugin can be in review at a time. The first answer comes by email to the address of the account. Reply to that email, and do not upload the plugin a second time.

## After the approval

The email contains the address of the SVN repository.

1. Put the content of the ZIP into `trunk/`, and a copy of it into `tags/1.0.0/`.
2. Put the PNG files and `icon.svg` from `connectors/storage-cleaner/.wordpress-org/` into `assets/`.
3. Commit. The page appears within minutes.

## A new version

1. Raise `Version` and `VERSION` in `wefik-storage-cleaner.php` and `Stable tag` in `readme.txt`, and describe the change under `== Changelog ==`.
2. `scripts/storage-cleaner.sh test`, also with `WP_IMAGE=wordpress:6.4.1-php8.0-apache` and `MULTISITE=1`.
3. Copy the files to `trunk/` and `tags/<version>/`. WordPress.org delivers the update.

When a new WordPress comes out: test, then raise `Tested up to` in `trunk/readme.txt`.
