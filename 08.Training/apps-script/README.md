# App ghi nhật ký tập luyện – Google Sheet + Apps Script

App chạy trên điện thoại để đánh dấu từng bài tập theo giáo án, ghi sai lệch, ghi nhật ký ngày (ngủ, ăn, nước, cân), kết quả kiểm tra thể lực, và xem dashboard tổng kết. Mọi dữ liệu lưu vào một Google Sheet.

## Các file

| File | Dán vào Apps Script với tên | Nội dung |
|---|---|---|
| `Code.gs` | `Code` (Script) | Server: đọc/ghi sheet, tính sai lệch, dashboard, cảnh báo |
| `PlanData.gs` | `PlanData` (Script) | Dữ liệu giáo án 4 giai đoạn (336 dòng) + hình minh hoạ |
| `Index.html` | `Index` (HTML) | Giao diện điện thoại |
| `GiaoAn.html` | `GiaoAn` (HTML) | Giáo án đầy đủ, mở bằng nút **📖 Giáo án** trong app (bản sao của `../GiaoAn_GiamMo_Kickboxing.html`) |
| `appsscript.json` | manifest | Múi giờ Việt Nam, quyền web app |

## Cài đặt (khoảng 10 phút, làm một lần)

1. Vào <https://sheets.new> tạo Google Sheet mới, đặt tên ví dụ **Nhật ký tập luyện**.
2. Menu **Tiện ích mở rộng → Apps Script**.
3. Trong trình soạn Apps Script:
   - File `Code.gs` có sẵn: xoá hết, dán nội dung `Code.gs`.
   - Bấm **+ → Tập lệnh (Script)**, đặt tên `PlanData`, dán nội dung `PlanData.gs`.
   - Bấm **+ → HTML**, đặt tên `Index` (đúng chữ I hoa), dán nội dung `Index.html`.
   - Bấm **+ → HTML** lần nữa, đặt tên `GiaoAn` (G và A viết hoa), dán nội dung `GiaoAn.html`.
   - **Cài đặt dự án (⚙️)** → tích **"Hiển thị tệp kê khai appsscript.json"** → mở `appsscript.json`, dán nội dung file cùng tên.
   - Bấm **Lưu** (Ctrl + S).
4. Chọn hàm **`setup`** ở thanh trên → **Chạy** → cấp quyền (Xem lại quyền → chọn tài khoản → Nâng cao → Đi tới … → Cho phép).
   Màn hình xin quyền sẽ có quyền **Google Drive**: app cần quyền này để lưu ảnh tiến độ vào Drive của chính anh.
   Sau khi chạy, Sheet có các trang: `Dashboard`, `GiaoAn`, `NhatKyTap`, `NhatKyBuoi`, `NhatKyNgay`, `KiemTra`, `SoDo`, `AnhTienDo`, `XetNghiem`, `LamQuen`, kèm 2 biểu đồ trên Dashboard. Google Drive có thêm thư mục **Giáo án Kickboxing – Ảnh tiến độ**.
5. **Triển khai → Tùy chọn triển khai mới → loại: Ứng dụng web**
   - Thực thi với tư cách: **Tôi**
   - Người có quyền truy cập: **Chỉ mình tôi**
   - Bấm **Triển khai**, copy **URL ứng dụng web** (đuôi `/exec`).
6. Trên điện thoại: mở URL đó bằng Chrome/Safari (đăng nhập đúng tài khoản Google) → menu **Thêm vào màn hình chính**. Từ giờ mở như một app.

### Khi sửa code sau này
Dán code mới → Lưu → **Triển khai → Quản lý các bản triển khai → ✏️ (Chỉnh sửa) → Phiên bản: Phiên bản mới → Triển khai**. URL giữ nguyên, không cần thêm lại vào màn hình chính.
Nếu bản mới cần thêm quyền (ví dụ quyền Drive cho ảnh), chạy lại hàm `setup` một lần trong trình soạn Apps Script để cấp quyền. Chạy lại `setup` không xoá dữ liệu đã ghi.

## Cách dùng hằng ngày

**Tuần làm quen 23–27/12/2026 (tuần 0):** tab 🥊 Buổi tập hiện **thư viện toàn bộ 50 động tác của giáo án** (mọi giai đoạn, kèm biến thể), chia theo 4 buổi học Thứ 4 → Thứ 7 và Chủ nhật ôn bài. Không chia hiệp: mỗi động tác có các bước làm, lỗi hay gặp, video, nút **✓ Làm được** / **↻ Cần tập thêm** và ô ghi chú. Bấm **Lưu tiến độ làm quen** để ghi lên trang `LamQuen` (1 dòng / động tác). Tuần 0 không tính vào Tổng kết. Từ tuần 1 vẫn mở lại được bằng nút **📚 Xem lại thư viện động tác** trên thẻ buổi tập.

**Tab 🥊 Buổi tập** – tự hiện đúng buổi của ngày (tuần, giai đoạn, giảm tải).
- Mỗi bài có 4 nút:
  - **✓ Đủ** – làm đúng kế hoạch.
  - **✎ Sửa số** – nhập số hiệp và số lượng thực tế; app tự xếp **Thiếu** (dưới 100%) hoặc **Vượt** (trên 100%).
  - **✗ Bỏ** – không làm.
  - **⇄ Thay** – làm bài khác thay (chọn tên bài).
  Bấm lại nút đang chọn để bỏ đánh dấu.
- Thiếu, bỏ hoặc thay **bắt buộc chọn lý do**: Ngủ ít · Mệt · Đau · Hết giờ · Máy bận/thiếu dụng cụ · Ốm · Bận việc · Khác. Nhờ vậy máy thống kê được nguyên nhân.
- Nhập giờ bắt đầu/kết thúc (nút **Bây giờ**), mức gắng sức cả buổi (RPE 1–10), cảm nhận, ghi chú.
- **✓ Đủ các bài còn lại** → bấm **Lưu buổi tập**. Lưu lại nhiều lần trong ngày được, bản sau ghi đè bản trước.
- **⏱ Bấm giờ** (nút cam trên thẻ bài) – đồng hồ toàn màn hình:
  - Bấm là có **10″ chuẩn bị** (số nhấp nháy, bíp ngắn ở 3-2-1), bíp dài khi bắt đầu, rồi đếm ngược đúng thời gian bài; hết giờ **bíp 3 tiếng** (điện thoại Android rung thêm).
  - Nhiều hiệp: tự chuyển sang **thời gian nghỉ** ghi trong giáo án (10″ cuối nhấp nháy để vào vị trí), rồi hiệp tiếp theo.
  - Bài tính giây **/bên** (vd plank nghiêng): bên thứ nhất → 5″ đổi bên → bên thứ hai.
  - Bài **biến tốc** "N × (A / B)" (nhảy dây, HIIT, Tabata, máy chạy dốc): đếm A rồi B, lặp N lượt.
  - Bài **tính số lần**: màn hình hiện số lần cần làm, làm xong bấm **✓ Xong hiệp** để vào thời gian nghỉ.
  - **Cặp bài** "xong sang ngay A2" chạy chung một đồng hồ (A1 → A2 → nghỉ → …); các hiệp trên bao buổi Thứ 5 cũng chạy chung, có bíp nhắc "20″ cuối".
  - Hết bài: **tự tích ✓ Đủ** (bài đã chọn trạng thái khác thì giữ nguyên). Bấm ⏭ bỏ qua một bước tập hoặc ✕ thoát giữa chừng thì không tự tích.
  - Màn hình "XONG" đếm luôn thời gian nghỉ trước bài kế (nếu giáo án có) và có nút **▶ Bài tiếp**.
  - iPhone: tắt **chế độ im lặng** (gạt bên hông máy) thì mới nghe bíp. App cố giữ màn hình sáng khi đồng hồ chạy; nếu máy vẫn tự tắt màn hình, tăng thời gian tự khoá màn hình trong Cài đặt.

**Tab 📝 Ngày** – tối trước khi ngủ, khoảng 30 giây: giờ ngủ đêm qua, giờ dậy, ngủ trưa, mức từng bữa ăn, vi phạm (rượu bia, nội tạng, đồ chiên…), nước, bước chân, nhịp tim sáng, cân. Thẻ **⚖️ Cân sáng nay** nằm trên cùng.

**Nút 📖 Giáo án** (góc phải thanh trên cùng) – mở giáo án đầy đủ: lộ trình, kỹ thuật, dinh dưỡng, lịch sinh hoạt. Bấm **‹ Về app** để quay lại.

**Tab 📏 Số đo** – chỉ để nhập. Trên cùng luôn có thẻ **⚖️ Cân sáng nay** (cân + nhịp tim, cân mỗi sáng; cùng ô với tab Ngày). Bên dưới chỉ hiện ô cần nhập theo lịch. Dưới mỗi ô có dòng nhỏ **Mốc dd/mm: số · Lần trước dd/mm: số**, gõ số mới vào là hiện ngay mức thay đổi (▲ xanh = tốt lên, ▼ đỏ = kém đi). Mốc là lần đầu tiên có số đó (với anh là lần đo 22/12). Ngày không có lịch đo, tab ghi "không cần nhập" kèm 3 lần nhập tiếp theo (nút **Vẫn nhập số đo cho ngày này** nếu cần nhập thêm).
- **Đo đủ 6 vòng + chụp 3 ảnh:** Thứ 3 29/12/2026 (mốc), rồi Chủ nhật cuối tuần 4, 8, 12, 16, 20, 24 và 27/06/2027. App tính ngay tỉ lệ bụng / chiều cao, % mỡ ước tính (công thức US Navy) và khối nạc.
- **Vòng bụng:** mỗi sáng Chủ nhật, chỉ 1 ô.
- **Kiểm tra thể lực:** mốc Thứ 3 29/12 (thay buổi tập), nhanh 3 bài Thứ 3 05/01, đủ bài Thứ 7 tuần 3, 8, 16, 26.
- **Ảnh tiến độ:** bấm ô Trước / Nghiêng / Sau để chụp hoặc chọn ảnh. Điện thoại tự thu nhỏ ảnh (~300 KB), lưu vào thư mục Drive **Giáo án Kickboxing – Ảnh tiến độ** (riêng tư, không chia sẻ). Xoá ảnh = chuyển vào Thùng rác Drive, khôi phục được 30 ngày.

**Tab 📋 Lịch sử đo** – bảng các lần đã đo (mới nhất ở trên); bấm 1 dòng mở popup: đủ chỉ số, so lần trước, so mốc, kết quả kiểm tra, ảnh, nút **Sửa ngày này**. Bên dưới là **Lịch đo & kiểm tra** với trạng thái từng ngày (✓ đã nhập / ✗ chưa nhập / sắp tới).

**Tab 🩺 Xét nghiệm** – danh sách phiếu (ngày lấy máu, số chỉ số, chỉ số ngoài ngưỡng) và bảng so sánh các lần; bấm 1 dòng mở popup chi tiết phiếu, có nút **Sửa phiếu này**. Chỉ nhập khi có phiếu mới (dự kiến ~29/03 và ~28/06/2027): bấm **＋ Nhập phiếu mới**, chọn ngày lấy máu theo phiếu, nhập – gan (AST, ALT, GGT, bilirubin, albumin), mỡ máu, đường huyết, thận & acid uric, công thức máu, huyết áp, độ gan nhiễm mỡ. Ô ngưỡng điền sẵn mức thường dùng cho nam, sửa theo phiếu (app nhớ cho lần sau); viết dạng `≤ 40`, `< 5,2`, `≥ 1,0`, `3,9–5,6`. Chỉ số không có sẵn: **＋ Thêm chỉ số khác**. Mỗi chỉ số lưu 1 dòng vào sheet `XetNghiem`; lưu lại cùng ngày thì thay phiếu cũ của ngày đó. Kết quả cũ (trước khi tập) cũng nhập được để làm mốc. Danh sách chỉ số và ngưỡng mặc định ở `CFG.LABS` trong `Code.gs`.

**Tab 📊 Tổng kết** – chỉ số chính, dự báo ngày đạt 75 kg và 71 kg, cảnh báo, biểu đồ, sai lệch 14 ngày, bài hay bị bỏ. Mỗi lần mở tab này, trang `Dashboard` trong Sheet cũng được cập nhật (ngoài ra tự cập nhật lúc 22h mỗi ngày).

**Mất sóng giữa chừng?** Mọi thay đổi được giữ nháp trên điện thoại (chấm cam trên tab). Có sóng lại, mở app và bấm Lưu.

## Cách tính

| Chỉ số | Công thức |
|---|---|
| % hoàn thành bài | (TT hiệp × TT số lượng) ÷ (KH hiệp × KH số lượng). Đủ = 100%, Bỏ = 0%, Thay = 100% |
| % hoàn thành buổi | Trung bình % các bài có tính điểm (mỗi bài tối đa 100%); bài chưa ghi = 0% |
| % hoàn thành tuần | Trung bình % buổi của các ngày đã qua trong tuần (ngày không ghi = 0%) |
| Tải buổi | RPE × số phút |
| Tổng ngủ | (giờ dậy − giờ ngủ đêm trước) + ngủ trưa |
| Điểm ngủ | Tổng ngủ ÷ 6,5 giờ (tối đa 100) |
| Điểm ăn uống | Trung bình 3 bữa (Đúng đĩa chuẩn 100 · Hơi nhiều 60 · Quá nhiều 20 · Bỏ bữa 50) − trừ điểm vi phạm (Rượu bia −40 · Nội tạng/pate −15 · Nước ngọt −15 · Đồ chiên −10 · Bánh kẹo −10 · Ăn sau 19:30 −10) |
| Điểm nước | Nước ÷ 2,5 L (tối đa 100) |
| Điểm ngày | Tập 40% + Ăn 35% + Ngủ 15% + Nước 10% |
| Dự báo cân | Hồi quy tuyến tính các lần cân trong 21 ngày gần nhất (cần ≥ 4 lần, cách nhau ≥ 7 ngày) |
| Tỉ lệ bụng / chiều cao | Vòng bụng ÷ 169 cm (mục tiêu dưới 0,5) |
| % mỡ ước tính | US Navy cho nam: 495 ÷ (1,0324 − 0,19077 × log10(bụng − cổ) + 0,15456 × log10(chiều cao)) − 450. Thiếu vòng cổ hôm đó thì lấy lần đo gần nhất |
| Khối nạc ước tính | Cân × (1 − % mỡ). Cân lấy từ tab Ngày cùng ngày, hoặc lần cân gần nhất trong 3 ngày trước |
| Tuần giảm tải (8, 16, 22) | Kế hoạch tự giảm còn ~60% số hiệp hoặc thời lượng |

Cảnh báo tự động theo đúng quy tắc của giáo án:
- Đêm ngủ dưới 5,5 giờ → tập nhẹ.
- 3/7 ngày ngủ dưới 6 giờ.
- 2 tuần liền cân trung bình không giảm → bớt 1/3 bát cơm tối hoặc đi bộ sau ăn tối 25–30′.
- Giảm hơn 1 kg/tuần → thêm bữa phụ đạm.
- Nhịp tim lúc thức dậy cao hơn bình thường từ 7 nhịp → giảm tải.
- Có rượu bia.
- Uống dưới 2 L nước.
- Tuần hoàn thành dưới 60%.
- Nhắc tuần kiểm tra thể lực, ngày đo số đo + chụp ảnh, đo vòng bụng sáng Chủ nhật và lịch xét nghiệm máu.

## Tuỳ chỉnh

- **Sửa giáo án:** sửa trực tiếp trên trang `GiaoAn` (cột Số hiệp, Số lượng/hiệp, Đơn vị, Liều…). App đọc lại ngay. Muốn khôi phục bản gốc: menu **🥊 Giáo án → Nạp lại giáo án gốc**.
- **Mục tiêu, điểm phạt, lý do, ngày bắt đầu:** sửa khối `CFG` đầu file `Code.gs`, rồi triển khai phiên bản mới.
- `PlanData.gs` được sinh tự động từ `../GiaoAn_GiamMo_Kickboxing.html`. Nếu sửa file HTML, nhờ sinh lại `PlanData.gs` để hai bên khớp nhau.
