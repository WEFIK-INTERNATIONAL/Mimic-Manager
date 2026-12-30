/** What we say about the plugin on the home page and in llms.txt. */
export const RULES = [
  ['Administrators only', 'On a network of sites, only network administrators can open the file manager.'],
  ['Your password before a file changes', 'The server checks it. Five wrong tries lock it for 15 minutes.'],
  ['Nothing outside wp-content', 'WordPress itself is out of reach, and so is the rest of your server.'],
  ['No account, no tracking', 'The plugin only asks this website for new versions. It says nothing about your site, and you can switch it off. Other addresses are opened when you enter them.'],
  ['Signed updates', 'A new version is installed only with our signature. Even somebody who takes over this website cannot send you a file.']
] as const;

export const LIMITS = [
  'It checks your front page and dashboard after a change, not every page.',
  'It needs a server that can load its own pages. If yours cannot, you are told that your change was not checked. The backup is there either way.',
  'When WordPress cannot start at all, no plugin can help. Keep your hosting login.'
];

export const QUESTIONS = [
  ['Is it really free?', 'Yes. There is no paid version, no account, no ads and no tracking. It is licensed under the GPL.'],
  ['How is it different from other file managers?', 'It loads your site after a PHP change and takes the change back if it broke something. It keeps a copy of every file it overwrites, puts deleted files in a trash, and asks for your password before it changes any of them.'],
  ['Do I still need FTP or my host’s file manager?', 'Not for everyday work in wp-content. FTP does not check your site after a change and keeps no earlier version. But it still works when WordPress does not, and it reaches the files outside wp-content. So keep your hosting login.'],
  ['Does it slow my site down?', 'No. Visitors load no extra scripts or styles. On our test site, a page needed two more database queries and took the same time with and without the plugin.'],
  ['How large can a file be?', 'As large as your free disk space. Files travel in pieces, so your host’s upload limit does not apply. Files uploaded this way do not appear in the Media Library.'],
  ['Why is it not in the WordPress plugin directory?', 'The directory does not accept new file managers and code editors, because they can change the code of a site. So you download Mimic Manager here, and updates come from here too. This power is also the reason for the password, the backups and the automatic undo.'],
  ['How do I update it?', 'Like any other plugin. WordPress shows a new version on the Plugins screen, and you can enable automatic updates there. Do you have version 1.2.0 or older? Then upload the new ZIP once and choose “Replace current with uploaded”.'],
  ['Can it edit WordPress core or wp-config.php?', 'No. It works inside wp-content only. A mistake in those files can take a whole site down, so they are out of reach on purpose.'],
  ['Will the automatic undo work on my host?', 'It needs a server that can request its own pages, which most can. If yours cannot, your change is still saved and backed up, and you are told that it was not checked.'],
  ['What happens if I remove it?', 'Your files stay as they are. Trash, backups and settings stay too, unless you choose to delete them with the plugin.']
] as const;
