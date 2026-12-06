<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;

/**
 * Parent of every controller. Laravel 11 removed AuthorizesRequests from its
 * own base controller; it is added back here so $this->authorize() works.
 */
abstract class BaseController
{
    use AuthorizesRequests;
}
