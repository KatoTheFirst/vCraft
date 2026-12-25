"use client";
// A button whose action needs a second, informed click.
import { useRef, type ReactNode } from "react";
export function ConfirmButton({
  label,
  title,
  confirm,
  children,
  onConfirm,
  className,
}: {
  label: string;
  title: string;
  confirm: string;
  children: ReactNode;
  onConfirm: () => unknown;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => dialog.current?.showModal()}
      >
        {label}
      </button>
      <dialog ref={dialog} aria-label={title} className="m-auto p-5">
        <h2 className="text-xl">{title}</h2>
        {children}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              dialog.current?.close();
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
