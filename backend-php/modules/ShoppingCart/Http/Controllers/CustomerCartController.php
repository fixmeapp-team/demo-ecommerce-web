<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CurrentMarket;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\Response;
use Modules\ShoppingCart\Actions\AddCartItem;
use Modules\ShoppingCart\Actions\ChangeCartItemQuantity;
use Modules\ShoppingCart\Actions\EmptyCart;
use Modules\ShoppingCart\Actions\RemoveCartItem;
use Modules\ShoppingCart\Http\Requests\AddCartItemRequest;
use Modules\ShoppingCart\Http\Requests\ChangeCartItemRequest;
use Modules\ShoppingCart\Http\Resources\CustomerCartResource;
use Modules\ShoppingCart\Models\CustomerCart;
use Modules\UserAccount\Models\UserAccount;

/**
 * /v1/me/cart: the signed-in user's own cart. Item changes answer with the
 * whole cart, so clients need no second request.
 */
final class CustomerCartController extends BaseController
{
    public function __construct(private readonly CurrentMarket $currentMarket) {}

    public function showCart(#[CurrentUser] UserAccount $currentUser): CustomerCartResource
    {
        return new CustomerCartResource(CustomerCart::findForUser($currentUser->id, $this->currentMarket->read()));
    }

    public function emptyCart(#[CurrentUser] UserAccount $currentUser, EmptyCart $emptyCart): Response
    {
        $emptyCart->execute($currentUser->id);

        return response()->noContent();
    }

    public function addItem(AddCartItemRequest $addRequest, #[CurrentUser] UserAccount $currentUser, AddCartItem $addCartItem): CustomerCartResource
    {
        $addCartItem->execute($currentUser->id, $this->currentMarket->read(), $addRequest->validated('product_id'), $addRequest->validated('quantity', 1));

        return $this->showCart($currentUser);
    }

    public function changeItem(
        ChangeCartItemRequest $changeRequest,
        #[CurrentUser] UserAccount $currentUser,
        ChangeCartItemQuantity $changeCartItemQuantity,
        string $cartItemId,
    ): CustomerCartResource {
        $changeCartItemQuantity->execute($currentUser->id, $cartItemId, $changeRequest->validated('quantity'));

        return $this->showCart($currentUser);
    }

    public function removeItem(#[CurrentUser] UserAccount $currentUser, RemoveCartItem $removeCartItem, string $cartItemId): CustomerCartResource
    {
        $removeCartItem->execute($currentUser->id, $cartItemId);

        return $this->showCart($currentUser);
    }
}
