import Image from 'next/image';
import type { ReactNode } from 'react';
import logo from '../images/logo.webp';
import { CONTACT, DOWNLOAD, ORGANIZATION } from '../site';
import { Menu } from './Menu';
import { Wefik } from './wefik';

const LINKS = [['/#demo', 'Live demo'], ['/#protection', 'Protection'], ['/guides', 'Guides'], [CONTACT, 'Contact']] as const;

/** Header and footer shared by every page. */
export function Shell({ children }: { children: ReactNode }) {
  const links = LINKS.map(([href, text]) => <a key={href} href={href}>{text}</a>);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="brand" href="/">
          <Image src={logo} alt="" width={34} height={34} priority />
          <span>Mimic Manager<small>by Wefik</small></span>
        </a>
        <nav aria-label="Main">{links}</nav>
        <button type="button" className="menu-button" popoverTarget="menu">Menu</button>
        <a className="button is-small" href={DOWNLOAD}>Download</a>
      </header>
      <Menu>{links}</Menu>
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="wrap">
          <p><a className="maker" href={ORGANIZATION.url}>Made by <Wefik /></a></p>
          <p>Free, licensed under the GPL. Not affiliated with the WordPress Foundation.</p>
          <nav aria-label="Project">
            <a href="/guides">Guides</a>
            <a href={DOWNLOAD}>Download</a>
            <a href={CONTACT}>Report a problem</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
