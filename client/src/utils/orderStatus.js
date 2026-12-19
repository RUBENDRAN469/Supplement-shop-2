const ORDER_STATUS_META = {
  pending_payment: { label: 'Placed / Pending Payment', variant: 'neutral' },
  confirmed: { label: 'Confirmed', variant: 'yellow' },
  processing: { label: 'Processing', variant: 'soft' },
  packed: { label: 'Packed', variant: 'soft' },
  shipped: { label: 'Shipped', variant: 'soft' },
  out_for_delivery: { label: 'Out for Delivery', variant: 'yellow' },
  delivered: { label: 'Delivered', variant: 'yellow' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
  return_requested: { label: 'Return Requested', variant: 'soft' },
  return_approved: { label: 'Return Approved', variant: 'yellow' },
  return_rejected: { label: 'Return Rejected', variant: 'neutral' },
  returned: { label: 'Returned', variant: 'neutral' },
};

export function getOrderStatusMeta(status) {
  return ORDER_STATUS_META[status] || { label: String(status || 'Unknown'), variant: 'neutral' };
}

export const ORDER_STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All Order Statuses' },
  { value: 'pending_payment', label: 'Pending Payment' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'processing', label: 'Processing' },
  { value: 'packed', label: 'Packed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'return_requested', label: 'Return Requested' },
  { value: 'return_approved', label: 'Return Approved' },
  { value: 'return_rejected', label: 'Return Rejected' },
  { value: 'returned', label: 'Returned' },
];
