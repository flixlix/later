import { defineRule } from "vite-plus/lint/plugins";

const isCustomElements = (node) =>
  (node.type === "Identifier" && node.name === "customElements") ||
  (node.type === "MemberExpression" && node.property.name === "customElements");

const noDirectElementDefinition = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `defineElement` for custom elements: Home Assistant replaces `window.customElements` while it starts, so an element defined once before that is missing afterwards and its card shows a configuration error.",
    },
    messages: {
      noDirectElementDefinition:
        "Home Assistant replaces `window.customElements` while it starts, which loses elements defined before. Use `defineElement` from `@later/shared/utils/define-element`.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        const { callee } = node;
        if (
          callee.type === "MemberExpression" &&
          callee.property.name === "define" &&
          isCustomElements(callee.object)
        ) {
          context.report({ node, messageId: "noDirectElementDefinition" });
        }
      },
      ImportSpecifier(node) {
        if (
          node.imported.name === "customElement" &&
          node.parent.source.value.startsWith("lit/decorators")
        ) {
          context.report({ node, messageId: "noDirectElementDefinition" });
        }
      },
    };
  },
});

export default noDirectElementDefinition;
