import type { LekturaProfile } from "../content/schema";
import { MOTIFS, statusLabel } from "../content/labels";
import { renderInline, RichText } from "../ui/RichText";
import { t } from "../i18n/pl";

export function ProfileView({ p, headingLevel = 2 }: { p: LekturaProfile; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <article className="profile">
      <p className="muted">{p.author} · {p.gatunek} · {statusLabel(p.id, p.status)}</p>
      <dl className="facts">
        <div><dt>{t.lektury.genre}</dt><dd>{p.rodzaj}, {p.gatunek}</dd></div>
        <div><dt>{t.lektury.time}</dt><dd>{p.czasAkcji}</dd></div>
        <div><dt>{t.lektury.place}</dt><dd>{p.miejsceAkcji}</dd></div>
      </dl>
      <section><H>{t.lektury.context}</H><RichText text={p.kontekst} /></section>
      <section>
        <H>{t.lektury.heroes}</H>
        <dl className="heroes">{p.bohaterowie.map((b) => <div key={b.name}><dt>{b.name}</dt><dd>{renderInline(b.description)}</dd></div>)}</dl>
      </section>
      <section><H>{t.lektury.plan}</H><ol className="plan-list">{p.planWydarzen.map((x, i) => <li key={i}>{renderInline(x)}</li>)}</ol></section>
      <section><H>{t.lektury.issues}</H><ul>{p.problematyka.map((x, i) => <li key={i}>{renderInline(x)}</li>)}</ul></section>
      <section>
        <H>{t.lektury.motifArgs}</H>
        <ul className="motif-args">
          {p.motifs.map((m, i) => (
            <li key={i}>
              <span className="tag">{MOTIFS[m.motif] ?? m.motif}</span>
              <p><strong>{t.lektury.argument}:</strong> {renderInline(m.argument)}</p>
              <p><strong>{t.lektury.example}:</strong> {renderInline(m.example)}</p>
            </li>
          ))}
        </ul>
      </section>
      {p.cytaty && p.cytaty.length > 0 && (
        <section><H>{t.lektury.quotes}</H><ul className="quotes">{p.cytaty.map((c, i) => <li key={i}><blockquote>{renderInline(c.text)}</blockquote><p className="muted">{renderInline(c.comment)}</p></li>)}</ul></section>
      )}
      <section className="traps"><H>{t.lektury.traps}</H><ul>{p.pulapki.map((x, i) => <li key={i}>{renderInline(x)}</li>)}</ul></section>
    </article>
  );
}
