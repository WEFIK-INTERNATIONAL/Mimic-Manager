=== Mimic Manager ===
Contributors: wefik
Tags: file manager, file editor, code editor, disk usage, webp
Requires at least: 6.4
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 1.1.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

File manager with undo: locked editing, trash, backups, disk usage, and PHP edits that reverse themselves if they break your site.

== Description ==

Mimic Manager is a free WordPress file manager and code editor for people who do not want to break their site. Browse, upload, edit and organize the files in `wp-content` without FTP, and take back a wrong click or a bad edit.

= File manager and code editor =

* **Locked until you need it.** You can look around freely. Changing anything asks for your password and stays unlocked for 15 minutes, only for you and only in that browser.
* **Edits that undo themselves.** When you change PHP in an active plugin or theme, Mimic Manager loads your site. If the change causes a fatal error, the old version is put back. PHP with syntax errors is not saved at all.
* **A backup before every overwrite.** Compare any earlier version with the current file and restore it.
* **A real trash.** Deleted files and folders can be restored until they expire.
* **Secrets stay closed.** wp-config files, .htaccess and other dotfiles, database dumps and private keys cannot be opened, copied or downloaded, and are left out of ZIP files.
* **Active code is protected.** Active plugins, the active theme and WordPress's own folders cannot be renamed, moved or trashed.
* **Uploads of any size.** Files are sent in pieces, so your host's upload limit does not get in the way.
* Create, rename, move, copy, duplicate, compress, extract, download, change permissions, preview images, and search by name or by text inside files.
* **See your disk usage.** The Storage view shows your largest folders and files, and points out leftover backups, database copies and log files you may want to remove.
* Browse as a list or as thumbnails, pin the folders you use most, and work with keyboard shortcuts.
* Every change is listed with who made it and when.

Everything stays inside `wp-content`. WordPress core files are out of reach.

= WebP images and alt text =

Makes smaller WebP copies of JPEG and PNG images, thumbnails included, and shows them to visitors. Copies that would not be smaller are not kept. Your originals are never changed. You can also fill in missing alt text from one list.

= Speed =

Switches that remove work browsers do not need: defer scripts, remove jQuery Migrate, the emoji script or the embed script, and show text before Google Fonts load. After each change your home page is loaded and compared with before. If it answers with a server error, the change is undone.

= Search titles and descriptions =

Lists published pages without a search description and lets you write them in one place, with a live preview of the search result. Works with Yoast SEO, Rank Math and SEOPress, saving where they keep their own data. Without an SEO plugin, Mimic Manager adds the title and description itself.

= UI Replicator =

Rebuilds the text, images and structure of a page you own as editable blocks, from its address or from pasted HTML.

= No strings attached =

No account, no paid version, no ads and no tracking. Everything runs on your own server.

= Bundled resources =

Inter and JetBrains Mono are included under the SIL Open Font License 1.1 (see assets/fonts/OFL.txt). Icons are from Lucide, ISC License. Both load from your own site.

== Installation ==

1. In WordPress, go to **Plugins > Add New Plugin** and search for Mimic Manager, or upload the ZIP file.
2. Activate the plugin.
3. Open **Mimic Manager** in the admin menu.

== Frequently Asked Questions ==

= Who can use it? =

Administrators. On a multisite network only network administrators can use the file manager, because all sites share the same files.

= I cannot change any files. Why? =

Your wp-config.php probably contains `DISALLOW_FILE_EDIT` or `DISALLOW_FILE_MODS`. Mimic Manager respects both and stays read-only. If one file cannot be changed, its permissions on the server do not allow it.

= What happens if a PHP edit causes a critical error? =

After you save PHP in an active plugin or theme, Mimic Manager loads your front page and dashboard. If either hits a fatal error, the previous version of the file is restored. Other pages are not checked, but the backup of the old version stays available.

= Do I still need FTP? =

Not for everyday work in `wp-content`. Keep your FTP or hosting access for emergencies: when WordPress itself cannot load, no plugin can help.

= Can I upload files larger than the WordPress upload limit? =

Yes. Files are sent in pieces, so `upload_max_filesize` does not apply. Files uploaded this way do not appear in the Media Library.

= How do I find what is using my disk space? =

Open **Storage**. It lists the largest folders and files in `wp-content` and points out leftover backups, database copies and logs. You can move them to the trash from there.

= Can I edit wp-config.php or .htaccess? =

No. Those files can hold passwords or take the whole site down, so use your host's tools for them.

= What does "Saved, but the server could not load your site to check it" mean? =

Some hosts stop a site from requesting its own pages. Your change is saved and backed up, but could not be tested. Open your site to make sure it works.

= Where are the trash and backups kept? =

In a folder with a random name inside `wp-content/uploads`, with rules that block web access on Apache and IIS. On other servers, such as nginx, the random name keeps it private.

= Are my original images changed? =

No. WebP copies are stored next to them, for example `photo.jpg.webp`. **Remove WebP** deletes a copy, and a setting stops showing them.

= What happens when I delete the plugin? =

Your data stays unless you turn on **Delete all data with the plugin** in Settings.

== External services ==

Mimic Manager does not contact any service on its own. Your server requests another address only in these two cases:

* **Import from URL** in the file manager downloads the file at the address you enter.
* **UI Replicator** downloads the page at the address you enter.

The site you name receives a normal web request from your server, including its IP address and the user agent "MimicManager; WordPress". That site's own terms and privacy policy apply. Pages made with UI Replicator keep loading their images from the original site until you replace them.

== Screenshots ==

1. The file manager, unlocked for 15 minutes.
2. Folders as thumbnails, with pinned folders and actions for the selection.
3. Storage: what takes up space, and what may be left over.
4. The editor, with earlier versions of the file.
5. Comparing the current file with a backup.
6. WebP copies and alt text.
7. Speed switches with a before and after check of your home page.
8. Writing search titles and descriptions with a live preview.

== Changelog ==

= 1.1.4 =
* The plugin page link now opens the Mimic Manager website. Nothing else changed.

= 1.1.3 =
* Clearer plugin description and more answers in the FAQ. Nothing else changed.

= 1.1.2 =
* The plugin author is now Wefik. Nothing else changed.

= 1.1.1 =
* Fixed: changes that break only the dashboard are now undone too. Earlier versions could not check the dashboard and reported saves as unverified.

= 1.1.0 =
* New look: its own colors, icons and fonts, all loaded from your site.
* New Storage view: largest folders and files, and leftover backups, database copies and logs.
* New thumbnail layout, pinned folders, direct actions for selected items, and keyboard shortcuts.
* SEO: live preview of the search result.

= 1.0.0 =
* First stable release.
* File manager: uploads of any size, move, copy, paste, trash, backups with comparison, search, permissions, ZIP support and an activity list.
* File manager: editing is locked by password per user and session, and PHP changes that break the site are undone.
* Images: WebP copies for every thumbnail size, bulk conversion, and an alt text editor.
* Speed, SEO and UI Replicator screens now work.
* Interface rebuilt with WordPress's own components.
* Removed: pairing with an external backend, which had no function.

== Upgrade Notice ==

= 1.1.4 =
New plugin page link. Nothing else changed.

= 1.1.3 =
Clearer description and FAQ. Nothing else changed.

= 1.1.2 =
The plugin author is now Wefik. Nothing else changed.

= 1.1.1 =
Fixes the automatic undo for errors in the dashboard. Update recommended.

= 1.1.0 =
A new interface, a Storage view and thumbnails.

= 1.0.0 =
Fixes serious security problems in 1.0.0-rc.1. Update right away.
