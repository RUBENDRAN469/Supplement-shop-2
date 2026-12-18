import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Search, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { fetchCustomerOrders } from '@/services/checkoutService';
import ProductImage from '@/components/common/ProductImage';
import Pagination from '@/components/common/Pagination';
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  Select,
  SkeletonBox,
} from '@/components/ui';
import { formatInr } from '@/utils/formatters';
import { getOrderStatusMeta, ORDER_STATUS_FILTER_OPTIONS } from '@/utils/orderStatus';

const MotionDiv = motion.div;

export default function OrdersPage() {
  const prefersReducedMotion = useReducedMotion();

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchCustomerOrders({
        search: debouncedSearch,
        status: statusFilter,
        sort: sortOrder,
        page,
        limit: 8,
      });
      setOrders(res.orders);
      setPagination(res.pagination);
    } catch (err) {
      setError(err?.message || 'Unable to load your order history.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, sortOrder, page]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setSortOrder('newest');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'My Account', to: '/account' },
          { label: 'My Orders' },
        ]}
        className="mb-4"
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="soft">Order Management</Badge>
          <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
            Order History{pagination.total > 0 ? ` (${pagination.total})` : ''}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Search by order number, filter by status, inspect payment details, or re-order items.
          </p>
        </div>

        <Button to="/shop" variant="outline" size="sm">
          Shop Supplements
        </Button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-line bg-surface-secondary p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by order number (e.g. AN-2026...) or product name"
            aria-label="Search orders"
            className="w-full rounded-xl border border-line bg-surface-primary py-2.5 pl-9 pr-9 text-sm text-ink-primary placeholder:text-ink-secondary focus:border-accent-yellow focus:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear order search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-secondary hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
          <div className="sm:w-48">
            <Select
              aria-label="Filter by order status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={ORDER_STATUS_FILTER_OPTIONS}
            />
          </div>

          <div className="sm:w-40">
            <Select
              aria-label="Sort orders"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'newest', label: 'Newest First' },
                { value: 'oldest', label: 'Oldest First' },
              ]}
            />
          </div>
        </div>
      </div>

      {error ? (
        <Alert variant="error" title="Could not load orders" className="mt-8">
          <p>{error}</p>
          <Button type="button" variant="secondary" size="sm" onClick={loadOrders} className="mt-3">
            Try Again
          </Button>
        </Alert>
      ) : loading ? (
        <div className="mt-8 space-y-4">
          <SkeletonBox className="h-36 rounded-2xl" />
          <SkeletonBox className="h-36 rounded-2xl" />
        </div>
      ) : orders.length === 0 ? (
        debouncedSearch || statusFilter !== 'all' ? (
          <EmptyState
            icon={Search}
            title="No orders matched your filter criteria."
            description="Clear the order search or status filter to see all orders."
            actionLabel="Reset Order Filters"
            onAction={handleResetFilters}
            className="mt-8"
          />
        ) : (
          <EmptyState
            icon={Package}
            title="You haven't placed any orders yet."
            description="Explore genuine whey proteins, creatine, pre-workouts, and daily essentials across trusted brands."
            actionLabel="Explore Supplements"
            actionTo="/shop"
            className="mt-8"
          />
        )
      ) : (
        <MotionDiv
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="mt-8 space-y-4"
        >
          {orders.map((order) => {
            const statusMeta = getOrderStatusMeta(order.orderStatus);
            const totalQty = (order.items || []).reduce((sum, i) => sum + Number(i.quantity || 0), 0);

            return (
              <Card key={order.orderNumber} className="p-5 transition-shadow hover:shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/account/orders/${order.orderNumber}`}
                        className="font-heading text-base font-bold text-ink-primary hover:text-[#B45309]"
                      >
                        Order #{order.orderNumber}
                      </Link>
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      <Badge variant={order.paymentStatus === 'paid' ? 'yellow' : 'neutral'}>
                        Payment: {order.paymentStatus}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary">
                      Placed on {new Date(order.createdAt).toLocaleString()} · {totalQty}{' '}
                      {totalQty === 1 ? 'unit' : 'units'}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wider text-ink-secondary">
                        Order Total
                      </p>
                      <p className="font-heading text-lg font-bold text-ink-primary">
                        {formatInr(order.pricing?.totalAmountInr)}
                      </p>
                    </div>

                    <Link
                      to={`/account/orders/${order.orderNumber}`}
                      className="rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary shadow-sm transition-colors hover:bg-[#CA9A06]"
                    >
                      View Details →
                    </Link>
                  </div>
                </div>

                {/* Purchased Items Preview */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(order.items || []).slice(0, 3).map((item) => (
                    <Link
                      key={`${order.orderNumber}-${item.sku}`}
                      to={`/products/${item.productSlug}`}
                      className="flex items-center gap-3 rounded-xl border border-line bg-surface-secondary/50 p-2.5 transition-colors hover:border-accent-yellow"
                    >
                      <div className="h-12 w-12 shrink-0">
                        <ProductImage
                          src={item.imageUrl}
                          alt={item.productName}
                          preset="thumb"
                          compact
                          tone="white"
                          width={128}
                          height={128}
                          className="p-1"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-heading text-xs font-bold text-ink-primary">
                          {item.productName}
                        </p>
                        <p className="truncate text-[11px] text-ink-secondary">
                          {item.flavour} · {item.sizeLabel} · Qty {item.quantity}
                        </p>
                      </div>
                    </Link>
                  ))}
                  {(order.items || []).length > 3 && (
                    <div className="flex items-center justify-center rounded-xl border border-dashed border-line p-2.5 text-xs font-semibold text-ink-secondary">
                      +{order.items.length - 3} more item(s)
                    </div>
                  )}
                </div>
              </Card>
            );
          })}

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => setPage(nextPage)}
          />
        </MotionDiv>
      )}
    </div>
  );
}
