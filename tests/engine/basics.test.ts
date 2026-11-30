import { describe, it, expect } from "vitest";
import { normalizeAnswer, matchBlank, stripDiacritics } from "../../src/engine/normalize";
import { countWords, countParagraphs, countLines, wordBand, stripInlineMarkup } from "../../src/engine/words";
import { parseGaps, gapIds, parseFindError, errorMarkers, parsePunctuation, commaSlots } from "../../src/engine/tokens";
import { addDays, daysBetween, toISO, fromISO, isValidISO, mondayOf, setClock, today, now, formatDatePL, formatShortPL } from "../../src/engine/dates";

describe("normalize", () => {
  it("follows the schema algorithm", () => {
    expect(normalizeAnswer("  Wróciwszy.  ")).toBe("wróciwszy");
    expect(normalizeAnswer("a   b,")).toBe("a b");
    expect(normalizeAnswer("Scrooge’a")).toBe("scrooge'a");
    expect(normalizeAnswer("ABC", true)).toBe("ABC");
    expect(normalizeAnswer("o..")).toBe("o.");
    expect(normalizeAnswer("ŻÓŁW")).toBe("żółw");
    expect(normalizeAnswer("é")).toBe("é");
  });
  it("matches with diacritics strict and 'almost' verdict", () => {
    expect(matchBlank("wróciwszy", ["Wróciwszy"])).toBe("correct");
    expect(matchBlank("wrociwszy", ["Wróciwszy"])).toBe("almost");
    expect(matchBlank("Wróciwszy", ["wróciwszy"], true)).toBe("wrong");
    expect(matchBlank("czytając", ["czytający", "czytając"])).toBe("correct");
    expect(matchBlank("", ["a"])).toBe("wrong");
    expect(matchBlank("xyz", ["a"])).toBe("wrong");
    expect(stripDiacritics("Zażółć gęślą jaźń ĄĆĘŁŃÓŚŹŻ")).toBe("Zazolc gesla jazn ACELNOSZZ");
  });
});

describe("words (§8.4)", () => {
  it("counts tricky input", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("Ala  ma\n\nkota.")).toBe(3);
    expect(countWords("– Cześć! – powiedział Jan.")).toBe(3);
    expect(countWords("biało-czerwony sztandar")).toBe(2);
    expect(countWords("W 2027 roku , . – … !")).toBe(3);
    expect(countWords("**pogrubione** *kursywa* __pod__")).toBe(3);
    expect(countWords("* * ** __")).toBe(0);
    expect(stripInlineMarkup("**a** *b*")).toBe("a b");
  });
  it("paragraphs, lines and bands", () => {
    expect(countParagraphs("a\n\nb\nc\n \n")).toBe(3);
    expect(countLines("a\nb\n\nc")).toBe(3);
    expect(wordBand(180)).toBe("short");
    expect(wordBand(181)).toBe("almost");
    expect(wordBand(199)).toBe("almost");
    expect(wordBand(200)).toBe("ok");
  });
});

describe("tokens", () => {
  it("parses gaps", () => {
    expect(parseGaps("a {{1}} b {{2}}")).toEqual([
      { kind: "text", text: "a " }, { kind: "gap", id: "1" }, { kind: "text", text: " b " }, { kind: "gap", id: "2" },
    ]);
    expect(parseGaps("g{{1}}ra")).toEqual([{ kind: "text", text: "g" }, { kind: "gap", id: "1" }, { kind: "text", text: "ra" }]);
    expect(gapIds("{{2}} {{1}}")).toEqual(["2", "1"]);
  });
  it("parses find_error tokens; marked span is one token with attached punctuation", () => {
    const t = parseFindError("Bohaterowie „[[Kamieni na Szaniec|Kamieni na szaniec]]” [[napewno|na pewno]] nie\nchcieli.");
    expect(t.map((x) => x.text)).toEqual(["Bohaterowie", "„Kamieni na Szaniec”", "napewno", "nie", "chcieli."]);
    expect(t[1]).toMatchObject({ isError: true, corrected: "„Kamieni na szaniec”" });
    expect(t[3].after).toBe("\n");
    expect(t[0].isError).toBe(false);
    expect(errorMarkers("x [[a|b]] y")).toEqual([{ wrong: "a", right: "b", index: 2 }]);
    expect(parseFindError("  a  b ").map((x) => x.text)).toEqual(["a", "b"]);
  });
  it("parses punctuation slots", () => {
    const t = parsePunctuation("Kupując bilet{,} możesz – jak wiesz, zaoszczędzić czas. Nie");
    expect(t.map((x) => x.text)).toEqual(["Kupując", "bilet", "możesz", "–", "jak", "wiesz,", "zaoszczędzić", "czas.", "Nie"]);
    expect(t.map((x) => x.slot)).toEqual([true, true, false, false, true, false, true, false, false]);
    expect(commaSlots("Wiem{,} że wiesz{,} co")).toEqual([0, 2]);
  });
});

describe("dates", () => {
  it("does local date arithmetic", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29");
    expect(daysBetween("2026-11-29", "2027-05-10")).toBe(162);
    expect(toISO(fromISO("2027-02-28"))).toBe("2027-02-28");
    expect(isValidISO("2027-02-30")).toBe(false);
    expect(isValidISO("x")).toBe(false);
    expect(isValidISO("2027-02-03")).toBe(true);
    expect(mondayOf("2026-11-29")).toBe("2026-11-23");
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(formatDatePL("2027-05-10")).toBe("10 maja 2027");
    expect(formatShortPL("2027-01-03")).toBe("3 stycznia");
  });
  it("has an injectable clock", () => {
    setClock(() => new Date(2027, 0, 5, 10));
    expect(today()).toBe("2027-01-05");
    expect(now().getFullYear()).toBe(2027);
    setClock(() => new Date());
  });
});
