# VLT Mega & Power (v3.0 — PILOT-03 Engine)

Ứng dụng nghiên cứu cá nhân cho Mega 6/45 và Power 6/55. Không phải ứng dụng chính thức của Vietlott, không mua vé và không cam kết lợi thế trúng thưởng. Logo do chủ ứng dụng cung cấp để nhận diện sản phẩm; không hàm ý được Vietlott bảo trợ.

## Nâng cấp v3.0 (`PILOT-03`)

- **Động cơ `PILOT-03` (`lib/engine-v3.cjs`)**: Kết hợp 5 lớp tín hiệu thống kê (EWMA 15/60/180 kỳ, tần suất tổng, độ gan sống còn, chuyển tiếp Markov bậc 1, ma trận đồng xuất hiện cặp) + bộ lọc cấu trúc thực tế (Tổng, Chẵn/Lẻ, Cao/Thấp, Vùng chục, AC ≥ 6) + **Bộ tối ưu phủ tổ hợp chống trùng lặp** (đạt 100% dải số, 400/400 bộ ba độc lập và ~299–300/300 cặp độc lập giữa 20 vé), chạy hoàn toàn offline trong ~12 ms/kỳ.
- **Kiểm chứng Walk-Forward trực tiếp**: So sánh công khai `PILOT-03` vs `PILOT-02` ngay trên trình duyệt (50 / 100 / 200 / toàn bộ ~644 kỳ lịch sử, 0% rò rỉ dữ liệu tương lai).
- **Trung tâm phân tích offline & Dò vé cá nhân**: Bản đồ nhiệt 1–45 / 1–55 (theo Điểm V3, Tần suất, Độ gan), Top số nóng/gan/cặp hay về cùng, phân bố tổng và công cụ dò vé trên toàn bộ ~800 kỳ lịch sử.
- **Giao diện & PWA v3.0**: Chế độ Sáng/Tối, đồng hồ đếm ngược kỳ khóa 17:45 / giờ quay 18:00, bóng số 3D cho cả nguồn đối chiếu chéo Minh Ngọc + Đại Phát và bộ số khóa GitHub (tô sáng số trúng thực tế + xem lại toàn bộ các kỳ khóa + bảng tổng kết hiệu suất).
- **Bảo toàn nguyên vẹn lõi cũ**: `lib/selection.cjs` (PILOT-02), `lib/data.cjs`, `scripts/pilot01_rules.py`, `scripts/lock-predictions.py`, `scripts/evaluate-locks.cjs` và toàn bộ lịch sử/bản khóa trên GitHub được giữ nguyên tuyệt đối (kiểm tra SHA-256 tự động). Rebuild `docs/index.html` từ mã nguồn bằng `node scripts/build-index.cjs`.

GitHub Pages phục vụ giao diện; GitHub Actions ưu tiên đọc Vietlott qua HTTPS. Khi nguồn này không truy cập được, collector dùng Xổ Số Minh Ngọc đã được chủ ứng dụng cho phép, đối chiếu các kỳ trùng, kiểm tra kỳ nối và từ chối xung đột. Bản ghi mới chỉ từ Minh Ngọc được ghi rõ SECONDARY_SOURCE_PENDING_OFFICIAL, không coi là đã xác minh nguồn Vietlott. Snapshot bất biến theo SHA-256. Không dùng Supabase, không token nhúng trong giao diện. Nhật ký cá nhân ở trình duyệt, không gửi lên repo.

Lịch cập nhật: 18:47 và 19:17 giờ Việt Nam, thứ Ba đến Chủ nhật. Lịch GitHub có thể trễ; ứng dụng luôn hiển thị cutoff và giữ bản tốt gần nhất khi nguồn lỗi. Snapshot lấy qua raw.githubusercontent.com để không phụ thuộc Pages rebuild sau commit của GITHUB_TOKEN.

Sau lần mở online thành công, giao diện được cache để dùng offline nếu trình duyệt hỗ trợ service worker. iPhone có thể dùng Safari → Chia sẻ → Thêm vào màn hình chính; cache và thao tác trên iPhone cần xác minh thiết bị thực tế.

Hai nút Chạy thử Mega/Power vẫn chạy lại lịch sử với xorshift32. Mục Bộ số đã khóa cho kỳ tiếp theo dùng bộ máy NumPy 2.3.5 kế thừa quy tắc PILOT-01, seed73100; đã tái lập đúng hash bộ số gốc của cả hai sản phẩm. Mỗi kỳ có một bản JSON và CSV create-only trên GitHub, dùng toàn bộ lịch sử trước kỳ mục tiêu. Bản mới chỉ được tạo khi dữ liệu cùng sản phẩm đã được Vietlott xác nhận hoặc hai nguồn Minh Ngọc và Đại Phát khớp đủ mã kỳ, ngày, sáu số chính và số đặc biệt của Power. Các kỳ khớp hai nguồn vẫn được ghi riêng để Vietlott hậu kiểm; không sửa hoặc khóa lại bộ đã công bố. Cần lượt kiểm tra nguồn thành công trong 12 giờ. Hạn khóa17:45 giờ Việt Nam; không tự nhảy qua kỳ còn thiếu kết quả.

Lượt khóa nghiên cứu được cấu hình9:17 và16:17 giờ Việt Nam thứ Ba đến Chủ nhật, cùng nhóm ghi tuần tự với lượt cập nhật dữ liệu. Giao diện kiểm tra hash và trạng thái GitHub thành công, thời gian hoàn tất trước hạn rồi mới hiển thị đã lưu trước hạn. Đây là bằng chứng theo dịch vụ GitHub, không phải chứng thực thời gian độc lập; chủ repo vẫn có quyền quản trị lịch sử. Lịch kỳ mục tiêu là lịch định kỳ Vietlott, ngoại lệ cần xác nhận riêng. Không có cam kết tăng xác suất trúng. JSON/CSV khóa được lưu công khai để đối chiếu; nhật ký chạy thử cá nhân vẫn ở trình duyệt.

Actions chỉ dùng standard ubuntu-24.04 trên repo public, không upload artifact/cache và không dùng runner trả phí. Repo logs đặt retention 7 ngày. Việc cập nhật kết quả công khai tách khỏi kho điều phối VLT private và các cổng production của hệ thống đó.
