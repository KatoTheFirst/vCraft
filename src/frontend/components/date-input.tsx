import type { ComponentProps } from "react";
// An empty date field is a blank box on iPhone, so a line below it says what to do.
export function DateInput(
  props: ComponentProps<"input"> & {
    type: "date" | "datetime-local";
    value: string;
  },
) {
  return (
    <>
      <input lang="vi" {...props} />
      {!props.value && <span className="block text-sm">Bấm để chọn ngày</span>}
    </>
  );
}
