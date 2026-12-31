import { Fragment, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { entityPath, parseVndbId } from '../api/ids';
import { parseBBCode, type BbNode } from './parse';
import styles from './BBCode.module.css';

function isSafeHref(href: string): boolean {
  return (href.startsWith('/') && !href.startsWith('//')) || /^https?:\/\//i.test(href);
}

function internalEntityPath(href: string): string | null {
  if (!href.startsWith('/')) return null;
  const rest = href.slice(1).split(/[?#]/)[0];
  const parsed = parseVndbId(rest);
  if (!parsed) return null;
  return entityPath(rest);
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}

function UrlNode({ href, children }: { href: string; children: ReactNode }) {
  if (!isSafeHref(href)) {
    return <>{children}</>;
  }
  if (href.startsWith('/')) {
    const internal = internalEntityPath(href);
    if (internal) {
      return (
        <Link className={styles.link} to={internal}>
          {children}
        </Link>
      );
    }
    return <ExternalLink href={`https://vndb.org${href}`}>{children}</ExternalLink>;
  }
  return (
    <a
      className={styles.link}
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
    >
      {children}
    </a>
  );
}

function IdLink({ id }: { id: string }) {
  const path = entityPath(id);
  if (path) {
    return (
      <Link className={styles.link} to={path}>
        {id}
      </Link>
    );
  }
  return (
    <ExternalLink href={`https://vndb.org/${id}`}>
      <span className={styles.link}>{id}</span>
    </ExternalLink>
  );
}

function Spoiler({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      className={open ? styles.spoilerOpen : styles.spoiler}
      aria-expanded={open}
      onClick={() => setOpen((v) => !v)}
    >
      {open ? children : <span aria-hidden="true">█ █ █</span>}
    </button>
  );
}

function renderNode(node: BbNode, key: number): ReactNode {
  switch (node.type) {
    case 'text':
      return <Fragment key={key}>{node.text}</Fragment>;
    case 'br':
      return <br key={key} />;
    case 'b':
      return <b key={key}>{renderNodes(node.children)}</b>;
    case 'i':
      return <i key={key}>{renderNodes(node.children)}</i>;
    case 'u':
      return <u key={key}>{renderNodes(node.children)}</u>;
    case 's':
      return <s key={key}>{renderNodes(node.children)}</s>;
    case 'quote':
      return <blockquote key={key}>{renderNodes(node.children)}</blockquote>;
    case 'spoiler':
      return <Spoiler key={key}>{renderNodes(node.children)}</Spoiler>;
    case 'url':
      return (
        <UrlNode key={key} href={node.href}>
          {renderNodes(node.children)}
        </UrlNode>
      );
    case 'code':
      return (
        <pre key={key} className={styles.code}>
          <code>{node.text}</code>
        </pre>
      );
    case 'idlink':
      return <IdLink key={key} id={node.id} />;
  }
}

function renderNodes(nodes: BbNode[]): ReactNode[] {
  return nodes.map((n, i) => renderNode(n, i));
}

/** `inline` renders into a span, for one-line text that sits inside a paragraph. */
export function BBCode({
  source,
  inline,
}: {
  source: string | null | undefined;
  inline?: boolean;
}) {
  if (!source) return null;
  const nodes = parseBBCode(source);
  if (inline) return <span>{renderNodes(nodes)}</span>;
  return <div className={styles.root}>{renderNodes(nodes)}</div>;
}
