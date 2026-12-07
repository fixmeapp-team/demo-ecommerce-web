<?php

declare(strict_types=1);

/*
| Thông báo kiểm tra dữ liệu tiếng Việt cho các quy tắc thường dùng. Quy tắc
| nào chưa có ở đây sẽ dùng thông báo tiếng Anh của Laravel (fallback_locale).
*/
return [
    'accepted' => 'Bạn cần đồng ý với :attribute.',
    'array' => ':attribute phải là một danh sách.',
    'boolean' => ':attribute phải là true hoặc false.',
    'confirmed' => ':attribute xác nhận không khớp.',
    'date' => ':attribute không phải là ngày hợp lệ.',
    'decimal' => ':attribute phải có :decimal chữ số thập phân.',
    'different' => ':attribute và :other phải khác nhau.',
    'digits' => ':attribute phải có :digits chữ số.',
    'digits_between' => ':attribute phải có từ :min đến :max chữ số.',
    'email' => ':attribute phải là địa chỉ email hợp lệ.',
    'enum' => ':attribute không hợp lệ.',
    'exists' => ':attribute không tồn tại.',
    'gt' => [
        'numeric' => ':attribute phải lớn hơn :value.',
        'string' => ':attribute phải dài hơn :value ký tự.',
        'array' => ':attribute phải có nhiều hơn :value phần tử.',
    ],
    'gte' => [
        'numeric' => ':attribute phải lớn hơn hoặc bằng :value.',
        'string' => ':attribute phải có ít nhất :value ký tự.',
        'array' => ':attribute phải có ít nhất :value phần tử.',
    ],
    'in' => ':attribute không hợp lệ.',
    'integer' => ':attribute phải là số nguyên.',
    'json' => ':attribute phải là chuỗi JSON hợp lệ.',
    'lt' => [
        'numeric' => ':attribute phải nhỏ hơn :value.',
        'string' => ':attribute phải ngắn hơn :value ký tự.',
        'array' => ':attribute phải có ít hơn :value phần tử.',
    ],
    'lte' => [
        'numeric' => ':attribute phải nhỏ hơn hoặc bằng :value.',
        'string' => ':attribute không được dài quá :value ký tự.',
        'array' => ':attribute không được có quá :value phần tử.',
    ],
    'max' => [
        'array' => ':attribute không được có quá :max phần tử.',
        'file' => ':attribute không được lớn hơn :max kilobyte.',
        'numeric' => ':attribute không được lớn hơn :max.',
        'string' => ':attribute không được dài quá :max ký tự.',
    ],
    'min' => [
        'array' => ':attribute phải có ít nhất :min phần tử.',
        'file' => ':attribute phải có ít nhất :min kilobyte.',
        'numeric' => ':attribute phải có giá trị ít nhất là :min.',
        'string' => ':attribute phải có ít nhất :min ký tự.',
    ],
    'between' => [
        'array' => ':attribute phải có từ :min đến :max phần tử.',
        'file' => ':attribute phải có dung lượng từ :min đến :max kilobyte.',
        'numeric' => ':attribute phải nằm trong khoảng :min đến :max.',
        'string' => ':attribute phải có từ :min đến :max ký tự.',
    ],
    'not_in' => ':attribute không hợp lệ.',
    'numeric' => ':attribute phải là một số.',
    'present' => 'Cần có trường :attribute.',
    'prohibited' => 'Không được gửi trường :attribute.',
    'regex' => ':attribute không đúng định dạng.',
    'required' => 'Vui lòng nhập :attribute.',
    'required_if' => 'Vui lòng nhập :attribute khi :other là :value.',
    'required_with' => 'Vui lòng nhập :attribute khi có :values.',
    'required_without' => 'Vui lòng nhập :attribute khi không có :values.',
    'same' => ':attribute và :other phải giống nhau.',
    'size' => [
        'array' => ':attribute phải có đúng :size phần tử.',
        'file' => ':attribute phải có dung lượng :size kilobyte.',
        'numeric' => ':attribute phải bằng :size.',
        'string' => ':attribute phải có đúng :size ký tự.',
    ],
    'string' => ':attribute phải là chuỗi ký tự.',
    'unique' => ':attribute đã được sử dụng.',
    'url' => ':attribute phải là URL hợp lệ.',
    'uuid' => ':attribute phải là UUID hợp lệ.',

    'attributes' => [],
];
