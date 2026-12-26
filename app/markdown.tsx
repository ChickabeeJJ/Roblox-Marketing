import type { ReactNode } from "react";
/** Small Markdown subset rendered as React nodes, so AI output can never inject HTML. */
function inline(t: string): ReactNode[] {
  return t.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g).map((s, i) => {
    if (s.startsWith("**") && s.endsWith("**") && s.length > 4) return <strong key={i}>{s.slice(2, -2)}</strong>;
    const m = s.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
    return m ? <a key={i} href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a> : s;
  });
}
export default function Markdown({ text }: { text: string }) {
  const out: ReactNode[] = []; let items: { t: string; n: boolean }[] = [];
  const flush = () => {
    if (!items.length) return;
    const L = items[0].n ? "ol" : "ul";
    out.push(<L key={out.length}>{items.map((x, i) => <li key={i}>{inline(x.t)}</li>)}</L>); items = [];
  };
  for (const raw of text.split("\n")) {
    const l = raw.trim(), li = l.match(/^(?:[-*•]|(\d+)[.)])\s+(.*)/);
    if (li) { const n = Boolean(li[1]); if (items.length && items[0].n !== n) flush(); items.push({ t: li[2], n }); continue; }
    flush();
    if (!l || /^-{3,}$/.test(l)) continue;
    const h = l.match(/^#{1,6}\s+(.*)/);
    out.push(h ? <h4 key={out.length}>{inline(h[1])}</h4> : <p key={out.length}>{inline(l.replace(/^>\s?/, ""))}</p>);
  }
  flush();
  return <div className="md">{out}</div>;
}
