# Mimic Manager on WordPress.org

**Status:** READY TO SUBMIT
**Last-reviewed:** 2027-01-01
**Applies-to-version:** 1.0.0

This is the small edition in `connectors/wordpress-org`. Why it exists, and why the full edition cannot be submitted, is in [ADR-0024](../architecture/adr/0024-small-storage-plugin-for-wordpress-org.md).

| | Edition for WordPress.org | Full edition |
|---|---|---|
| File | `dist/mimic-manager.zip`, about 20 KB | `apps/pwa/public/demo/mimic-manager.zip`, about 310 KB |
| Version | 1.0.x, never higher | 1.3.0 and newer |
| Does | measures, cleans up, undoes | also file manager, editor, images, speed, SEO |
| Updates come from | WordPress.org | our website, signed |

Both have the same name and the same folder, so a site can have only one of them.

## Submit

1. The file to upload is `dist/mimic-manager.zip`. It is the only file in `dist`, and always the current version: the pipeline fails when it is not. `scripts/wordpress-org.sh test` builds it again and tests exactly that file.
2. Open <https://wordpress.org/plugins/developers/add/> with the WordPress.org account of Wefik (`wefikofficial`).
3. Read the FAQ and the guidelines that the form links to, then tick the boxes. What they ask for is checked below. The form also says that file managers are not accepted. That is about the full edition. This one is not a file manager.
4. Press **Select File** and choose `dist/mimic-manager.zip`. If the file has more than 300 KB, it is the wrong one.
5. Paste the text below into **Additional Information**.
6. Press **Upload**. The next page names the address ("slug"). It must be `mimic-manager`. If it is not, change it on that page.
7. WordPress.org sends an email. Look in the spam folder too. Everything else happens by replying to that email, in English.

```text
This plugin helps administrators whose hosting is full. It measures wp-content, lists old backups, database copies and log files, and moves the ones the administrator chooses to a trash. From there they can be restored for 30 days.

It is not a file manager, and it cannot insert or run code:
- Nobody can create, upload, open, edit, rename or download files with it.
- The server only moves files whose name is that of a backup archive, a database copy or a log. PHP, JavaScript and all other types are refused, on the way into the trash and on the way back. See Scanner::type(), Scanner::kind() and Scanner::leftover().
- Files in the plugin, theme and language folders are only measured. The only exceptions are the log files of PHP and WordPress, error_log and debug.log.
- It writes only three files of its own, which keep visitors out of the trash folder: index.php, .htaccess and web.config.
- Every REST route needs manage_options, on a network manage_network_options.
- It contacts no other server. It has no update checker, no third-party code and no minified files.

About the name: Mimic Manager is our own brand, https://mimicmanager.wefik.world. There we offer a bigger edition under the same name, which also has a file manager. You do not accept file managers, so this is a separate edition with its own code and without one. It does not contain, load, install or advertise the bigger edition, and it gets its updates only from WordPress.org. Existing copies of the bigger edition will not be overwritten. Since 1.3.0 the bigger edition has an Update URI header. This edition stays at 1.0.x, and the oldest version we offered on our website was 1.1.1.

What is different from disk usage plugins: it recognizes what was left behind, says which backup plugin made it, marks the newest backup, and uses a trash, so that a cleanup can be undone.

Files are moved with WP_Filesystem_Direct. It is used directly, because the FTP methods would need a password in every REST request. The trash is a folder with a random name below wp_upload_dir(). Plugin Check 2.2.0 reports no errors and no warnings. Tested on WordPress 6.4 to 7.2, PHP 7.4 to 8.5, and multisite.
```

### If it says "That plugin name is already in use"

Then WordPress.org knows at least 100 sites with a plugin called Mimic Manager. Most likely these are copies of our own full edition, and our own test sites. Their [FAQ](https://developer.wordpress.org/plugins/wordpress-org/plugin-developer-faq/) describes this case: they ask for an email, and then help you past the message. They can send a link with which the upload works. Do not change the name. Send this from the email address of the `wefikofficial` account to plugins@wordpress.org:

```text
Subject: "That plugin name is already in use": Mimic Manager is our own plugin

Hello,

I want to submit "Mimic Manager" (slug mimic-manager) with the account wefikofficial. The upload says that this name is already in use outside WordPress.org.

As far as we know, these are copies of our own plugin, and our own test sites. We make Mimic Manager and offer a bigger edition on our website, https://mimicmanager.wefik.world. That edition has a file manager, which you do not accept. So we made a separate edition without one for the directory.

Existing sites will not be overwritten. Since version 1.3.0 the bigger edition has an Update URI header. The edition for the directory stays at 1.0.x, and the oldest version we offered on our website was 1.1.1.

Could you please allow the upload for our account?

Thank you
Wefik
```

## What the form asks for

| The form says | This edition |
|---|---|
| Complies with all guidelines | No tracking, no ads, no locked features, GPL-2.0-or-later, readable code without a build step. Open question: guideline 3, see ADR-0024 |
| Tested with Plugin Check | 2.2.0, no errors and no warnings, also none of low severity |
| Distinct name | Our own brand. Nobody has this name in the directory. The nearest is "Mimic Guard" by somebody else, which fights spam in forms |
| The account is the owner | `wefikofficial`. WordPress.org checks owners by their email address. An address at wefik.in would be a stronger proof than one at Gmail |
| No artificial limits | None |
| No code insertion, no file manager | See the text above |
| No code from elsewhere | No requests to other servers at all |
| Not like hundreds of others | There are plugins that show disk usage, and plugins that clean the database, one of them with undo. We found none that recognizes old backup files and can undo their removal (descriptions of seven plugins, 2027-01-01) |

Some points only WordPress.org itself can check: how many sites it knows with this name, two-factor sign-in of the account, and other plugins of the account in review.

Only one plugin can be in review at a time. Do not upload the plugin a second time: changes go into a reply to the email.

The address becomes `wordpress.org/plugins/mimic-manager` and cannot be changed after the approval.

## After the approval

The email contains the address of the SVN repository.

1. Put the content of the ZIP into `trunk/`, and a copy of it into `tags/1.0.0/`.
2. Put the PNG files and `icon.svg` from `connectors/wordpress-org/.wordpress-org/` into `assets/`.
3. Commit. The page appears within minutes.
4. Explain the two editions on our website: the answer "Why is it not in the WordPress plugin directory?" in `apps/pwa/src/app/facts.ts` is out of date then. It should also say that installing one edition replaces the other, and that the trash should be emptied before.

## A new version

1. Raise `Version` and `VERSION` in `mimic-manager.php` and `Stable tag` in `readme.txt`, and describe the change under `== Changelog ==`. **Stay at 1.0.x:** a higher version would be offered to older copies of the full edition and take away their file manager.
2. `scripts/wordpress-org.sh test`, also with `WP_IMAGE=wordpress:6.4.1-php8.0-apache` and `MULTISITE=1`.
3. Commit the new ZIP in `dist` together with the change.
4. Copy the files to `trunk/` and `tags/<version>/`. WordPress.org delivers the update.

When a new WordPress comes out: test, then raise `Tested up to` in `trunk/readme.txt`.
