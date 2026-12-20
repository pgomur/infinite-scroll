export function createHint() {
  const node = document.querySelector(".hint");
  if (!node) return { show() {}, hide() {} };
  let timer = 0;

  function render(items) {
    node.replaceChildren(
      ...items.map((text) => {
        const item = document.createElement("span");
        item.className = "hint__item";
        item.textContent = text;
        return item;
      }),
    );
  }

  function hide() {
    clearTimeout(timer);
    node.classList.remove("hint--visible");
  }

  function show(items, { delay = 0, duration = 0 } = {}) {
    const showing = node.classList.contains("hint--visible");
    hide();
    timer = setTimeout(
      () => {
        render(items);
        node.classList.add("hint--visible");
        if (duration) timer = setTimeout(hide, duration);
      },
      Math.max(delay, showing ? 300 : 0),
    );
  }

  return { show, hide };
}
