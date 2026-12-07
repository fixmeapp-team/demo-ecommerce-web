<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Parent of every form request. Requests only validate input: who may do
 * what is checked by Policies in the controllers, so authorize() allows all.
 * Validation errors are rendered as problem details by ProblemDetailRenderer.
 */
abstract class BaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }
}
