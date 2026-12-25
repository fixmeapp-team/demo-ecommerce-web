<?php

declare(strict_types=1);

/*
| Text of problem details (contracts/openapi.yaml, "ProblemDetail"). Keys under
| "titles" are the stable error codes. A code with no title here falls back to
| its words ("invalid_state" becomes "Invalid state").
*/
return [
    'titles' => [
        'account_blocked' => 'This account is blocked',
        'already_taken' => 'Already taken',
        'bad_request' => 'Invalid request',
        'forbidden' => 'You are not allowed to do this',
        'idempotency_key_reused' => 'This key was already used for another request',
        'internal_error' => 'Something went wrong',
        'invalid_credentials' => 'Wrong username, email or password',
        'invalid_cursor' => 'This page link is no longer valid',
        'invalid_query' => 'Invalid query parameter',
        'invalid_state' => 'This action is not allowed now',
        'method_not_allowed' => 'This method is not allowed here',
        'not_found' => 'Not found',
        'out_of_stock' => 'Some items cannot be ordered',
        'names_missing' => 'Some names are missing',
        'password_confirmation_required' => 'Enter your password again',
        'payment_failed' => 'The payment was declined',
        'rate_limited' => 'Too many attempts',
        'second_step_required' => 'Enter the code from your authenticator app',
        'service_unavailable' => 'Service unavailable',
        'unauthenticated' => 'Sign in to continue',
        'validation_failed' => 'Some fields are invalid',
    ],
    'account_blocked' => 'An admin has blocked this account. Contact the shop if you think this is a mistake.',
    'invalid_field_count' => ':count field is invalid|:count fields are invalid',
    'failed_health_check_count' => ':count health check failed|:count health checks failed',
    'invalid_cursor' => 'Start again from the first page.',
    'category_in_use' => 'The category still has products or child categories.',
    'idempotency_key_invalid' => 'Idempotency-Key must be 1 to 255 plain characters.',
    'idempotency_key_required' => 'Send an Idempotency-Key header with a new value for each order.',
    'json_not_object' => 'The request body must be a JSON object.',
    'json_expected' => 'Send the request body as JSON, with Content-Type: application/json.',
    'malformed_json' => 'The request body is not valid JSON.',
    'field_errors' => [
        'invalid_code' => 'The code is wrong or was already used. Wait for the next one.',
        'invalid_recovery_code' => 'The recovery code is wrong or was already used.',
        'invalid_phone' => 'The :attribute must be a phone number in international format, such as +84901234567.',
        'missing_default_language' => 'The :attribute needs a text in the default language of the shop.',
        'not_supported' => 'The :attribute must be one of: :values.',
        'out_of_stock' => 'This product is out of stock.',
        'empty_cart' => 'Your cart is empty.',
        'not_available' => 'This product is no longer available.',
        'low_stock' => 'Only :count left in stock.',
        'too_many_items' => 'A cart can hold at most :max different products.',
        'too_deep' => 'Categories can only be one level deep.',
        'too_long' => 'The :attribute must not be longer than :max bytes. Accented letters take 2 or 3 bytes.',
        'wrong_password' => 'The password is wrong.',
    ],
    'names_missing' => [
        'detail' => 'Every name that shoppers see must exist in the default language. Add the missing ones first.',
        'products' => '{1} 1 active product has no :language name.|[2,*] :count active products have no :language name.',
        'categories' => '{1} 1 category has no :language name.|[2,*] :count categories have no :language name.',
    ],
    'language_names' => ['vi' => 'Vietnamese', 'en' => 'English'],
    'user_state' => [
        'own_account' => 'You cannot block your own account.',
        'already_blocked' => 'The user is already blocked.',
        'not_blocked' => 'The user is not blocked.',
        'own_admin_role' => 'You cannot remove your own admin role.',
    ],
    'order_state' => [
        'current' => [
            'pending_payment' => 'The order is not paid yet.',
            'paid' => 'The order is already paid.',
            'shipped' => 'The order is already shipped.',
            'delivered' => 'The order is already delivered.',
            'canceled' => 'The order is already canceled.',
        ],
        'not_shipped' => 'The order is not shipped yet.',
        'target' => [
            'paid' => 'This order cannot be paid now',
            'shipped' => 'This order cannot be shipped now',
            'delivered' => 'This order cannot be delivered now',
            'canceled' => 'This order cannot be canceled now',
        ],
    ],
    'list_query' => [
        'invalid_cursor_format' => 'The cursor is not valid.',
        'invalid_value' => 'The value of :field is not valid.',
        'limit_out_of_range' => 'limit must be a whole number from :min to :max.',
        'not_filterable' => 'Cannot filter by :field',
        'not_includable' => 'Cannot include :field',
        'not_sortable' => 'Cannot sort by :field',
        'repeated_sort_field' => 'Sort by :field only once.',
        'search_too_long' => 'q must be from 1 to :max characters.',
        'unknown_parameter' => 'Unknown parameter :field',
    ],
];
