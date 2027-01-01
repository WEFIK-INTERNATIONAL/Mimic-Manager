# ADR-0024: A small edition of Mimic Manager for WordPress.org

- **Status:** APPROVED (requested by the owner on 2027-01-01)
- **Date:** 2027-01-01
- **Context:** The owner wants Mimic Manager in the WordPress.org directory. The full edition cannot be there. The upload form names file managers, and plugins that load code from elsewhere, under "Not accepted plugins". Its automatic Plugin Check also refuses 1.3.0 because of our own updates (`plugin_updater_detected`).
- **Decision:**
  1. A second, small edition in `connectors/wordpress-org`. It measures `wp-content`, lists leftovers, and moves the chosen ones to a trash.
  2. It cannot create, upload, open, edit or rename files. The server decides by name and place what a leftover is, both on the way into the trash and on the way back. Nothing else can be moved, so this can never become a file manager by accident.
  3. Archives in `uploads` count only if they are called a backup or lie in the folder of a backup plugin. Shops and form plugins keep products and files from visitors there, without an entry in the Media Library.
  4. Notes on what is in the trash are options in the database. On a full disk not even a small file can be written, but moving a file still works. The folder is made on activation for the same reason. If the disk is full at that moment, the files that protect the folder stay empty. So they are checked with every move and deletion, and written as soon as there is space.
  5. No settings. The days until files are deleted come from WordPress (`EMPTY_TRASH_DAYS`).
  6. **Its name is exactly "Mimic Manager"** (decided by the owner, after the drafts "Wefik Storage Cleaner" and "Mimic Manager Storage"). So both editions have the folder `mimic-manager`, and a site can have only one of them. Installing the other one replaces it. Inside, options, routes and the trash are called `mimic_storage` or `mimic-storage`, so neither edition touches the data of the other by itself.
  7. **Its version stays at 1.0.x.** WordPress.org offers updates to every plugin with the same folder name. Copies of the full edition before 1.3.0 have no `Update URI`, so a higher version in the directory would replace them and take away their file manager. The oldest copy from our website is 1.1.1. (1.0.0 and 1.1.0 were only on GitHub, with five downloads by 2027-01-01.) From 1.3.0 on, `Update URI` protects them. `scripts/wordpress-org.sh verify` enforces the version, and so does the pipeline.
  8. **Test sites do not report to WordPress.org.** Every WordPress sends the names of its plugins there when it asks for updates, and the upload form refuses a name that 100 or more sites already use. So our test sites answer that question themselves.
- **Alternatives considered:**
  - *A name with an addition:* both editions could be active on one site, and the version would be free. The owner wants one name.
  - *The full edition without file manager and updates:* hundreds of plugins already do images, speed and SEO (guideline 18), and UI Replicator could count as a scraper.
  - *One code base with a switch:* reviewers read everything that is shipped. About 1200 lines of their own are easier to trust than a build that cuts parts out.
  - *Asking plugins@wordpress.org first:* the form has a field for exactly this explanation.
- **Consequences:**
  - Two editions to maintain. This one gets its updates from WordPress.org.
  - WordPress does not run the activation hook when one edition replaces the other by upload. So the daily check for old files is also scheduled with every move.
  - The form can refuse the name as "already in use" if it knows 100 or more installs of the full edition, our earlier test sites included. We cannot look this up. WordPress.org's FAQ describes this case and asks for an email. The text for it is in [WORDPRESS_ORG.md](../../operations/WORDPRESS_ORG.md).
  - The rules do not mention two editions with one name, so the reviewers can still refuse it. Guideline 3 says that a plugin may be removed when its code is offered elsewhere and the directory is not kept up to date. The form text says openly that the other edition exists and why.
  - Whoever changes from this edition to the full one finds the files of the old trash in the Storage view of the full edition, as leftovers in `uploads/mimic-storage-…`.
- **Verification:** `scripts/wordpress-org.sh test`: PHPUnit, a real browser and Plugin Check on the built ZIP, on WordPress 6.4 to 7.2, PHP 7.4 to 8.5 and a network of sites. The folders of backup, shop and form plugins were looked up in their source code. Changing from one edition to the other was tested in both directions with "Replace current with uploaded": no errors, and each edition kept its own trash, also when the other one was deleted.
