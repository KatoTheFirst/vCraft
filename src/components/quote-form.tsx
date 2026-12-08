"use client";
import {
  createContext,
  useContext,
  useId,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
const Errors = createContext<{
  errors: Record<string, string>;
  prefix: string;
}>({ errors: {}, prefix: "" });
export function QuoteFieldError({ name }: { name: string }) {
  const { errors, prefix } = useContext(Errors);
  return errors[name] ? (
    <span
      id={`${prefix}-${name}`}
      role="alert"
      className="mt-1 block text-sm text-red-800"
    >
      {errors[name]}
    </span>
  ) : null;
}
export function QuoteForm({
  children,
  onSubmit,
}: {
  children: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const prefix = useId();
  return (
    <Errors.Provider value={{ errors, prefix }}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const next: Record<string, string> = {};
          let first: HTMLInputElement | HTMLTextAreaElement | undefined;
          for (const field of Array.from(e.currentTarget.elements)) {
            if (!(
              field instanceof HTMLInputElement ||
              field instanceof HTMLTextAreaElement
            ))
              continue;
            const empty = field.required && !field.value.trim();
            const error = empty
              ? "Vui lòng nhập trường này."
              : !field.validity.valid
                ? field.validationMessage
                : "";
            if (error) {
              next[field.name] = error;
              first ??= field;
              field.setAttribute("aria-invalid", "true");
              field.setAttribute("aria-describedby", `${prefix}-${field.name}`);
            } else {
              field.removeAttribute("aria-invalid");
              field.removeAttribute("aria-describedby");
            }
          }
          setErrors(next);
          if (first) {
            first.focus();
            return;
          }
          void onSubmit(e);
        }}
      >
        {children}
      </form>
    </Errors.Provider>
  );
}
