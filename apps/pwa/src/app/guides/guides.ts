/** Every guide: used by its own page, the guide list, related links and the sitemap. */
export const GUIDES = {
  'wordpress-critical-error': {
    group: 'The site is down',
    title: 'How to fix “There has been a critical error on this website”',
    description: 'Fix the WordPress critical error or white screen of death step by step: use the recovery email, find the plugin or theme behind it, and undo the change.',
    published: '2026-12-22',
    updated: '2026-12-28'
  },
  'wordpress-maintenance-mode': {
    group: 'The site is down',
    title: 'WordPress stuck in maintenance mode: how to get out',
    description: '“Briefly unavailable for scheduled maintenance” will not go away? Delete the .maintenance file, or find out why the message stays when the file is long gone.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'wordpress-error-log': {
    group: 'The site is down',
    title: 'WordPress error log: turn it on, find it and read it',
    description: 'Switch on the WordPress error log with three lines in wp-config.php, find debug.log in wp-content, read what it says, and keep it out of public view.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'wordpress-upload-limit': {
    group: 'An upload fails',
    title: 'How to increase the WordPress maximum upload file size',
    description: 'Fix “exceeds the upload_max_filesize directive in php.ini” in WordPress. Raise the limit with .user.ini, .htaccess or your host, or upload without raising it.',
    published: '2026-12-22',
    updated: '2026-12-28'
  },
  'link-you-followed-has-expired': {
    group: 'An upload fails',
    title: '“The link you followed has expired” in WordPress: the fix',
    description: 'WordPress says “The link you followed has expired” after you upload a plugin or theme? The file is too large for one request. Three ways around it, tested.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'failed-to-write-file-to-disk': {
    group: 'An upload fails',
    title: '“Failed to write file to disk” in WordPress: the real cause',
    description: 'The WordPress error “Failed to write file to disk” means that PHP has no room for the upload, not that uploads has wrong permissions. How to find and fix it.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'file-type-not-permitted': {
    group: 'An upload fails',
    title: '“File type is not permitted for security reasons”: the fix',
    description: 'WordPress refuses your SVG, JSON or font file for security reasons? See which file types it accepts, how to allow one more safely, and when you do not need to.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'undo-changes-in-wordpress': {
    group: 'Changing files',
    title: 'How to undo changes in WordPress and restore old versions',
    description: 'Undo a change in WordPress: restore an earlier version of a page, reset a template, bring back what you deleted, and roll back a plugin, theme or code file.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'restore-deleted-wordpress-files': {
    group: 'Changing files',
    title: 'How to restore deleted WordPress files and folders',
    description: 'Deleted a plugin, a theme, .htaccess or wp-config.php by mistake? See what happens to your site and how to bring each one back, tested on WordPress 7.2.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'edit-wordpress-files': {
    group: 'Changing files',
    title: 'How to edit WordPress theme and plugin files safely',
    description: 'Edit WordPress files without taking your site down. Where the Theme File Editor went, when to use a child theme, and how to undo a change that broke it.',
    published: '2026-12-22',
    updated: '2026-12-28'
  },
  'wordpress-child-theme': {
    group: 'Changing files',
    title: 'How to create a WordPress child theme, step by step',
    description: 'Make a WordPress child theme with one folder and one file. When you need one, how to load its CSS in new and old themes, and how to change a template.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'wp-content-folder': {
    group: 'Files and folders',
    title: 'The wp-content folder: what is in it and how to open it',
    description: 'What the WordPress wp-content folder holds, four ways to open it, which files you can delete safely, and how to find what fills up your hosting.',
    published: '2026-12-22',
    updated: '2026-12-28'
  },
  'wordpress-disk-space-full': {
    group: 'Files and folders',
    title: 'WordPress disk space full? Find what fills up your hosting',
    description: 'Hosting full? See how large your WordPress site is, find the old backups, logs and database copies that fill it up, and learn what you can safely delete.',
    published: '2026-12-28',
    updated: '2026-12-28'
  },
  'wordpress-file-permissions': {
    group: 'Files and folders',
    title: 'WordPress file permissions: what they should be',
    description: 'The right WordPress file permissions are 755 for folders and 644 for files. See what the numbers mean, how to set them, and why 777 is a bad idea.',
    published: '2026-12-22',
    updated: '2026-12-22'
  }
} as const;

export type GuideSlug = keyof typeof GUIDES;
export const GUIDE_SLUGS = Object.keys(GUIDES) as GuideSlug[];
export const GROUPS = [...new Set(GUIDE_SLUGS.map((slug) => GUIDES[slug].group))];
