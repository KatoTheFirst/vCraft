// What the demo seed writes: workshops, products, production steps, news.
// scripts/deploy/sample.ts brings rows of an older seed up to these texts.
import type { Approval } from "@prisma/client";
// Coordinates are real OpenStreetMap points on roads and areas of Bát Tràng
// (Đường Chợ Gốm, Đường Giang Cao, cổng làng Kim Lan, cụm công nghiệp làng
// nghề), nudged by a few metres. They are NOT addresses of real businesses.
export const workshops: {
  key: string;
  email: string;
  owner: string;
  name: string;
  approval: Approval;
  isOpen: boolean;
  lat: number;
  lng: number;
  story: string;
  familyHistory: string;
  images: string[];
  cert?: boolean;
  note?: string;
}[] = [
  {
    key: "lam-giang",
    email: "quy.lamgiang.demo@example.test",
    owner: "Trần Văn Quý",
    name: "Xưởng gốm Lam Giang",
    approval: "APPROVED",
    isOpen: true,
    lat: 20.97392,
    lng: 105.91298,
    story:
      "Xưởng nhỏ làm ấm chén và bình hoa men lam vẽ tay. Mỗi lô đều ghi lại từng công đoạn để khách xem.",
    familyHistory:
      "Ông cố của anh Quý làm thuê cho một lò gốm cuối làng, tối về mới có bàn xoay để tập vuốt chén cho riêng mình. Đến đời ông nội, nhà dành dụm mua lại nửa gian lò hỏng, chữa hai mùa mưa mới đốt được mẻ đầu tiên. Bố anh Quý là người mê nét bút: cả buổi chiều chỉ ngồi vẽ hoa dây lên một chiếc ấm, sai một nét thì lau đi vẽ lại. Anh Quý học vẽ từ năm mười hai tuổi, bỏ nghề một thời gian đi làm kế toán rồi quay về khi bố yếu tay. Tên Lam Giang ghép từ màu men của nhà và dòng sông chảy sau làng. Hiện hai vợ chồng vẽ chính, cô con gái lớn chụp ảnh từng công đoạn để đưa lên nhật ký lô.",
    images: ["21", "11"],
    cert: true,
  },
  {
    key: "men-ngoc-song-hong",
    email: "thu.mengoc.demo@example.test",
    owner: "Lê Thị Thu",
    name: "Xưởng men ngọc Sông Hồng",
    approval: "APPROVED",
    isOpen: true,
    lat: 20.97952,
    lng: 105.91597,
    story:
      "Chuyên đồ dùng men ngọc cho bàn ăn và chậu cây. Nhận đơn sỉ cho nhà hàng, quán trà.",
    familyHistory:
      "Chị Thu không sinh ra trong gia đình làm gốm. Chị về làm dâu Bát Tràng năm hai mươi ba tuổi, những ngày đầu chỉ dám rửa phôi và xếp hàng ra sân phơi. Mẹ chồng chị giữ một cuốn sổ ghi công thức men tro trấu, chữ đã mờ, trang nào cũng có vết nước. Hai mẹ con mất gần ba năm thử lại từng dòng trong cuốn sổ ấy, vỡ bỏ không biết bao nhiêu mẻ, mới ra được màu xanh nhạt như nước sông mùa cạn. Khi bà mất, chị Thu đóng khung trang cuối cùng của cuốn sổ và treo ngay cửa lò. Xưởng bây giờ có bốn người, đều là phụ nữ trong họ, chuyên làm bát đĩa và chậu cây men ngọc cho quán ăn.",
    images: ["17", "02"],
    cert: true,
  },
  {
    key: "cuc-vang",
    email: "duc.cucvang.demo@example.test",
    owner: "Phạm Văn Đức",
    name: "Xưởng gốm Cúc Vàng",
    approval: "APPROVED",
    isOpen: false,
    lat: 20.97168,
    lng: 105.91304,
    story:
      "Làm gốm đất nung men vàng nâu. Hiện xưởng đang nghỉ nhận khách tham quan trực tiếp.",
    familyHistory:
      "Nhà anh Đức bao đời làm gạch và ngói, đến đời bố anh mới chuyển sang đồ gốm vì lò gạch không còn được đốt trong làng. Đất vẫn là thứ đất cũ, nhưng thay vì đóng khuôn viên gạch, ông tập vuốt lọ và bình trà. Những chiếc đầu tiên dày và nặng, hàng xóm đùa là bình trà xây được nhà. Màu men vàng nâu ra đời từ một lần đốt quá lửa: cả mẻ sẫm lại như cánh hoa cúc cuối mùa, ông tiếc không nỡ đập nên giữ dùng trong nhà, rồi khách tới chơi lại hỏi mua đúng màu đó. Từ đấy xưởng lấy tên Cúc Vàng. Anh Đức nối nghề bố được mười lăm năm, vẫn giữ một viên gạch của ông nội đặt bên cửa lò lấy may.",
    images: ["22", "23"],
    cert: true,
  },
  {
    key: "dong-xanh",
    email: "mai.dongxanh.demo@example.test",
    owner: "Đỗ Thị Mai",
    name: "Xưởng gốm Đồng Xanh",
    approval: "PENDING",
    isOpen: true,
    lat: 20.97671,
    lng: 105.92252,
    story: "Xưởng mới đăng ký, đang chờ Ban quản lý xem chứng nhận.",
    familyHistory:
      "Xưởng của chị Mai là xưởng trẻ nhất trong khu, mới nổi lửa được bốn năm. Bố mẹ chị làm ruộng bên kia đê, không ai biết nghề gốm; chị học vẽ ở trường mỹ thuật rồi xin vào làm thợ phụ cho một lò trong làng để học cách đất nứt, cách men chảy. Tiền mở xưởng là tiền bán lứa rau cuối cùng của cả nhà, vì thế chị đặt tên Đồng Xanh. Chị em chị chia nhau: chị vuốt và vẽ, em trai lo lò, mẹ dán nhãn và gói hàng. Xưởng nhận những mẫu nhỏ mà các lò lớn ngại làm, mỗi mẫu ghi lại đầy đủ từ lúc nhào đất. Gia đình đang hoàn thiện hồ sơ để Ban quản lý làng nghề xét duyệt.",
    images: ["12"],
    cert: true,
  },
  {
    key: "nha-tre",
    email: "long.nhatre.demo@example.test",
    owner: "Vũ Văn Long",
    name: "Xưởng gốm Nhà Tre",
    approval: "SUSPENDED",
    isOpen: false,
    lat: 20.97884,
    lng: 105.91469,
    story: "Hồ sơ đang bị tạm khóa để kiểm tra lại thông tin.",
    familyHistory:
      "Cụ thân sinh ra ông Long làm nghề đan lát, nhà lúc nào cũng đầy nan tre. Khi ông Long theo bạn học vuốt gốm, cụ vẫn ngồi bên đan quai, đan vỏ cho những chiếc bình con trai làm ra, thành ra món nào của xưởng cũng có một phần tre. Có năm lũ lên, nước ngập nửa gian nhà, hai bố con chuyển được cuộn nan lên gác nhưng đành bỏ lại cả mẻ phôi chưa nung. Mất mẻ ấy, ông Long làm lại từ đầu với những chiếc bình nước nhỏ bán ở chợ. Đến nay ông vẫn giữ thói quen vuốt bình vừa đúng cỡ bàn tay người đan, dù cụ đã nghỉ tay từ lâu và phần tre do hai người cháu đảm nhận.",
    images: ["13"],
    note: "Thông tin chứng nhận chưa khớp với hồ sơ, đề nghị bổ sung (dữ liệu demo).",
  },
  {
    key: "gio-nom",
    email: "nam.gionom.demo@example.test",
    owner: "Ngô Văn Nam",
    name: "Xưởng gốm Gió Nồm",
    approval: "RESTRICTED",
    isOpen: true,
    lat: 20.97306,
    lng: 105.91521,
    story: "Xưởng làm chum vại và chậu men nâu, đang hoàn tất các đơn đã nhận.",
    familyHistory:
      "Gia đình ông Nam làm chum vại từ thời cả làng còn chuyển hàng bằng thuyền. Ông nội có một chiếc thuyền gỗ, mỗi chuyến chở vài chục chum xuôi sông, bán hết mới quay về. Nghề chum vại phụ thuộc trời: những ngày gió nồm, đất không chịu khô, cả nhà phải thức trở phôi suốt đêm. Tên xưởng nhắc lại những đêm như thế. Khi nhà nào cũng có tủ lạnh và bể nước, chum vại ế dần, ông Nam chuyển sang làm chậu men nâu cho sân vườn, vẫn dùng đúng cách be chạch và loại đất pha cát của ông nội. Hai con trai ông giờ đảm nhiệm phần nung, còn ông ngồi be những chiếc chậu lớn mà máy ép không làm được.",
    images: ["23"],
    cert: true,
    note: "Đang xác minh phản ánh giao hàng chậm (dữ liệu demo).",
  },
];

type Step = [title: string, photos: string[]];
const steps: Step[] = [
  ["Nhào và luyện đất", ["17"]],
  ["Vuốt tạo hình trên bàn xoay", ["01", "18"]],
  ["Phơi mộc và sửa hoàn thiện", ["02"]],
  ["Vẽ men", ["05", "08"]],
  ["Xếp sản phẩm vào lò nung", ["12", "23"]],
  ["Thành phẩm sau nung", []],
];
export const stepSets: Step[][] = [
  steps,
  [steps[0], steps[2], steps[3], steps[4], steps[5]],
  [steps[1], steps[2], steps[3], steps[4]],
  [steps[0], steps[1], steps[3], steps[4], steps[5]],
];

export const products: {
  key: string;
  shop: string;
  name: string;
  category: string;
  extra?: string[];
  price: number;
  published: boolean;
  story: string;
  // A file of public/images, or the number of a photo in prisma/demo-assets.
  photos: string[];
}[] = [
  {
    key: "am-men-lam",
    shop: "lam-giang",
    name: "Ấm trà men lam vẽ tay",
    category: "Trà cụ",
    price: 520000,
    published: true,
    story:
      "Chiếc ấm bắt đầu từ một khối đất được ủ đủ lâu để không còn bọt khí. Thân ấm vuốt trên bàn xoay, vòi và quai nặn riêng rồi gắn khi đất còn ẩm, nên đường nối gần như không thấy. Hoa dây được vẽ thẳng bằng bút lông lên phôi mộc, không dùng khuôn in, vì thế không có hai chiếc giống hệt nhau. Nắp ấm mài khớp với đúng thân của nó; khi rót nghiêng tay, nắp vẫn nằm yên.\n\nẤm hợp với trà xanh và trà ướp hoa. Tráng ấm bằng nước sôi trước khi pha để men không bị sốc nhiệt.",
    photos: ["/images/san-pham/demo-am-men-lam.jpg"],
  },
  {
    key: "tach-tra-trang",
    shop: "lam-giang",
    name: "Bộ tách trà men trắng",
    category: "Cốc và tách",
    extra: ["Trà cụ"],
    price: 380000,
    published: true,
    story:
      "Bộ sáu tách men trắng làm cho những buổi trà đông người. Thành tách mỏng dần từ đáy lên miệng, nhìn nghiêng dưới nắng có thể thấy ánh sáng đi qua. Người thợ sửa chân từng chiếc bằng tay để sáu chiếc cao bằng nhau và xếp chồng không kêu.\n\nMen trắng để trống, không vẽ gì, cho màu nước trà hiện rõ. Tách rửa được bằng nước ấm và khăn mềm; tránh miếng cọ kim loại vì dễ để lại vệt xám.",
    photos: ["/images/san-pham/tach-espresso-kem-dia-trang.jpg"],
  },
  {
    key: "binh-thuon-lam",
    shop: "lam-giang",
    name: "Bình hoa dáng thuôn men lam",
    category: "Bình hoa",
    price: 690000,
    published: true,
    story:
      "Dáng bình lấy từ những chiếc bình cổ mà bố anh Quý từng vẽ lại trong một cuốn sổ tay. Thân bình vuốt hai đoạn, ghép ở vai rồi miết cho liền, sau đó để khô chậm trong bóng râm gần một tuần. Men lam vẽ từ chân lên cổ, nét đậm ở dưới và nhạt dần lên trên.\n\nCổ loe hợp với vài cành khô hoặc một bó hoa thưa. Đáy bình dày và nặng nên đứng vững cả khi cắm cành dài.",
    photos: ["26", "28"],
  },
  {
    key: "chum-truc",
    shop: "lam-giang",
    name: "Chum nhỏ họa tiết cây trúc",
    category: "Gốm trang trí",
    extra: ["Bình hoa"],
    price: 450000,
    published: true,
    story:
      "Chiếc chum nhỏ để bàn mang họa tiết cây trúc, mỗi đốt trúc là một nhát bút dừng lại rồi đi tiếp. Người vẽ phải tính trước nhịp tay, vì men lam thấm vào đất là không sửa được nữa.\n\nChum vốn là đồ đựng gạo, đựng nước trong bếp xưa; bản thu nhỏ này dùng để cắm bút, cắm hoa hoặc đặt trên kệ sách. Lòng chum có tráng men nên lau sạch dễ dàng.",
    photos: ["27"],
  },
  {
    key: "dia-ran",
    shop: "lam-giang",
    name: "Đĩa tròn men rạn",
    category: "Đồ bàn ăn",
    price: 240000,
    published: true,
    story:
      "Những đường rạn nhỏ như tơ không phải là vết nứt. Chúng hình thành khi lớp men co nhanh hơn cốt đất lúc lò nguội, và người thợ phải canh tốc độ nguội để đường rạn chạy đều khắp mặt đĩa. Mỗi chiếc đĩa vì thế có một tấm lưới riêng.\n\nĐĩa dùng được cho món ăn hằng ngày. Theo thời gian, đường rạn có thể sẫm dần vì nước trà, nước sốt; nhiều người thích đĩa cũ chính vì điều đó.",
    photos: ["/images/san-pham/demo-dia-ran.jpg"],
  },
  {
    key: "am-moc",
    shop: "lam-giang",
    name: "Ấm đất mộc chưa men",
    category: "Trà cụ",
    price: 300000,
    published: false,
    story:
      "Đây là mẫu thử của xưởng, dừng lại ở bước đất mộc trước khi tráng men và nung lần cuối. Xưởng giữ mẫu để so độ co của đất: sau khi nung, ấm nhỏ đi chừng một phần mười, nên phôi luôn phải làm to hơn kích thước mong muốn.\n\nẤm mộc chưa dùng để pha trà được. Khi mẫu men được chọn, xưởng sẽ mở lô sản xuất và ghi nhật ký từng công đoạn.",
    photos: ["04"],
  },
  {
    key: "chau-ngoc",
    shop: "men-ngoc-song-hong",
    name: "Chậu cây men ngọc",
    category: "Chậu cây",
    price: 180000,
    published: true,
    story:
      "Chậu tráng men ngọc hai lượt, lượt thứ hai chỉ phủ từ vai trở lên để màu đậm dần về phía miệng. Đáy chậu phẳng, có lỗ thoát nước khoét từ lúc đất còn mềm nên mép lỗ tròn và không sứt.\n\nMàu xanh nhạt làm nền cho sen đá, lưỡi hổ hay trầu bà đều hợp. Khi đặt trong nhà nên kê đĩa hứng nước bên dưới; ngoài trời men không phai vì đã nung ở nhiệt độ cao.",
    photos: ["/images/san-pham/chau-bonsai-chu-nhat-xanh.jpg"],
  },
  {
    key: "binh-ngoc-cao",
    shop: "men-ngoc-song-hong",
    name: "Bình hoa men ngọc cao",
    category: "Bình hoa",
    price: 760000,
    published: true,
    story:
      "Bình cao chừng ba gang tay, là món khó nhất trong nhóm men ngọc của xưởng. Phôi cao dễ nghiêng khi khô, nên mỗi ngày chị Thu xoay bình một lần cho gió hong đều các phía. Men tro trấu theo công thức của gia đình chảy chậm, đọng lại thành màu xanh sâu ở những chỗ lõm.\n\nBình hợp đặt dưới sàn, cạnh cửa sổ hoặc ở sảnh. Mỗi mẻ chỉ xếp được vài chiếc vào lò, vì vậy đơn số lượng lớn cần hẹn trước.",
    photos: ["/images/san-pham/demo-binh-ngoc-cao.jpg"],
  },
  {
    key: "coc-ngoc",
    shop: "men-ngoc-song-hong",
    name: "Cốc uống nước men ngọc",
    category: "Cốc và tách",
    price: 95000,
    published: true,
    story:
      "Cốc được làm dày hơn cốc sứ thông thường một chút để giữ nóng và cầm không bỏng tay. Quai gắn ở điểm cân bằng nên khi cốc đầy vẫn không bị chúi. Vành miệng bo tròn, men phủ kín để môi chạm vào thấy trơn.\n\nMàu men ngọc hơi khác nhau giữa các mẻ, tùy vị trí của cốc trong lò. Xưởng xếp những chiếc gần màu nhau thành bộ khi khách đặt theo số lượng.",
    photos: ["/images/san-pham/demo-coc-ngoc.jpg"],
  },
  {
    key: "hu-gia-vi",
    shop: "men-ngoc-song-hong",
    name: "Hũ đựng gia vị nắp gốm",
    category: "Đồ gia dụng",
    price: 160000,
    published: true,
    story:
      "Hũ nhỏ có nắp gốm, làm để đựng muối, đường hay tiêu trong bếp. Nắp và thân được nung cùng nhau, đặt đúng vị trí như khi dùng, nên sau khi nung vẫn khớp. Lòng hũ tráng men trơn, không bám mùi.\n\nMột bộ ba hũ xếp vừa trên kệ hẹp. Muốn hũ kín hơn, có thể lót thêm một vòng giấy dầu dưới nắp theo cách các gia đình trong làng vẫn làm.",
    photos: ["/images/san-pham/hu-dung-tra-xanh.jpg"],
  },
  {
    key: "tuong-lon",
    shop: "men-ngoc-song-hong",
    name: "Tượng lợn đất mộc",
    category: "Gốm trang trí",
    price: 120000,
    published: false,
    story:
      "Chú lợn đất được nặn tay từ một mẩu đất thừa sau mỗi mẻ vuốt. Xưởng để bề mặt mộc, còn thấy vết ngón tay ở hai bên má. Đây là mẫu đang làm, chưa mở bán: chị Thu còn phân vân giữa tráng men ngọc và để nguyên màu đất.\n\nLợn đất là món quà quen thuộc của trẻ con ngày Tết, tượng trưng cho sự đủ đầy và thói quen để dành.",
    photos: ["13"],
  },
  {
    key: "binh-tra-nung",
    shop: "cuc-vang",
    name: "Bình trà gốm đất nung",
    category: "Trà cụ",
    price: 480000,
    published: true,
    story:
      "Bình trà đất nung tráng men vàng nâu, màu men riêng của xưởng Cúc Vàng từ một lần đốt quá lửa rồi được giữ lại. Đất pha ít cát nên thành bình thoáng, giữ hương trà tốt và nóng lâu.\n\nQuai bình to, cầm trọn bốn ngón tay. Trước lần dùng đầu tiên nên đun bình với nước trà loãng chừng mười lăm phút để đất ngậm trà, sau đó chỉ cần tráng nước nóng, không dùng xà phòng.",
    photos: ["/images/san-pham/am-tra-quai-may-nau.jpg"],
  },
  {
    key: "lo-vang-nau",
    shop: "cuc-vang",
    name: "Lọ hoa men vàng nâu",
    category: "Bình hoa",
    price: 540000,
    published: true,
    story:
      "Chiếc lọ chỉ cần một cành hoa. Miệng lọ hẹp giữ cành đứng thẳng, vai lọ phình ra chứa đủ nước cho vài ngày. Men vàng nâu chảy tự nhiên từ cổ xuống, chỗ dày chỗ mỏng, tạo thành những vệt như nắng chiều trên tường cũ.\n\nLọ hợp với cành đào nhỏ, bông lau hoặc một nhánh lá khô. Lau bằng khăn ẩm là đủ; lòng lọ rửa bằng nước pha chút giấm khi đóng cặn.",
    photos: ["32"],
  },
  {
    key: "bat-to-ran",
    shop: "cuc-vang",
    name: "Bát tô men rạn",
    category: "Đồ bàn ăn",
    price: 210000,
    published: true,
    story:
      "Bát tô lòng sâu cho canh, phở hoặc bún, miệng loe để đưa đũa và thìa vào dễ dàng. Chân bát tiện cao hơn bình thường để bưng khi nóng mà ngón tay không chạm phần thân. Men rạn phủ cả trong lẫn ngoài, lớp men trong dày hơn cho dễ rửa.\n\nBát chịu được nước sôi. Nên để bát nguội hẳn rồi mới rửa nước lạnh, đường rạn sẽ bền và ít sẫm màu hơn.",
    photos: ["/images/san-pham/demo-bat-to-ran.jpg"],
  },
  {
    key: "chau-lan",
    shop: "cuc-vang",
    name: "Chậu lan nhỏ",
    category: "Chậu cây",
    extra: ["Gốm trang trí"],
    price: 150000,
    published: true,
    story:
      "Rễ lan cần thở, nên chiếc chậu này có nhiều lỗ thoát quanh thân chứ không chỉ một lỗ ở đáy. Mỗi lỗ được khoét bằng ống tre khi đất se mặt, rồi gọt lại mép cho rễ không bị cứa. Chậu thấp và rộng, đứng vững khi giò lan trổ dài.\n\nCó thể dùng với vỏ thông, than hoặc dớn. Xưởng để một phần thân mộc không tráng men để chậu thoát ẩm nhanh hơn.",
    photos: ["/images/san-pham/demo-chau-lan.jpg"],
  },
  {
    key: "binh-nha-tre",
    shop: "nha-tre",
    name: "Bình nước nhỏ",
    category: "Đồ gia dụng",
    price: 130000,
    published: true,
    story:
      "Bình nước nhỏ vừa một bàn tay, làm theo cỡ của những vỏ tre mà gia đình ông Long đan. Thân bình trơn, không họa tiết, để phần tre bên ngoài là chỗ nhìn. Miệng bình bẻ nhẹ một bên thành vòi rót, nước chảy gọn và không rỏ xuống tay.\n\nBình dùng cho nước nguội hoặc nước ấm. Khi rửa nên tháo vỏ tre ra trước và phơi riêng cho khô.",
    photos: ["/images/san-pham/chen-tong-trang.jpg"],
  },
];

export const news = [
  {
    id: "demo-tin-gia-nguyen-lieu",
    category: "NOTICE" as const,
    image: "/images/news/tin-gia-nguyen-lieu.jpg",
    pinned: true,
    title: "Giá đất, men và khí đốt cuối năm: xưởng nhỏ xoay xở ra sao",
    days: 1,
    content:
      "Càng gần Tết, các lò càng đỏ lửa và chi phí đầu vào càng được nhắc nhiều trong những buổi trà của người làm gốm. Ban quản lý làng nghề tổng hợp mức giá tham khảo từ một số hộ để các xưởng tiện so sánh trước khi chốt đơn sỉ. Các con số dưới đây là số liệu minh họa cho bản thử nghiệm của vCraft, không phải báo giá thị trường.\n\n## Đất và men nhích lên, bao bì tăng rõ nhất\n\nĐất sét trắng đã lọc được các hộ báo quanh mức 2.400 đồng mỗi ki-lô-gam, cao hơn đầu quý khoảng 5%. Men pha sẵn dao động từ 38.000 đến 55.000 đồng mỗi ki-lô-gam tùy màu, trong đó men ngọc và men lam tăng nhẹ vì oxit tạo màu phải đặt trước. Khoản tăng khiến nhiều người bất ngờ lại là thùng giấy và vách ngăn: thêm gần 12% so với tháng trước, do nhu cầu đóng gói cuối năm dồn vào cùng một thời điểm.\n\n## Khí đốt quyết định giá thành\n\nVới một mẻ nung cỡ vừa, tiền khí đốt chiếm khoảng một phần ba chi phí. Vì vậy, xếp lò chưa đầy mà vẫn đốt là cách mất tiền nhanh nhất. Một số hộ trong làng đã ghép mẻ: hai, ba xưởng cùng xếp hàng vào một lò, chia chi phí theo diện tích tấm kê. Cách này đòi hỏi các món có cùng nhiệt độ nung và phải đánh dấu rõ sản phẩm của từng nhà.\n\n## Gợi ý khi chào giá đơn sỉ\n\n- Tính lại giá vốn trước khi gửi chào giá, đừng dùng bảng giá của quý trước.\n- Ghi rõ ngày hoàn thành có tính cả thời gian chờ ghép mẻ.\n- Với đơn trên 200 chiếc, nên hỏi giá bao bì theo lô và đặt sớm hai tuần.\n- Nếu năng lực không đủ, chào đúng số lượng mình làm được; người mua có thể chia đơn cho nhiều xưởng.\n\n## Khi nào có bảng giá mới\n\nBan quản lý dự kiến cập nhật bảng tham khảo vào tuần đầu mỗi tháng. Xưởng nào muốn đóng góp số liệu có thể gửi trực tiếp tại văn phòng làng nghề, thông tin của từng hộ sẽ không được công bố riêng.",
  },
  {
    id: "demo-tin-lich-cup-dien",
    category: "NOTICE" as const,
    image: "/images/news/tin-lich-cup-dien.jpg",
    pinned: true,
    title: "Lịch cúp điện luân phiên tuần tới, các lò cần sắp xếp lại mẻ nung",
    days: 1,
    content:
      "Tuần tới, khu vực làng nghề có ba đợt tạm ngừng cấp điện để bảo trì đường dây và thay tủ điện đầu ngõ. Lịch trong bài là lịch minh họa cho bản thử nghiệm của vCraft; khi vận hành thật, các hộ cần đối chiếu với thông báo của đơn vị điện lực. Ban quản lý đề nghị các xưởng dùng lò điện và máy ép chủ động lùi mẻ để không bị ngắt giữa chừng.\n\n## Khung giờ theo khu vực\n\n- Khu chợ gốm và các ngõ lân cận: thứ Ba, từ 7 giờ 30 đến 11 giờ 30.\n- Khu Giang Cao, dọc đường chính: thứ Năm, từ 13 giờ đến 17 giờ.\n- Cụm công nghiệp làng nghề: thứ Bảy, từ 6 giờ đến 10 giờ.\n\nGiờ cấp điện trở lại có thể sớm hoặc muộn hơn khoảng 30 phút tùy tiến độ thi công.\n\n## Mẻ nung bị ngắt điện thì hỏng những gì\n\nLò điện mất nhiệt đột ngột ở giai đoạn men đang chảy sẽ làm mặt men sần, rỗ hoặc lệch màu. Ở giai đoạn làm nguội, rủi ro lớn nhất là nứt chân và nứt miệng. Nếu mẻ nung của xưởng cần mười hai giờ, hãy bắt đầu muộn nhất vào chiều hôm trước để lò đã qua đỉnh nhiệt trước giờ cắt điện.\n\n## Việc nên làm trước giờ cắt điện\n\nCác hộ nên sạc đầy đèn chiếu sáng, rút phích máy ép và bàn xoay để tránh máy tự chạy khi có điện lại. Phôi đang sấy bằng quạt cần được chuyển ra chỗ thoáng, che khăn ẩm phần miệng để không khô lệch. Xưởng có khách tham quan theo lịch hẹn nên báo trước để khách đổi giờ.\n\n## Đơn hàng bị ảnh hưởng tiến độ\n\nNếu lịch cắt điện làm chậm ngày giao, xưởng nên nhắn sớm cho người mua và cập nhật nhật ký sản xuất của lô hàng. Một dòng ghi chú kèm ảnh mẻ phôi đang chờ nung giúp khách yên tâm hơn nhiều so với im lặng tới sát ngày hẹn.",
  },
  {
    id: "demo-tin-ho-tro-ho-nghe",
    category: "NOTICE" as const,
    image: "/images/news/tin-ho-tro-ho-nghe.jpg",
    pinned: false,
    title: "Ba nhóm hỗ trợ dành cho hộ làm nghề: ai được nhận, cần giấy tờ gì",
    days: 3,
    content:
      'Nhiều hộ gia đình trong làng hỏi Ban quản lý cùng một câu: xưởng nhỏ, không có công ty, thì có được hỗ trợ gì không. Bài viết này gom lại ba nhóm hỗ trợ thường gặp và cách chuẩn bị hồ sơ. Mức tiền và thời hạn trong bài là số liệu minh họa cho bản thử nghiệm của vCraft; điều kiện chính thức cần hỏi tại bộ phận một cửa của địa phương.\n\n## Vay vốn đổi lò\n\nNhóm được hỏi nhiều nhất là vay vốn để chuyển từ lò cũ sang lò gas hoặc lò điện. Trong ví dụ của chúng tôi, hộ có thể vay tới 200 triệu đồng, trả dần trong 36 tháng, lãi suất ưu đãi trong năm đầu. Hồ sơ gồm giấy đăng ký hộ kinh doanh, phương án sản xuất hai trang và báo giá của đơn vị lắp lò. Phần hay bị trả lại nhất là phương án sản xuất: nhiều hộ chỉ ghi "mở rộng xưởng" mà không nêu số mẻ nung mỗi tháng.\n\n## Học nghề và truyền nghề\n\nHộ nhận người học việc có thể được hỗ trợ một phần chi phí nguyên liệu tập. Điều kiện là có người hướng dẫn trực tiếp, có danh sách học viên và ảnh sản phẩm trước, sau khóa học. Xưởng nào đã ghi nhật ký sản xuất trên vCraft có thể dùng luôn ảnh công đoạn làm minh chứng.\n\n## Quảng bá và tham gia hội chợ\n\nMỗi năm có một số gian hàng chung dành cho làng nghề. Ban quản lý ưu tiên hộ có hồ sơ đã duyệt, có chứng nhận và có ít nhất năm sản phẩm công khai kèm nhật ký lô. Chi phí vận chuyển mẫu do xưởng tự lo.\n\n## Nên bắt đầu từ đâu\n\nHãy kiểm tra giấy đăng ký hộ kinh doanh còn đúng địa chỉ và ngành nghề không, đây là giấy tờ xuất hiện trong mọi loại hồ sơ. Sau đó chụp lại chứng nhận, cập nhật ảnh xưởng trên trang hồ sơ. Ban quản lý nhận câu hỏi vào sáng thứ Tư hằng tuần tại văn phòng làng nghề và có thể xem giúp phương án sản xuất trước khi nộp.',
  },
  {
    id: "demo-tin-mot-ngay-lang-gom",
    category: "INTRO" as const,
    image: "/images/news/tin-mot-ngay-lang-gom.jpg",
    pinned: false,
    title: "Một ngày ở làng gốm: từ cục đất ướt đến chiếc bát còn ấm hơi lò",
    days: 4,
    content:
      "Sáu giờ sáng, con ngõ nhỏ còn vắng xe nhưng sân xưởng đã có tiếng nhào đất. Người thợ cả lật từng tảng đất, cắt đôi bằng sợi dây thép rồi đập hai nửa vào nhau để đuổi hết bọt khí. Muốn hiểu vì sao một chiếc bát làm tay đắt hơn bát đúc hàng loạt, chỉ cần ở lại đây đủ một ngày.\n\n## Buổi sáng dành cho bàn xoay\n\nĐất được đặt vào giữa bàn xoay, hai bàn tay ướt nước ép nhẹ cho khối đất đứng thẳng. Công đoạn này gọi là lấy tâm, học vài tuần mới quen, vài năm mới nhanh. Từ lúc lấy tâm đến khi chiếc bát rời bàn xoay chỉ khoảng hai phút, nhưng trong hai phút đó người thợ không được phân tâm: ngón tay mạnh hơn một chút là thành bát lệch, yếu hơn một chút là đáy dày.\n\n## Buổi trưa, đất nghỉ\n\nPhôi mới vuốt mềm như bơ, phải ra sân hong tới khi se mặt mới sửa được chân. Trời hanh thì nửa ngày, gặp nồm có khi mất ba hôm. Người trong làng nhìn trời để quyết định hôm nay làm bát hay làm bình, vì bình cao không chịu được ẩm.\n\n## Buổi chiều của những người cầm bút\n\nGian vẽ yên tĩnh nhất xưởng. Men lam trước khi nung chỉ là một màu xám xỉn, người vẽ phải tưởng tượng ra sắc xanh sẽ hiện lên sau lửa. Đất hút màu rất nhanh nên không có chuyện tẩy đi vẽ lại; một nét hoa dây dài được đi liền một hơi thở.\n\n## Khi cửa lò mở\n\nLò được mở lúc chập tối, khi nhiệt đã hạ đủ để không làm nứt men. Không ai nói gì trong mấy phút đầu, mọi người chỉ nhìn. Có mẻ gần như trọn vẹn, có mẻ hỏng một phần tư. Những chiếc đạt được lau bụi, gõ nhẹ để nghe tiếng ngân rồi mới dán tem mã QR của lô.\n\n## Nếu bạn muốn ghé thăm\n\nHãy xem trên bản đồ vCraft xưởng nào đang mở cửa đón khách, và hỏi trước khi chụp ảnh người đang làm việc. Mua một chiếc bát nhỏ ngay tại xưởng, quét mã trên đó, bạn sẽ thấy lại đúng những công đoạn mình vừa đứng xem.",
  },
  {
    id: "demo-tin-men-lam-men-ran",
    category: "INTRO" as const,
    image: "/images/news/tin-men-lam-men-ran.jpg",
    pinned: false,
    title: "Men lam, men rạn, men ngọc: cách phân biệt bằng mắt thường",
    days: 5,
    content:
      "Đứng trước một kệ gốm, người mới chơi thường gọi mọi thứ màu xanh là men lam và mọi thứ có vết nứt là đồ hỏng. Thật ra mỗi dòng men có một cách nhận ra khá đơn giản, chỉ cần nhìn kỹ và nghiêng món đồ dưới ánh sáng.\n\n## Men lam: màu nằm dưới lớp bóng\n\nỞ đồ men lam, hoa văn được vẽ lên cốt đất trước, sau đó mới phủ một lớp men trong. Vì thế, nét vẽ nằm sâu bên dưới, sờ tay lên thấy phẳng lì. Nhìn gần, chỗ người vẽ nhấn bút sẽ đậm hơn, chỗ kéo nhanh sẽ nhạt đi. Nếu nét xanh nổi cộm trên mặt men hoặc đều tăm tắp ở mọi vị trí, nhiều khả năng đó là hình in.\n\n## Men rạn: vết nứt có chủ ý\n\nĐường rạn hình thành khi men và đất co lại không cùng tốc độ lúc lò nguội. Người thợ điều chỉnh công thức để mắt lưới to hay nhỏ. Muốn biết là rạn hay nứt hỏng, hãy gõ nhẹ: đồ rạn vẫn kêu trong, đồ nứt cốt kêu rè. Đường rạn chỉ nằm trên mặt men, không xuyên sang mặt bên kia.\n\n## Men ngọc: nhìn ở chỗ lõm\n\nMen ngọc có màu xanh nhạt ngả xám hoặc ngả ô liu. Điểm dễ nhận nhất là những chỗ khắc chìm: men đọng lại dày hơn nên xanh sâu hơn, tạo cảm giác hoa văn có bóng. Đồ sơn màu giả ngọc thường xanh đều từ trên xuống dưới và thiếu độ sâu này.\n\n## Men nâu và men tro\n\nHai dòng men này trông mộc mạc, bề mặt có khi lấm tấm. Màu phụ thuộc nhiều vào vị trí món đồ trong lò, nên cùng một mẻ vẫn có chiếc sẫm chiếc nhạt. Người mua nên coi sự chênh lệch đó là đặc điểm của đồ làm tay chứ không phải lỗi.\n\n## Ba việc nên làm khi mua\n\n- Lật xem chân đế: phần không tráng men cho biết màu và độ mịn của đất.\n- Gõ nhẹ bằng đầu ngón tay và nghe tiếng ngân.\n- Quét mã QR của lô để xem ảnh công đoạn vẽ men và nung; một món đồ có hành trình rõ ràng dễ tin hơn nhiều lời giới thiệu.",
  },
  {
    id: "demo-tin-xac-thuc-qr",
    category: "INTRO" as const,
    image: "/images/news/tin-xac-thuc-qr.jpg",
    pinned: true,
    title: "Cách xác thực tem QR trên sản phẩm",
    days: 2,
    content:
      'Mỗi lô sản phẩm có một mã QR riêng. Khi quét, trang truy xuất hiện hành trình làm ra lô hàng. Tem hợp lệ có huy hiệu "Đã xác thực bởi BQL Làng nghề". Nếu thấy cảnh báo tem không hợp lệ, hãy báo cho Ban quản lý.',
  },
  {
    id: "demo-tin-chup-anh",
    category: "NOTICE" as const,
    image: "/images/news/tin-chup-anh.jpg",
    pinned: false,
    title: "Gợi ý chụp ảnh nhật ký sản xuất",
    days: 6,
    content:
      "Mỗi công đoạn nên có một đến hai ảnh rõ, chụp đủ sáng. Ảnh nhào đất, tạo hình, vẽ men, nung và thành phẩm giúp khách hiểu giá trị của món đồ thủ công.",
  },
  {
    id: "demo-tin-don-si",
    category: "EVENT" as const,
    image: "/images/news/tin-don-si.jpg",
    pinned: false,
    title: "Xưởng đã duyệt có thể chào giá đơn sỉ",
    days: 9,
    content:
      "Đơn sỉ của người mua được gửi tới các xưởng phù hợp theo phân loại sản phẩm. Xưởng đã được duyệt xem yêu cầu và gửi chào giá ngay trên trang Báo giá.",
  },
  {
    id: "demo-tin-ho-so",
    category: "NOTICE" as const,
    image: "/images/news/tin-ho-so.jpg",
    pinned: false,
    title: "Hồ sơ xưởng cần ảnh và chứng nhận",
    days: 12,
    content:
      "Để được duyệt, xưởng đăng ký cần điền thông tin, tải ảnh xưởng và ảnh chứng nhận làng nghề. Ban quản lý xem hồ sơ rồi duyệt, từ chối hoặc yêu cầu bổ sung.",
  },
];

// Admin-only until published: a draft (no date) and a scheduled article.
export const unpublished = [
  {
    id: "demo-tin-nhap",
    category: "INTRO" as const,
    title: "Giới thiệu làng gốm Bát Tràng (bản nháp)",
    content: "Bài đang soạn, chỉ Ban quản lý nhìn thấy.",
    inDays: null,
  },
  {
    id: "demo-tin-hen-gio",
    category: "EVENT" as const,
    title: "Lịch đón khách dịp Tết",
    content: "Các xưởng mở cửa đón khách theo giờ ghi trên trang xưởng.",
    inDays: 30,
  },
];
