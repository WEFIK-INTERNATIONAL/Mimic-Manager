# ADR-0024: A small storage plugin for WordPress.org

- **Status:** APPROVED (requested by the owner on 2027-01-01)
- **Date:** 2027-01-01
- **Context:** The owner wants to be in the WordPress.org directory. Mimic Manager cannot be there. The upload form names file managers, and plugins that load code from elsewhere, under "Not accepted plugins". Its automatic Plugin Check also refuses 1.3.0 because of our own updates (`plugin_updater_detected`).
- **Decision:**
  1. A plugin of its own, **Wefik Storage Cleaner**, in `connectors/storage-cleaner`. It measures `wp-content`, lists leftovers, and moves the chosen ones to a trash. It has its own names, options and folder, so both plugins can be active on one site.
  2. It cannot create, upload, open, edit or rename files. The server decides by name and place what a leftover is, both on the way into the trash and on the way back. Nothing else can be moved, so this can never become a file manager by accident.
  3. Archives in `uploads` count only if they are called a backup or lie in the folder of a backup plugin. Shops and form plugins keep products and files from visitors there, without an entry in the Media Library.
  4. Notes on what is in the trash are options in the database. On a full disk not even a small file can be written, but moving a file still works. The folder is made on activation for the same reason.
  5. No settings. The days until files are deleted come from WordPress (`EMPTY_TRASH_DAYS`).
  6. The name starts with "Wefik". The form asks for a distinct name, and somebody else already has "Mimic Guard" in the directory.
- **Alternatives considered:**
  - *Mimic Manager without file manager and updates:* hundreds of plugins already do images, speed and SEO (guideline 18), and UI Replicator could count as a scraper.
  - *One code base with a switch:* reviewers read everything that is shipped. About 1200 lines of their own are easier to trust than a build that cuts parts out.
  - *Classes shared by both plugins:* both would load the same class from different versions.
  - *Asking plugins@wordpress.org first:* the form has a field for exactly this explanation.
- **Consequences:**
  - Two plugins to maintain. This one gets its updates from WordPress.org.
  - The rules do not mention this case, so the reviewers can still refuse it.
- **Verification:** `scripts/storage-cleaner.sh test`: PHPUnit, a real browser and Plugin Check on the built ZIP, on WordPress 6.4 to 7.2, PHP 7.4 to 8.5 and a network of sites. The folders of backup, shop and form plugins were looked up in their source code.
