# Lịch làm việc khoa CĐHA – Web App (Static)

Ứng dụng web (chạy trên GitHub Pages hoặc mở trực tiếp file `index.html`) để quản lý lịch làm việc cho tối đa 100 nhân viên, theo tuần.

## Tính năng chính
- Giao diện theo mẫu kèm tiêu đề **“Lịch làm việc khoa CĐHA”** (font Arial).
- Dòng đầu tiên là thứ và ngày/tháng/năm, chọn tuần bắt đầu bất kỳ.
- Cột đầu là **Vị trí làm việc**. Mỗi ngày có 2 cột: **Sáng** và **Chiều**.
- Kẻ viền toàn bộ, xen kẽ xám nhạt.
- Mỗi vị trí có tối đa 4 người/ca; có thể thêm/xóa/di chuyển vị trí lên/xuống.
- Nhân viên có thể thêm/xóa; mỗi người có màu thẻ riêng, kéo thả vào ô lịch.
- Hai vị trí cố định (không xóa): **Nghỉ bù** và **Nghỉ phép**.
- Theo dõi **ngày bù** và **ngày phép** cho từng nhân viên, chỉnh sửa “có hiệu lực từ ngày…”, tự động áp dụng từ thời điểm thay đổi về sau. Khi xếp nhân viên vào hai vị trí nghỉ tương ứng sẽ tự trừ.
- Thống kê theo **tuần** và **tháng** cho từng nhân viên: vị trí làm việc, số ngày nghỉ bù, số ngày nghỉ phép.
- Có thể xóa nhanh: một **ngày**, một **vị trí**, hoặc **toàn bộ tuần**.
- **Khóa** tuần sau khi chốt. Muốn thay đổi phải nhập **lý do**, các ô thay đổi được **đánh dấu**, và tự động **xuất snapshot** (PDF & JPG) trước khi thay đổi.
- Xuất lịch ra **PDF**, **JPEG/JPG**.
- Lưu dữ liệu trong **LocalStorage** của trình duyệt.

## Cách dùng nhanh
1. Mở `index.html` (hoặc đẩy lên GitHub và bật GitHub Pages).
2. Chọn **Ngày bắt đầu tuần** (thứ hai hoặc bất kỳ) ➜ `Tạo tuần`.
3. Thêm **Vị trí** và **Nhân viên** (màu thẻ tùy chỉnh), kéo thả vào lịch.
4. Nhấn **Chốt tuần** để khóa. Sau đó muốn sửa, hệ thống yêu cầu lý do và xuất snapshot trước khi đổi.
5. Dùng **Xuất** để tải PDF/JPG.

> Gợi ý: Toàn bộ mã thuần HTML/CSS/JS, không cần server.
