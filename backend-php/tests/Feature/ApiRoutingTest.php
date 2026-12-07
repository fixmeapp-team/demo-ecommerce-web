<?php

it('answers unknown /v1 paths with a problem details 404', function () {
    $this->getJson('/v1/does-not-exist')
        ->assertNotFound()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('code', 'not_found');
});

it('does not serve the default /api prefix', function () {
    $this->getJson('/api/user')->assertNotFound();
});

it('does not serve web pages', function () {
    $this->get('/')->assertNotFound();
});
