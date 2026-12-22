import Image from 'next/image';
import type { ReactNode } from 'react';
import logo from '../images/logo.webp';
import { DOWNLOAD, REPO } from '../site';

/** Header and footer shared by every page. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="brand" href="/">
          <Image src={logo} alt="" width={32} height={32} priority />
          Mimic Manager
        </a>
        <nav aria-label="Main">
          <a href="/#safety">Safety</a>
          <a href="/#demo">Live demo</a>
          <a href="/guides">Guides</a>
          <a href={REPO}>GitHub</a>
        </nav>
        <a className="button is-small" href={DOWNLOAD}>Download</a>
      </header>
      <main id="main">{children}</main>
      <footer className="foot">
        <p>A <a href="https://www.wefik.in">Wefik</a> product.</p>
        <nav aria-label="Project">
          <a href="/guides">Guides</a>
          <a href={`${REPO}/releases`}>Releases</a>
          <a href={`${REPO}/issues`}>Report a problem</a>
          <a href={`${REPO}/security/policy`}>Security</a>
        </nav>
      </footer>
    </>
  );
}

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
