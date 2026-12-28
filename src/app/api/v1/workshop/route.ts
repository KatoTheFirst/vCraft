import { endpoint, input } from "@/backend/lib/endpoint";
import { json } from "@/backend/lib/http";
import { publicChanged } from "@/backend/lib/public-cache";
import {
  workshopId,
  ownProfile,
  saveProfile,
} from "@/backend/services/workshop";
export function GET(req: Request) {
  return endpoint(req, async () =>
    json(200, "Thành công", await ownProfile(await workshopId())),
  );
}
export function PUT(req: Request) {
  return endpoint(req, async () => {
    const saved = await saveProfile(await workshopId(), await input(req));
    publicChanged();
    return json(200, "Đã lưu hồ sơ.", saved);
  });
}
