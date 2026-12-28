"use client";
// A button whose action needs a second, informed click.
import { useRef, type ReactNode } from "react";
import { PendingLabel, usePending } from "./pending-button";
export function ConfirmButton({
  label,
  title,
  confirm,
  children,
  onConfirm,
  className,
  pendingLabel,
}: {
  label: string;
  title: string;
  confirm: string;
  children: ReactNode;
  onConfirm: () => unknown;
  className?: string;
  pendingLabel?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { pending, press } = usePending();
  return (
    <>
      <button
        type="button"
        className={className}
        aria-busy={pending || undefined}
        onClick={() => dialog.current?.showModal()}
      >
        {pendingLabel ? (
          <PendingLabel pending={pending} label={pendingLabel}>
            {label}
          </PendingLabel>
        ) : (
          label
        )}
      </button>
      <dialog ref={dialog} aria-label={title} className="m-auto p-5">
        <h2 className="text-xl">{title}</h2>
        {children}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              dialog.current?.close();
              press();
              void onConfirm();
            }}
          >
            {confirm}
          </button>
          <button
            type="button"
            className="secondary"
            autoFocus
            onClick={() => dialog.current?.close()}
          >
            Quay lại
          </button>
        </div>
      </dialog>
    </>
  );
}
