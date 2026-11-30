import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RichText, RichBlock, renderInline, plain, parseBlocks } from "../../src/ui/RichText";

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("RichText renderer", () => {
  it("renders bold, italic, underline, line breaks and paragraphs", () => {
    expect(html(<RichText text={"**nie** *Balladyna* __wyraz__\nwers"} />)).toBe('<p class="rt"><strong>nie</strong> <em>Balladyna</em> <u>wyraz</u><br/>wers</p>');
    expect(html(<RichText text={"a\n\nb"} />)).toBe('<div class="rt"><p>a</p><p>b</p></div>');
  });
  it("keeps unbalanced markers literal and renders gaps through the callback", () => {
    expect(html(<span>{renderInline("2 * 3")}</span>)).toBe("<span>2 * 3</span>");
    expect(html(<RichText text={"*a {{1}} b*"} opts={{ gap: (id) => <input data-id={id} /> }} />)).toBe('<p class="rt"><em>a </em><em><input data-id="1"/></em><em> b</em></p>');
  });
  it("renders block markup: heading, lists, quote, table", () => {
    const out = html(<RichBlock text={"## Tytuł\n\n- a\n- b\n\n1. x\n2. y\n\n> cytat\n> dalej\n\n| A | B |\n|---|---|\n| 1 | **2** |\n\nTekst"} />);
    expect(out).toContain("<h4>Tytuł</h4>");
    expect(out).toContain("<ul><li>a</li><li>b</li></ul>");
    expect(out).toContain("<ol><li>x</li><li>y</li></ol>");
    expect(out).toContain("<blockquote>cytat<br/>dalej</blockquote>");
    expect(out).toContain('<thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead>');
    expect(out).toContain("<td><strong>2</strong></td>");
    expect(out).toContain("<p>Tekst</p>");
    expect(parseBlocks("| a |").length).toBe(1);
  });
  it("plain() strips markup and markers", () => {
    expect(plain("**a** *b* {{1}} [[zle|dobrze]] c{,} d")).toBe("a b … zle c d");
  });
});
