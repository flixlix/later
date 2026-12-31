export type YamlToken = {
  kind: "key" | "string" | "literal" | "comment" | "punctuation" | "plain";
  text: string;
};

type PlacedToken = YamlToken & { start: number };

const LINE = /^(\s*(?:- )*)(?:([\w.]+)(:)(?=\s|$))?(\s*)("[^"]*"|[^#]*?)(\s*(?:#.*)?)$/;
const LITERAL = /^(?:true|false|null|-?\d+(?:\.\d+)?|\{\}|\[\])$/;

const kindOf = (value: string): YamlToken["kind"] =>
  value.startsWith('"') ? "string" : LITERAL.test(value) ? "literal" : "plain";

function lineTokens(line: string): YamlToken[] {
  const match = LINE.exec(line);
  if (!match) {
    return [{ kind: "plain", text: line }];
  }
  const [, indent = "", key = "", colon = "", gap = "", value = "", comment = ""] = match;
  const tokens: YamlToken[] = [
    { kind: "punctuation", text: indent },
    { kind: "key", text: key },
    { kind: "punctuation", text: colon + gap },
    { kind: kindOf(value), text: value },
    { kind: "comment", text: comment },
  ];
  return tokens.filter((token) => token.text !== "");
}

/** The YAML the docs show, for colouring, with where each token starts. Not a parser: flat values only. */
export function yamlTokens(code: string): PlacedToken[] {
  const placed: PlacedToken[] = [];
  let start = 0;
  for (const [number, line] of code.split("\n").entries()) {
    const newline: YamlToken[] = number > 0 ? [{ kind: "plain", text: "\n" }] : [];
    for (const { kind, text } of [...newline, ...lineTokens(line)]) {
      placed.push({ kind, text, start });
      start += text.length;
    }
  }
  return placed;
}
