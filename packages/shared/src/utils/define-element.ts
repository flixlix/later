export function defineElement(tag: string, elementClass: CustomElementConstructor): void {
  const defineIfMissing = () => {
    if (!customElements.get(tag)) {
      customElements.define(tag, elementClass);
    }
  };
  defineIfMissing();
  void customElements.whenDefined("home-assistant").then(defineIfMissing);
}
