// Which picture belongs to which row of the "bt-*" sample data. Both sample sets
// (supabase/vcraft-full.sql and supabase/02-bat-trang-data.sql) repeat this
// mapping in SQL; tests/edge/sample.test.ts fails when they differ.
export const productTypes: Record<string, string> = {
  "Ấm trà quai mây": "am-tra-quai-may",
  "Bát cơm chân cao": "bat-com-chan-cao",
  "Bình hoa dáng tỏi": "binh-hoa-dang-toi",
  "Cốc cà phê quai vuông": "coc-ca-phe-quai-vuong",
  "Đĩa bầu dục": "dia-bau-duc",
  "Chén tống": "chen-tong",
  "Lọ cắm một cành": "lo-cam-mot-canh",
  "Tô phở miệng loe": "to-pho-mieng-loe",
  "Chậu bonsai chữ nhật": "chau-bonsai-chu-nhat",
  "Tách espresso kèm đĩa": "tach-espresso-kem-dia",
  "Hũ đựng trà": "hu-dung-tra",
  "Bình vai ngang": "binh-vai-ngang",
};
export const glazes: Record<string, "xanh" | "trang" | "nau"> = {
  "men lam": "xanh",
  "men ngọc": "xanh",
  "men trắng ngà": "trang",
  "men rạn": "trang",
  "men nâu": "nau",
  "men tro": "nau",
};
export const productImage = (type: string, glaze: string): string =>
  `/images/san-pham/${productTypes[type]}-${glazes[glaze]}.jpg`;
export const stepImages: Record<string, string> = {
  "Lọc và luyện đất": "/images/cong-doan/luyen-dat.jpg",
  "Tạo hình và sửa chân": "/images/cong-doan/tao-hinh.jpg",
  "Phơi khô và kiểm tra phôi": "/images/cong-doan/phoi-kho.jpg",
  "Trang trí và phủ men": "/images/cong-doan/trang-tri.jpg",
  "Xếp lò và nung": "/images/cong-doan/xep-lo.jpg",
  "Ra lò, phân loại thành phẩm": "/images/cong-doan/ra-lo.jpg",
};
// Drawn placeholders, each marked "Minh họa" in the picture itself.
export const certificateImage = (workshop: string): string =>
  `/images/chung-nhan/${workshop}.jpg`;
export const SAMPLE_CERTIFICATE = certificateImage("mau");
