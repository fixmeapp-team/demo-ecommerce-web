<?php

declare(strict_types=1);

/*
| Nội dung của problem details. Xem lang/en/problem.php.
*/
return [
    'titles' => [
        'already_taken' => 'Đã có người dùng',
        'bad_request' => 'Yêu cầu không hợp lệ',
        'forbidden' => 'Bạn không có quyền thực hiện thao tác này',
        'idempotency_key_reused' => 'Khóa này đã được dùng cho một yêu cầu khác',
        'internal_error' => 'Đã có lỗi xảy ra',
        'invalid_credentials' => 'Sai tên đăng nhập, email hoặc mật khẩu',
        'invalid_cursor' => 'Liên kết trang này không còn hợp lệ',
        'invalid_query' => 'Tham số truy vấn không hợp lệ',
        'invalid_state' => 'Không thể thực hiện thao tác này lúc này',
        'method_not_allowed' => 'Phương thức này không được hỗ trợ',
        'not_found' => 'Không tìm thấy',
        'out_of_stock' => 'Một số sản phẩm không thể đặt hàng',
        'payment_failed' => 'Thanh toán bị từ chối',
        'rate_limited' => 'Bạn đã thử quá nhiều lần',
        'second_step_required' => 'Nhập mã từ ứng dụng xác thực',
        'service_unavailable' => 'Dịch vụ tạm thời không khả dụng',
        'unauthenticated' => 'Vui lòng đăng nhập để tiếp tục',
        'validation_failed' => 'Một số trường không hợp lệ',
    ],
    'invalid_field_count' => ':count trường không hợp lệ|:count trường không hợp lệ',
    'failed_health_check_count' => ':count kiểm tra sức khỏe bị lỗi|:count kiểm tra sức khỏe bị lỗi',
    'invalid_cursor' => 'Hãy tải lại từ trang đầu tiên.',
    'category_in_use' => 'Danh mục vẫn còn sản phẩm hoặc danh mục con.',
    'idempotency_key_invalid' => 'Idempotency-Key phải có từ 1 đến 255 ký tự thông thường.',
    'idempotency_key_required' => 'Hãy gửi header Idempotency-Key với một giá trị mới cho mỗi đơn hàng.',
    'json_not_object' => 'Nội dung yêu cầu phải là một đối tượng JSON.',
    'json_expected' => 'Hãy gửi nội dung yêu cầu dưới dạng JSON, với Content-Type: application/json.',
    'malformed_json' => 'Nội dung yêu cầu không phải là JSON hợp lệ.',
    'field_errors' => [
        'invalid_code' => 'Mã không đúng hoặc đã được dùng. Hãy chờ mã tiếp theo.',
        'invalid_recovery_code' => 'Mã khôi phục không đúng hoặc đã được dùng.',
        'invalid_phone' => ':attribute phải là số điện thoại theo định dạng quốc tế, ví dụ +84901234567.',
        'missing_default_language' => ':attribute cần có nội dung tiếng Việt (vi).',
        'not_supported' => ':attribute chỉ hỗ trợ: :values.',
        'out_of_stock' => 'Sản phẩm này đã hết hàng.',
        'empty_cart' => 'Giỏ hàng của bạn đang trống.',
        'not_available' => 'Sản phẩm này không còn được bán.',
        'low_stock' => 'Chỉ còn :count sản phẩm.',
        'too_many_items' => 'Giỏ hàng chỉ chứa tối đa :max sản phẩm khác nhau.',
        'too_deep' => 'Danh mục chỉ được lồng nhau một cấp.',
        'too_long' => ':attribute không được dài quá :max byte. Chữ có dấu chiếm 2 hoặc 3 byte.',
    ],
    'order_state' => [
        'current' => [
            'pending_payment' => 'Đơn hàng chưa được thanh toán.',
            'paid' => 'Đơn hàng đã được thanh toán.',
            'shipped' => 'Đơn hàng đã được gửi đi.',
            'delivered' => 'Đơn hàng đã được giao.',
            'canceled' => 'Đơn hàng đã bị hủy.',
        ],
        'not_shipped' => 'Đơn hàng chưa được gửi đi.',
        'target' => [
            'paid' => 'Không thể thanh toán đơn hàng này lúc này',
            'shipped' => 'Không thể gửi đơn hàng này lúc này',
            'delivered' => 'Không thể giao đơn hàng này lúc này',
            'canceled' => 'Không thể hủy đơn hàng này lúc này',
        ],
    ],
    'list_query' => [
        'invalid_cursor_format' => 'Cursor không hợp lệ.',
        'invalid_value' => 'Giá trị của :field không hợp lệ.',
        'limit_out_of_range' => 'limit phải là số nguyên từ :min đến :max.',
        'not_filterable' => 'Không thể lọc theo :field',
        'not_includable' => 'Không thể kèm theo :field',
        'not_sortable' => 'Không thể sắp xếp theo :field',
        'repeated_sort_field' => 'Chỉ sắp xếp theo :field một lần.',
        'search_too_long' => 'q phải có từ 1 đến :max ký tự.',
        'unknown_parameter' => 'Tham số không được hỗ trợ: :field',
    ],
];
