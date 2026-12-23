<?php

declare(strict_types=1);

// Routing set up in bootstrap/app.php, which has no class of its own: the
// built-in /up check, the /v1 prefix for routes/api.php, and what is not served.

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

describe('GET /up (liveness)', function () {
    it('answers 200 while the app is running', function () {
        $this->get('/up')->assertOk();
    });

    it('answers HEAD requests', function () {
        $this->call('HEAD', '/up')->assertOk();
    });
});
