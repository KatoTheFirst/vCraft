import { currentUser } from "@/backend/services/auth";
import { mediaBytes } from "@/backend/services/media";
// A stored image never changes, but it can be withdrawn (workshop suspended,
// product unpublished), so a shared cache may keep it for one hour only.
const PUBLIC = "public, max-age=3600";
const PRIVATE = "private, no-store";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string; variant: string }> },
) {
  const { id, variant } = await params;
  const image = await mediaBytes(id, variant, currentUser);
  if (!image)
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": PRIVATE },
    });
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "content-type": "image/webp",
      "cache-control": image.anyone ? PUBLIC : PRIVATE,
      "x-content-type-options": "nosniff",
    },
  });
}
