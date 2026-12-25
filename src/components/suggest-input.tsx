"use client";
// A search box with suggestions (ARIA combobox). The surrounding form still
// submits the typed text; picking a suggestion opens its page without a reload.
import { useRouter } from "next/navigation";
import { announceNavigation } from "./nav-progress";
import { useEffect, useId, useState, type ComponentProps } from "react";
type Item = { href: string; label: string };
export function SuggestInput({
  defaultValue = "",
  ...props
}: Omit<ComponentProps<"input">, "value" | "defaultValue"> & {
  defaultValue?: string;
}) {
  const router = useRouter();
  const list = useId();
  const [value, setValue] = useState(defaultValue);
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const q = value.trim();
  useEffect(() => {
    if (!q || !open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(
          "/api/v1/suggestions?q=" + encodeURIComponent(q),
          {
            signal: controller.signal,
          },
        );
        const result = await r.json();
        if (r.ok && !controller.signal.aborted) setItems(result.data);
      } catch {
        // Suggestions are a convenience: the form still searches without them.
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, open]);
  const shown = open && q ? items : [];
  function go(item: Item) {
    setOpen(false);
    announceNavigation();
    router.push(item.href);
  }
  return (
    <span className="relative flex min-w-0 flex-1">
      <input
        {...props}
        className={"w-full " + (props.className ?? "")}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown.length > 0}
        aria-controls={list}
        aria-activedescendant={active < 0 ? undefined : `${list}-${active}`}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setItems([]);
          setActive(-1);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") return setOpen(false);
          if (!shown.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive((i) =>
              i < 0 && step < 0
                ? shown.length - 1
                : (i + step + shown.length) % shown.length,
            );
          } else if (e.key === "Enter" && shown[active]) {
            e.preventDefault();
            go(shown[active]);
          }
        }}
      />
      <ul
        id={list}
        role="listbox"
        aria-label="Gợi ý tìm kiếm"
        hidden={!shown.length}
        className="absolute inset-x-0 top-full z-50 m-0 mt-2 max-h-80 min-w-56 list-none overflow-y-auto rounded-xl border border-clay bg-white p-1 text-left shadow-lg"
      >
        {shown.map((item, i) => (
          <li
            key={item.href}
            id={`${list}-${i}`}
            role="option"
            aria-selected={i === active}
            className={`cursor-pointer rounded-lg px-3 py-2 text-sm font-normal text-brand hover:bg-peach ${i === active ? "bg-peach" : ""}`}
            // mousedown: runs before the input loses focus and closes the list.
            onMouseDown={(e) => {
              e.preventDefault();
              go(item);
            }}
          >
            {item.label}
          </li>
        ))}
      </ul>
    </span>
  );
}
