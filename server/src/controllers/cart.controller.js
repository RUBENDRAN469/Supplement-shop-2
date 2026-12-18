import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getUserCart,
  getUserWishlist,
  mergeGuestCartWithUserCart,
  mergeGuestWishlistWithUserWishlist,
  saveUserCartItems,
  saveUserWishlistItems,
  validateCartItems,
  validateWishlistItems,
} from '../services/cart.service.js';

export const postValidateCart = asyncHandler(async (req, res) => {
  const result = await validateCartItems(req.body.items);
  res.status(200).json(new ApiResponse(200, 'Cart validated against live catalogue', result));
});

export const postValidateWishlist = asyncHandler(async (req, res) => {
  const result = await validateWishlistItems(req.body.items);
  res.status(200).json(new ApiResponse(200, 'Wishlist synced against catalogue', result));
});

export const getAuthenticatedCart = asyncHandler(async (req, res) => {
  const result = await getUserCart(req.user.id);
  res.status(200).json(new ApiResponse(200, 'Customer cart fetched', result));
});

export const putAuthenticatedCart = asyncHandler(async (req, res) => {
  const result = await saveUserCartItems(req.user.id, req.body.items);
  res.status(200).json(new ApiResponse(200, 'Customer cart updated', result));
});

export const postSyncAuthenticatedCart = asyncHandler(async (req, res) => {
  const result = await mergeGuestCartWithUserCart(req.user.id, req.body.items);
  res.status(200).json(new ApiResponse(200, 'Guest cart merged with account cart', result));
});

export const getAuthenticatedWishlist = asyncHandler(async (req, res) => {
  const result = await getUserWishlist(req.user.id);
  res.status(200).json(new ApiResponse(200, 'Customer wishlist fetched', result));
});

export const putAuthenticatedWishlist = asyncHandler(async (req, res) => {
  const result = await saveUserWishlistItems(req.user.id, req.body.items);
  res.status(200).json(new ApiResponse(200, 'Customer wishlist updated', result));
});

export const postSyncAuthenticatedWishlist = asyncHandler(async (req, res) => {
  const result = await mergeGuestWishlistWithUserWishlist(req.user.id, req.body.items);
  res.status(200).json(new ApiResponse(200, 'Guest wishlist merged with account wishlist', result));
});
