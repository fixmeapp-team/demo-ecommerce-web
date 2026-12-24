<?php

// Bearer tokens only (contracts/database.md, rule 6): no first-party cookie
// sessions, so the session options of Sanctum's own config file are left out.
return [

    // Guards to try before the bearer token. None: the default, "web", would
    // look for a session, and this API has none.
    'guard' => [],

    // Requests from these hosts would sign in with cookies.
    'stateful' => [],

    // No /sanctum/csrf-cookie route: it only serves cookie sessions.
    'routes' => false,

    // Tokens are valid until signed out. Each row's own expires_at still applies.
    'expiration' => null,

    // The contract's token format is "<id>|<plain>", with no prefix.
    'token_prefix' => '',

];
