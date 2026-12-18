import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  createSavedAddress,
  deleteSavedAddress,
  fetchSavedAddresses,
  updateSavedAddress,
} from '@/services/authService';
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  SkeletonBox,
} from '@/components/ui';

const MotionDiv = motion.div;

const INITIAL_FORM = {
  label: 'Home',
  fullName: '',
  phone: '',
  street: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
  isDefault: false,
};

export default function AddressesPage() {
  const prefersReducedMotion = useReducedMotion();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAddresses = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchSavedAddresses();
      setAddresses(list);
    } catch (err) {
      setError(err?.message || 'Unable to load saved addresses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  const openCreateForm = () => {
    setEditingId(null);
    setForm({ ...INITIAL_FORM, isDefault: addresses.length === 0 });
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (addr) => {
    setEditingId(addr._id);
    setForm({
      label: addr.label || 'Home',
      fullName: addr.fullName || '',
      phone: addr.phone || '',
      street: addr.street || '',
      landmark: addr.landmark || '',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || '',
      isDefault: Boolean(addr.isDefault),
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingId) {
        await updateSavedAddress(editingId, form);
        setFeedback({ type: 'success', message: 'Delivery address updated.' });
      } else {
        await createSavedAddress(form);
        setFeedback({ type: 'success', message: 'New delivery address saved.' });
      }
      setFormOpen(false);
      await loadAddresses();
    } catch (err) {
      const firstIssue = err?.errors?.[0]?.message;
      setFormError(firstIssue || err?.message || 'Could not save address.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addr) => {
    if (!addr?._id || addr.isDefault) return;
    setFeedback(null);
    try {
      await updateSavedAddress(addr._id, {
        label: addr.label || 'Home',
        fullName: addr.fullName,
        phone: addr.phone,
        street: addr.street,
        landmark: addr.landmark || '',
        city: addr.city,
        state: addr.state,
        pincode: addr.pincode,
        isDefault: true,
      });
      setFeedback({ type: 'success', message: 'Default shipping address updated.' });
      await loadAddresses();
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to set default address.' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteSavedAddress(deleteTarget._id);
      setDeleteTarget(null);
      setFeedback({ type: 'success', message: 'Address removed from your account.' });
      await loadAddresses();
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to delete address.' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'My Account', to: '/account' },
          { label: 'My Addresses' },
        ]}
        className="mb-4"
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="soft">Saved Addresses</Badge>
          <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
            My Delivery Addresses
          </h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Manage verified Indian shipping addresses for faster checkout.
          </p>
        </div>

        <Button type="button" variant="primary" size="md" onClick={openCreateForm}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add New Address
        </Button>
      </div>

      {feedback && (
        <Alert variant={feedback.type} className="mt-6">
          {feedback.message}
        </Alert>
      )}

      {error ? (
        <Alert variant="error" title="Could not load addresses" className="mt-6">
          <p>{error}</p>
          <Button type="button" variant="secondary" size="sm" onClick={loadAddresses} className="mt-3">
            Try Again
          </Button>
        </Alert>
      ) : loading ? (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <SkeletonBox className="h-44 rounded-2xl" />
          <SkeletonBox className="h-44 rounded-2xl" />
        </div>
      ) : addresses.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No saved delivery addresses yet."
          description="Add a shipping address with a 6-digit Indian PIN code to speed up checkout."
          actionLabel="Add Address"
          onAction={openCreateForm}
          className="mt-8"
        />
      ) : (
        <MotionDiv
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="mt-8 grid gap-5 md:grid-cols-2"
        >
          {addresses.map((addr) => (
            <Card key={addr._id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">{addr.label || 'Home'}</Badge>
                    {addr.isDefault && (
                      <Badge variant="yellow">
                        <Check className="mr-1 h-3 w-3" aria-hidden="true" />
                        Default
                      </Badge>
                    )}
                  </div>
                </div>

                <p className="mt-3 font-heading text-base font-bold text-ink-primary">
                  {addr.fullName}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                  {addr.street}
                  {addr.landmark ? `, ${addr.landmark}` : ''}
                  <br />
                  {addr.city}, {addr.state} — {addr.pincode}
                  <br />
                  {addr.country || 'India'}
                </p>
                <p className="mt-2 text-xs font-semibold text-ink-primary">
                  Mobile: +91 {addr.phone}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEditForm(addr)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                {!addr.isDefault && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleSetDefault(addr)}
                  >
                    Set Default
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleteTarget(addr)}
                  className="text-red-700 hover:bg-red-50 hover:text-red-800"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </MotionDiv>
      )}

      <div className="mt-8">
        <Link to="/account" className="text-xs font-bold text-ink-primary underline">
          ← Back to My Account
        </Link>
      </div>

      {/* Add/Edit Address Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Delivery Address' : 'Add Delivery Address'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {['Home', 'Work', 'Other'].map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setForm((p) => ({ ...p, label: lbl }))}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  form.label === lbl
                    ? 'border-accent-yellow bg-accent-yellow text-ink-primary'
                    : 'border-line bg-surface-secondary text-ink-secondary hover:border-ink-primary'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              required
              label="Full Name"
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
            />
            <Input
              required
              label="10-Digit Mobile"
              type="tel"
              pattern="[6-9][0-9]{9}"
              placeholder="9876543210"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>

          <Input
            required
            label="Street / House / Apartment"
            type="text"
            value={form.street}
            onChange={(e) => setForm((p) => ({ ...p, street: e.target.value }))}
          />

          <Input
            label="Landmark (Optional)"
            type="text"
            value={form.landmark}
            onChange={(e) => setForm((p) => ({ ...p, landmark: e.target.value }))}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              required
              label="City"
              type="text"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            />
            <Input
              required
              label="State"
              type="text"
              value={form.state}
              onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
            />
            <Input
              required
              label="PIN Code"
              type="text"
              pattern="[0-9]{6}"
              placeholder="560001"
              value={form.pincode}
              onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-ink-primary">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
              className="h-4 w-4 rounded border-line accent-accent-yellow"
            />
            Set as default shipping address
          </label>

          {formError && <Alert variant="error">{formError}</Alert>}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Address' : 'Save Address'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Saved Address?"
        maxWidthClass="max-w-md"
      >
        <p className="mt-3 text-sm text-ink-secondary">
          Are you sure you want to remove the address for{' '}
          <strong className="text-ink-primary">{deleteTarget?.fullName}</strong> ({deleteTarget?.pincode})?
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={deleting}
            onClick={handleDelete}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            {deleting ? 'Deleting...' : 'Delete Address'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
