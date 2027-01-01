=== Wefik Storage Cleaner ===
Contributors: wefikofficial
Tags: disk usage, storage, cleanup, backup, debug log
Requires at least: 6.4
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Hosting full? See what takes up the space. Move old backups, database copies and logs to a trash, and undo it if you need to.

== Description ==

When a hosting account is full, the reason is often not the website itself. It is what was left behind: backups from years ago, copies of the database, a log file that has grown for months.

Wefik Storage Cleaner measures your `wp-content` folder. It shows you what takes up the space, and which files you may no longer need. You choose what goes, and everything goes to a trash first.

**What it finds**

* **Old backups.** For twelve backup plugins, such as UpdraftPlus, All-in-One WP Migration, Duplicator, BackWPup and WPvivid, it also says who made them, and marks the newest one.
* **Copies of the database,** such as `.sql` files. They can contain passwords and customer data.
* **Log files,** such as `debug.log` and `error_log`.
* **The largest other files and folders,** so that you know where to look next. Files of your Media Library link to their edit screen.

**What keeps your site safe**

* You choose every file. Nothing is moved by itself.
* The trash keeps files for 30 days. One click puts a file back in its old place.
* Plugins, themes and translations are only measured. The server refuses to move anything that is not a backup, a database copy or a log file.
* Your Media Library is left alone. So are the folders in which WooCommerce, Easy Digital Downloads, Download Monitor, Gravity Forms and WPForms keep products and files from visitors.
* A backup that was changed within the last hour is left alone as well, because it may still be running.
* Moving a file to the trash usually needs no free space, so this also works when your hosting is full.

This is not a file manager. It cannot create, upload, open, edit or rename files. It does not contact other servers.

== Installation ==

1. Install and activate the plugin. On a network of sites, activate it for the main site or for the whole network.
2. Open **Tools → Storage Cleaner**.
3. Choose the files you do not need, and move them to the trash.
4. Empty the trash when you are sure. Only then the space is free.

== Frequently Asked Questions ==

= Where do I find it? =

Under **Tools → Storage Cleaner**. On a network of sites, only network administrators see it, because all sites share one `wp-content` folder.

= I moved files to the trash. Why is my hosting still full? =

Files in the trash still take up space. **Empty trash** deletes them right away. Otherwise WordPress deletes them after 30 days, or after the number of days in `EMPTY_TRASH_DAYS`.

= Can I delete old backups? =

Yes, if you do not need them. Keep the newest one, unless you have a copy somewhere else, not on the same hosting. This plugin cannot know that.

= Why is a large file not on the list? =

The list contains only database copies, log files and backups. Backups and most logs have to be larger than 1 MB. In the uploads folder, an archive counts only if its name or its folder says that it is a backup, because it could also be a product or something a visitor has sent. Everything else that is large is under **Largest other files**.

= Does it measure everything on my hosting? =

No, only `wp-content`. With most hosting companies, emails, databases and files outside of this folder count as well. You find them in the control panel of your hosting.

= It says that the numbers are too low. What does that mean? =

On a very large site, the server may not be able to count all files in one go. The plugin stops after 15 seconds at the latest and tells you so.

= What happens when I delete the plugin? =

The files in its trash are deleted with it. Restore what you want to keep before that.

== Screenshots ==

1. What takes up the space, and which files are worth a look.
2. The trash. One click puts a file back in its old place.

== Changelog ==

= 1.0.0 =
* First version.
