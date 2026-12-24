import type { InterfaceTexts } from "./text-en";

export const vietnameseTexts: InterfaceTexts = {
  shopName: "Demo Shop",
  common: {
    loading: "Đang tải…",
    loadMore: "Xem thêm",
    tryAgain: "Thử lại",
    backHome: "Về trang chủ",
    language: "Ngôn ngữ",
  },
  problem: {
    offline: "Không kết nối được với cửa hàng. Hãy kiểm tra mạng rồi thử lại.",
    serverFailure: "Cửa hàng đang gặp sự cố. Hãy thử lại sau ít phút.",
    unexpected: "Đã có lỗi xảy ra. Hãy thử lại.",
    waitSeconds: (waitSeconds) => `Bạn thao tác quá nhanh. Hãy thử lại sau ${waitSeconds} giây.`,
  },
  page: {
    startText: "Cửa hàng và trang quản trị đang được xây dựng.",
    notFoundTitle: "Không tìm thấy trang",
    crashTitle: "Đã có lỗi xảy ra",
    reloadPage: "Tải lại trang",
  },
};
