/**
 * Paints the part of `source` just above `waterline` upside down, so the
 * waterline is the first row. It skips icons, which the water's blur would hide.
 */
export function paintReflection(
  canvas: HTMLCanvasElement,
  source: HTMLElement,
  waterline: number,
  width: number,
  height: number,
) {
  const scale = 0.5;
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(scale, 0, 0, -scale, 0, waterline * scale);
  context.textBaseline = "middle";

  const isAbove = (rect: DOMRect) =>
    rect.width > 0 && rect.bottom > waterline - height && rect.top < waterline;
  const font = (style: CSSStyleDeclaration) =>
    `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

  const paintBox = (element: Element) => {
    const rect = element.getBoundingClientRect();
    if (!isAbove(rect) || element instanceof SVGElement) return;
    const style = getComputedStyle(element);
    context.beginPath();
    context.roundRect(
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      parseFloat(style.borderRadius) || 0,
    );
    context.fillStyle = style.backgroundColor;
    context.fill();
    if (parseFloat(style.borderTopWidth)) {
      context.strokeStyle = style.borderTopColor;
      context.lineWidth = parseFloat(style.borderTopWidth);
      context.stroke();
    }
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    ) {
      const [line] = (element.value || element.placeholder).split("\n");
      context.fillStyle = style.color;
      context.font = font(style);
      context.fillText(
        line,
        rect.x + parseFloat(style.paddingLeft),
        rect.y + Math.min(rect.height / 2, 20),
        rect.width,
      );
    }
  };

  const paintText = (node: Node) => {
    if (!node.parentElement || !node.nodeValue) return;
    const style = getComputedStyle(node.parentElement);
    context.fillStyle = style.color;
    context.font = font(style);
    const range = document.createRange();
    for (const word of node.nodeValue.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const rect = range.getBoundingClientRect();
      if (isAbove(rect)) {
        context.fillText(word[0], rect.x, rect.y + rect.height / 2);
      }
    }
  };

  const walker = document.createTreeWalker(
    source,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node instanceof Element) paintBox(node);
    else paintText(node);
  }
}
