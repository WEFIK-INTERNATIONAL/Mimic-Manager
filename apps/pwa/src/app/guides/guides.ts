/** Every guide: used by its own page, the guide list, related links and the sitemap. */
export const GUIDES = {
  'wordpress-critical-error': {
    title: 'How to fix “There has been a critical error on this website”',
    description: 'Fix the WordPress critical error or white screen of death step by step: use the recovery email, find the plugin or theme behind it, and undo the change.',
    updated: '2026-12-22'
  },
  'wordpress-upload-limit': {
    title: 'How to increase the WordPress maximum upload file size',
    description: 'Fix “exceeds the upload_max_filesize directive in php.ini” in WordPress. Raise the limit with .user.ini, .htaccess or your host, or upload without raising it.',
    updated: '2026-12-22'
  },
  'wordpress-file-permissions': {
    title: 'WordPress file permissions: what they should be',
    description: 'The right WordPress file permissions are 755 for folders and 644 for files. See what the numbers mean, how to set them, and why 777 is a bad idea.',
    updated: '2026-12-22'
  },
  'wp-content-folder': {
    title: 'The wp-content folder: what is in it and how to open it',
    description: 'What the WordPress wp-content folder holds, four ways to open it, which files you can delete safely, and how to find what fills up your hosting.',
    updated: '2026-12-22'
  },
  'edit-wordpress-files': {
    title: 'How to edit WordPress theme and plugin files safely',
    description: 'Edit WordPress files without taking your site down. Where the Theme File Editor went, when to use a child theme, and how to undo a change that broke it.',
    updated: '2026-12-22'
  }
} as const;

export type GuideSlug = keyof typeof GUIDES;
export const GUIDE_SLUGS = Object.keys(GUIDES) as GuideSlug[];
