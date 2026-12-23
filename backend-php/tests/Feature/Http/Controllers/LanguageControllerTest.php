<?php

declare(strict_types=1);

it('lists the supported languages with the default first', function () {
    $this->getJson('/v1/languages')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/json')
        ->assertExactJson([
            'items' => [
                ['code' => 'vi', 'name' => 'Tiếng Việt', 'is_default' => true],
                ['code' => 'en', 'name' => 'English', 'is_default' => false],
            ],
            'next_cursor' => null,
            'has_more' => false,
        ]);
});
