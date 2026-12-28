"use client";
// The button that was just pressed says its action is running; the others are
// only disabled. Nothing is shown as done before the server answers.
import {
  createContext,
  useContext,
  useId,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";

const Pending = createContext({
  busy: false,
  pressed: "",
  press: (() => {}) as (id: string) => void,
});

export function PendingProvider({
  busy,
  children,
}: {
  busy: boolean;
  children: ReactNode;
}) {
  const [pressed, press] = useState("");
  return (
    <Pending.Provider value={{ busy, pressed, press }}>
      {children}
    </Pending.Provider>
  );
}

export function usePending() {
  const id = useId();
  const { busy, pressed, press } = useContext(Pending);
  return { pending: busy && pressed === id, press: () => press(id) };
}

// Both labels share one grid cell, so the button keeps its width.
export function PendingLabel({
  pending,
  label,
  children,
}: {
  pending: boolean;
  label: string;
  children: ReactNode;
}) {
  return (
    <span className="inline-grid justify-items-center">
      <span
        className={"col-start-1 row-start-1" + (pending ? " invisible" : "")}
      >
        {children}
      </span>
      <span
        className={"col-start-1 row-start-1" + (pending ? "" : " invisible")}
      >
        {label}
      </span>
    </span>
  );
}

export function PendingButton({
  pendingLabel,
  children,
  onClick,
  ...props
}: ComponentProps<"button"> & { pendingLabel: string }) {
  const { pending, press } = usePending();
  return (
    <button
      {...props}
      aria-busy={pending || undefined}
      onClick={(e) => {
        press();
        onClick?.(e);
      }}
    >
      <PendingLabel pending={pending} label={pendingLabel}>
        {children}
      </PendingLabel>
    </button>
  );
}
