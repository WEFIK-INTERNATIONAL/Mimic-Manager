import type { Metadata } from 'next';
import { Shell } from './Shell';

export const metadata: Metadata = { title: 'Page not found | Mimic Manager', description: null, alternates: { canonical: null } };

export default function NotFound() {
  return (
    <Shell>
      <section className="guide">
        <h1>This page does not exist</h1>
        <p className="lead">Go to the <a href="/">home page</a> or look through the <a href="/guides">guides</a>.</p>
      </section>
    </Shell>
  );
}
