import Image from "next/image";
export const vnDate = (d: Date) =>
  d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
// Logs arrive already ordered by occurredAt; the index is the step number.
export function Timeline({
  logs,
  heading: Heading = "h3",
}: {
  logs: { title: string; occurredAt: Date; images: string[] }[];
  heading?: "h3" | "h4";
}) {
  if (!logs.length) return <p>Lô này chưa có mốc chế tác nào.</p>;
  return (
    <ol className="my-4 list-none p-0 [&>li]:relative [&>li]:grid [&>li]:grid-cols-[2.5rem_minmax(0,1fr)] [&>li]:gap-x-4 [&>li]:pb-7 [&>li:not(:last-child)]:before:absolute [&>li:not(:last-child)]:before:top-10 [&>li:not(:last-child)]:before:bottom-0 [&>li:not(:last-child)]:before:left-[calc(1.25rem-1px)] [&>li:not(:last-child)]:before:w-0.5 [&>li:not(:last-child)]:before:bg-line [&>li:not(:last-child)]:before:content-[''] [&_time]:text-[0.9rem] [&_time]:text-[#6b5d52] [&_h3]:mt-[0.1rem] [&_h3]:mb-[0.6rem] [&_h4]:mt-[0.1rem] [&_h4]:mb-[0.6rem]">
      {logs.map((log, i) => (
        <li key={i}>
          <span
            className="grid size-10 place-items-center rounded-full bg-action font-bold text-white"
            aria-hidden="true"
          >
            {i + 1}
          </span>
          <div>
            <time dateTime={log.occurredAt.toISOString()}>
              {vnDate(log.occurredAt)}
            </time>
            <Heading>
              <span className="sr-only">Bước {i + 1}: </span>
              {log.title}
            </Heading>
            {log.images.length > 0 && (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-[0.6rem] md:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] [&_img]:block [&_img]:w-full [&_img]:h-auto [&_img]:aspect-4/3 [&_img]:object-cover [&_img]:rounded-[0.3rem]">
                {log.images.map((url, j) => (
                  <a key={url} href={url}>
                    <Image
                      unoptimized
                      width={320}
                      height={240}
                      src={url.replace(/\/web$/, "/thumb")}
                      alt={`${log.title} – ảnh minh chứng ${j + 1}`}
                    />
                  </a>
                ))}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
