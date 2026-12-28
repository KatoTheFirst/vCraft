import { db } from "@/backend/lib/db";
import { statusLabel } from "@/shared/lib/review-format";
import type { Approval } from "@prisma/client";

const meaning: Partial<Record<Approval, string>> = {
  RESTRICTED:
    "Xưởng không nhận đơn mới, không chào giá và không đăng sản phẩm mới. Đơn đang làm vẫn tiếp tục.",
  SUSPENDED: "Xưởng đang bị tạm khóa để điều tra, các đơn đứng yên.",
  BANNED: "Xưởng đã bị cấm hoạt động.",
};
// Only the workshop itself and the admin ever see the reason.
export async function ModerationNotice({ id }: { id: string }) {
  const profile = await db.artisanProfile.findUniqueOrThrow({
    where: { id },
    select: { approval: true, reviewNote: true },
  });
  if (!meaning[profile.approval]) return null;
  return (
    <div className="warning" role="alert">
      <p className="m-0">
        <strong>{statusLabel[profile.approval]}.</strong>{" "}
        {meaning[profile.approval]}
      </p>
      {profile.reviewNote && <p className="m-0">Lý do: {profile.reviewNote}</p>}
    </div>
  );
}
