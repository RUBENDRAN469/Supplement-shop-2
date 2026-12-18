import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  changeCustomerPassword,
  createCustomerAddress,
  deleteCustomerAddress,
  getCustomerProfile,
  listCustomerAddresses,
  updateCustomerAddress,
  updateCustomerProfile,
} from '../services/account.service.js';

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await getCustomerProfile(req.user.id);
  res.status(200).json(new ApiResponse(200, 'Profile fetched', { user: profile }));
});

export const patchProfile = asyncHandler(async (req, res) => {
  const updated = await updateCustomerProfile(req.user.id, req.body);
  res.status(200).json(new ApiResponse(200, 'Profile updated successfully', { user: updated }));
});

export const putPassword = asyncHandler(async (req, res) => {
  const result = await changeCustomerPassword(req.user.id, req.body, res);
  res.status(200).json(new ApiResponse(200, 'Password updated successfully', result));
});

export const getAddresses = asyncHandler(async (req, res) => {
  const addresses = await listCustomerAddresses(req.user.id);
  res.status(200).json(new ApiResponse(200, 'Addresses fetched', { addresses }));
});

export const postAddress = asyncHandler(async (req, res) => {
  const address = await createCustomerAddress(req.user.id, req.body);
  res.status(201).json(new ApiResponse(201, 'Address saved successfully', { address }));
});

export const patchAddress = asyncHandler(async (req, res) => {
  const address = await updateCustomerAddress(req.user.id, req.params.addressId, req.body);
  res.status(200).json(new ApiResponse(200, 'Address updated successfully', { address }));
});

export const removeAddress = asyncHandler(async (req, res) => {
  const result = await deleteCustomerAddress(req.user.id, req.params.addressId);
  res.status(200).json(new ApiResponse(200, 'Address deleted successfully', result));
});
