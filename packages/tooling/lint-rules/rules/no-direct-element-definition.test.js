import { RuleTester } from "vite-plus/lint/plugins-dev";
import { describe, it } from "vite-plus/test";
import rule from "./no-direct-element-definition.js";

RuleTester.describe = describe;
RuleTester.it = it;

new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } }).run(
  "no-direct-element-definition",
  rule,
  {
    valid: [
      'defineElement("later-card", LaterCard);',
      'customElements.get("later-card");',
      'import { property, state } from "lit/decorators.js";',
    ],
    invalid: [
      { code: 'customElements.define("later-card", LaterCard);', errors: 1 },
      { code: 'window.customElements.define("later-card", LaterCard);', errors: 1 },
      { code: 'import { customElement, state } from "lit/decorators.js";', errors: 1 },
      {
        code: 'import { customElement } from "lit/decorators/custom-element.js";',
        errors: 1,
      },
    ],
  }
);
