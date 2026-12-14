import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

// The top of every page, in the client data room's title-block pattern: a mono breadcrumb with
// at most two actions on its line, the page title (the nav label) with a mono tag, one plain lead
// sentence saying what the page holds, a short description, the page's key numbers in one
// bordered strip, and, on long pages, the sections it holds.

export type Stat = { value: ReactNode; label: string; note?: ReactNode };
export type Action = { href: string; label: string; primary?: boolean };
export type Jump = { href: string; label: string };

type Props = {
  title: string;
  tag?: string;
  lead: ReactNode;
  children?: ReactNode;
  actions?: Action[];
  stats?: Stat[];
  sections?: Jump[];
};

function ActionLink({ href, label, primary }: Action) {
  const className = primary ? 'btn btn-primary' : 'btn';
  return href.startsWith('#') ? (
    <a href={href} className={className}>
      {label}
    </a>
  ) : (
    <Link href={href} className={className}>
      {label}
    </Link>
  );
}

export function KeyNumbers({ stats }: { stats: Stat[] }) {
  return (
    <div className="tiles">
      <dl style={{ '--across': stats.length } as CSSProperties}>
        {stats.map((stat) => (
          <div key={stat.label}>
            <dd>{stat.value}</dd>
            <dt>
              {stat.label}
              {stat.note && <span className="tile-note">{stat.note}</span>}
            </dt>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function PageHeader({ title, tag, lead, children, actions = [], stats, sections }: Props) {
  return (
    <header className="title-block">
      <div className="title-row">
        <p className="crumbs">
          <Link href="/">Coordination RLE</Link>
          <span aria-hidden>/</span>
          <strong>{title}</strong>
        </p>
        {actions.length > 0 && (
          <div className="title-actions">
            {actions.slice(0, 2).map((action) => (
              <ActionLink key={action.href} {...action} />
            ))}
          </div>
        )}
        <div className="title-text">
          <div className="title-head">
            <h1>{title}</h1>
            {tag && <span className="title-tag">{tag}</span>}
          </div>
          <p className="title-lead">{lead}</p>
          {children && <p className="title-description">{children}</p>}
        </div>
      </div>
      {stats && stats.length > 0 && <KeyNumbers stats={stats} />}
      {sections && sections.length > 0 && (
        <nav className="on-page" aria-label="On this page">
          <span>On this page</span>
          {sections.map((jump) => (
            <a key={jump.href} href={jump.href}>
              {jump.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}

// A section as a room box: a grey strip with the title and mono metadata over a white body.
export function Box({
  id,
  title,
  meta,
  children,
  flush = false,
}: {
  id?: string;
  title: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  flush?: boolean;
}) {
  return (
    <section id={id} className={flush ? 'box box-flush' : 'box'}>
      <div className="box-head">
        <h2>{title}</h2>
        {meta && <span className="box-meta">{meta}</span>}
      </div>
      <div className="box-body">{children}</div>
    </section>
  );
}
