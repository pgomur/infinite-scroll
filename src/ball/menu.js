export function createMenu({ settings, palettes, shuffle, onChange, onGround }) {
  const form = document.querySelector(".settings");
  const trigger = document.querySelector(".settings-trigger");
  if (!form) return { reveal() {} };
  const { elements } = form;
  let current = settings;

  elements.custom.value = current.custom;
  elements.color.value = current.color;
  form.style.setProperty("--settings-custom", current.custom);
  for (const kind of palettes) form.style.setProperty(`--settings-${kind}`, shuffle(kind));

  form.addEventListener("click", (event) => {
    const kind = event.target.value;
    if (!palettes.includes(kind)) return;
    form.style.setProperty(`--settings-${kind}`, shuffle(kind));
    if (current.color === kind) onChange(current);
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", (event) => {
    if (event.target.name === "ground") {
      onGround(event.target.value);
      return;
    }
    if (event.target === elements.custom) elements.color.value = "custom";
    current = {
      color: elements.color.value,
      custom: elements.custom.value,
    };
    form.style.setProperty("--settings-custom", current.custom);
    onChange(current);
  });

  const rows = [...form.querySelectorAll(":scope > .settings__row")];
  rows.forEach((row, i) => row.style.setProperty("--rank", i));
  form.hidden = false;

  if (!trigger) return { reveal() {} };
  trigger.hidden = false;
  const expand = (open) => {
    form.classList.toggle("settings--open", open);
    trigger.setAttribute("aria-expanded", open);
  };
  const open = () => form.classList.contains("settings--open");
  trigger.addEventListener("click", () => expand(!open()));
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!open() || form.contains(event.target) || trigger.contains(event.target)) return;
      expand(false);
      event.stopPropagation();
    },
    true,
  );
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open()) {
      expand(false);
      trigger.focus();
    }
  });

  return {
    reveal(visible) {
      if (visible === trigger.classList.contains("settings-trigger--visible")) return;
      trigger.classList.toggle("settings-trigger--visible", visible);
      if (!visible) expand(false);
    },
  };
}
