"use client";
// Inline validation for every form: on leaving a field and again on submit.
import {
  createContext,
  useContext,
  useId,
  useState,
  type ComponentProps,
  type FormEvent,
} from "react";
import { nativeError, type FieldErrors } from "@/frontend/lib/form-errors";
const Errors = createContext<{ errors: FieldErrors; prefix: string }>({
  errors: {},
  prefix: "",
});
export const useFieldError = (name: string) => useContext(Errors).errors[name];
export function FieldError({ name }: { name: string }) {
  const { errors, prefix } = useContext(Errors);
  return errors[name] ? (
    <span
      id={`${prefix}-${name}`}
      role="alert"
      className="mt-1 block text-sm font-normal text-red-800"
    >
      {errors[name]}
    </span>
  ) : null;
}
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isField = (el: unknown): el is Field =>
  (el instanceof HTMLInputElement &&
    !["checkbox", "radio", "file", "hidden"].includes(el.type)) ||
  el instanceof HTMLTextAreaElement ||
  el instanceof HTMLSelectElement;
export function ValidForm({
  children,
  check,
  onSubmit,
  onInput,
  ...props
}: Omit<ComponentProps<"form">, "onSubmit" | "noValidate"> & {
  // Rules the input attributes cannot express, usually from a Zod schema.
  check?: (form: HTMLFormElement) => FieldErrors;
  onSubmit: (event: FormEvent<HTMLFormElement>) => unknown;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const prefix = useId();
  function validate(form: HTMLFormElement) {
    const found: FieldErrors = { ...check?.(form) };
    for (const el of Array.from(form.elements)) {
      if (!isField(el) || !el.name) continue;
      const message = nativeError(el);
      if (message) found[el.name] = message;
    }
    return found;
  }
  function mark(form: HTMLFormElement, shown: FieldErrors) {
    for (const el of Array.from(form.elements)) {
      if (!isField(el) || !el.name) continue;
      if (shown[el.name]) {
        el.setAttribute("aria-invalid", "true");
        el.setAttribute("aria-describedby", `${prefix}-${el.name}`);
      } else {
        el.removeAttribute("aria-invalid");
        el.removeAttribute("aria-describedby");
      }
    }
    setErrors(shown);
  }
  function recheck(form: HTMLFormElement, name: string) {
    const shown = { ...errors };
    const found = validate(form);
    // Also the other messages on show: a rule may depend on this field.
    for (const key of new Set([...Object.keys(shown), name]))
      if (found[key]) shown[key] = found[key];
      else delete shown[key];
    mark(form, shown);
  }
  return (
    <Errors.Provider value={{ errors, prefix }}>
      <form
        // Sent before the script is ready, a form without this puts its fields
        // (passwords too) in the address.
        method="post"
        {...props}
        noValidate
        onBlur={(e) => {
          if (isField(e.target) && e.target.name)
            recheck(e.currentTarget, e.target.name);
        }}
        onInput={(e) => {
          onInput?.(e);
          if (
            isField(e.target) &&
            (errors[e.target.name] ||
              (e.target instanceof HTMLSelectElement &&
                Object.keys(errors).length))
          )
            recheck(e.currentTarget, e.target.name);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const found = validate(form);
          mark(form, found);
          const first = Array.from(form.elements).find(
            (el): el is Field => isField(el) && !!found[el.name],
          );
          if (first) first.focus();
          else void onSubmit(e);
        }}
      >
        {children}
      </form>
    </Errors.Provider>
  );
}
