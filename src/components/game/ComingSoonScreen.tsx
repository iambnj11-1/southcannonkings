import Link from "next/link";
import type { ReactNode } from "react";

/** A finished-layout tab whose gameplay is not built yet. Fits one screen. */
export function ComingSoonScreen({
  title,
  eyebrow,
  headline,
  body,
  children,
  link,
}: {
  title: string;
  eyebrow: string;
  headline: string;
  body: string;
  children?: ReactNode;
  link?: { href: string; label: string };
}) {
  return (
    <div className="screen">
      <div className="screen-title">
        <h1>{title}</h1>
        <p className="eyebrow">{eyebrow}</p>
      </div>
      {children}
      <section className="card accent">
        <p className="eyebrow">Coming next</p>
        <h2>{headline}</h2>
        <p>{body}</p>
        {link && <Link className="btn-link" href={link.href}>{link.label}</Link>}
      </section>
    </div>
  );
}
