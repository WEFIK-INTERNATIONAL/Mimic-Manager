import { CONTACT, DOWNLOAD, RELEASED, SITE_URL, SUMMARY, VERSION } from '../../site';
import { LIMITS, QUESTIONS, RULES } from '../facts';
import { GROUPS, GUIDES, GUIDE_SLUGS } from '../guides/guides';

export const dynamic = 'force-static';

/** The website in short, in Markdown, for AI tools (llmstxt.org). */
export function GET() {
  const text = [
    '# Mimic Manager',
    `> ${SUMMARY}`,
    [
      'Mimic Manager is a WordPress plugin made by Wefik.',
      '',
      '- Price: free, licensed under the GPL. There is no paid version.',
      `- Version: ${VERSION}, released on ${RELEASED}`,
      '- Needs: WordPress 6.4 and PHP 8.0 or newer. Tested up to WordPress 7.2',
      `- Download: ${SITE_URL}${DOWNLOAD}`,
      `- Live demo in the browser: ${SITE_URL}/#demo`,
      `- Contact, also for security problems: ${CONTACT}`
    ].join('\n'),
    '## What protects a site',
    ['A PHP change that causes a fatal error on the front page or dashboard is undone automatically.', 'The last 20 versions of every overwritten file are kept.', 'Deleted files and folders wait in a trash for 30 days.', ...RULES.map((rule) => `${rule[0]}. ${rule[1]}`)].map((line) => `- ${line}`).join('\n'),
    '## Where it stops',
    LIMITS.map((line) => `- ${line}`).join('\n'),
    '## Questions',
    ...QUESTIONS.map(([question, answer]) => `### ${question}\n\n${answer}`),
    '## Guides',
    'Each problem was caused on a test site with WordPress 7.2 first, so messages and labels are the real ones.',
    ...GROUPS.map((group) => [`### ${group}`, '', ...GUIDE_SLUGS.filter((slug) => GUIDES[slug].group === group).map((slug) => `- [${GUIDES[slug].title}](${SITE_URL}/guides/${slug}): ${GUIDES[slug].description}`)].join('\n'))
  ].join('\n\n');
  return new Response(text + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
