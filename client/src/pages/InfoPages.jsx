import { useState } from 'react';
import { ChevronDown, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { Alert, Badge, Button, Card, Input, Textarea } from '@/components/ui';
import { cn } from '@/utils/cn';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <Badge variant="yellow">About Aurea Nutrition</Badge>
      <h1 className="mt-3 font-heading text-4xl font-bold text-ink-primary">
        Transparent Multi-Brand Sports Nutrition
      </h1>
      <p className="mt-4 text-base leading-relaxed text-ink-secondary">
        Aurea Nutrition brings together trusted international and Indian supplement brands—such as
        Optimum Nutrition, MuscleTech, Dymatize, One Science Nutrition, Myprotein, GNC, and
        Isopure—into a bright, straightforward shopping experience.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Card tone="muted" className="p-6">
          <ShieldCheck className="h-6 w-6 text-ink-primary" aria-hidden="true" />
          <h2 className="mt-3 font-heading text-lg font-bold text-ink-primary">
            Genuine Product Presentation
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            Every listing preserves original manufacturer packaging and directs customers to verify
            batch numbers, FSSAI licensing, and physical ingredient panels on delivery.
          </p>
        </Card>

        <Card tone="softYellow" className="p-6">
          <h2 className="font-heading text-lg font-bold text-ink-primary">
            Zero Unsupported Claims
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            We never fabricate ingredients, nutritional numbers, or medical claims. Product details
            remain factual and transparent across every category.
          </p>
        </Card>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <Badge variant="soft">Customer Support</Badge>
      <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
        Contact Us
      </h1>

      <div className="mt-8 grid gap-8 md:grid-cols-12">
        <div className="space-y-4 md:col-span-5">
          <Card tone="muted">
            <Mail className="h-5 w-5 text-ink-primary" aria-hidden="true" />
            <h2 className="mt-2 font-heading text-base font-bold text-ink-primary">Email Support</h2>
            <p className="mt-1 text-sm text-ink-secondary">support@aureanutrition.example</p>
          </Card>
          <Card tone="muted">
            <MapPin className="h-5 w-5 text-ink-primary" aria-hidden="true" />
            <h2 className="mt-2 font-heading text-base font-bold text-ink-primary">Dispatch Hub</h2>
            <p className="mt-1 text-sm text-ink-secondary">Bengaluru, Karnataka, India</p>
          </Card>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(true);
          }}
          className="md:col-span-7"
        >
          <Card className="space-y-4 p-6">
            <Input required label="Your Name" type="text" />
            <Input required label="Email" type="email" />
            <Textarea required label="Message" rows={4} />
            {submitted && (
              <Alert variant="info">
                Inquiry received locally. Email dispatch will connect via the backend mailer service.
              </Alert>
            )}
            <Button type="submit" size="lg">
              Send Inquiry
            </Button>
          </Card>
        </form>
      </div>
    </div>
  );
}

const FAQS = [
  {
    q: 'Are all supplement brands on this store genuine?',
    a: 'Yes. We feature established brands with original manufacturer packaging and encourage customers to verify batch codes and physical labels upon delivery.',
  },
  {
    q: 'Where can I find full ingredients and allergen information?',
    a: 'Always check the physical product label for official batch-specific ingredients, FSSAI license numbers, allergen declarations, and serving instructions.',
  },
  {
    q: 'Can I switch flavours and pack sizes on product pages?',
    a: 'Yes. Select any available flavour or size option on a product card or product details page to view its matched variant photograph and pricing.',
  },
];

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <Badge variant="soft">Help Center</Badge>
      <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
        Frequently Asked Questions
      </h1>

      <div className="mt-8 space-y-3">
        {FAQS.map((item, idx) => {
          const isOpen = idx === openIdx;
          return (
            <Card key={item.q} className="p-0">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                className="flex w-full items-center justify-between gap-4 p-5 text-left"
              >
                <span className="font-heading text-base font-bold text-ink-primary">{item.q}</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-ink-secondary transition-transform',
                    isOpen && 'rotate-180 text-ink-primary'
                  )}
                />
              </button>
              {isOpen && (
                <div className="border-t border-line px-5 py-4 text-sm text-ink-secondary">
                  {item.a}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function ShippingReturnsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <div>
        <Badge variant="soft">Fulfillment &amp; Returns</Badge>
        <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
          Shipping &amp; Returns Policy
        </h1>
      </div>

      <Card className="p-6 space-y-4 text-sm leading-relaxed text-ink-secondary">
        <h2 className="font-heading text-lg font-bold text-ink-primary">Indian Dispatch &amp; Delivery</h2>
        <p>
          Orders ship from our Bengaluru fulfillment hub across India. Exact courier fees and delivery
          timelines depend on destination PIN code and active carrier rules, which are surfaced honestly
          at checkout when configured.
        </p>

        <h2 className="font-heading text-lg font-bold text-ink-primary pt-2">Cancellation Window</h2>
        <p>
          Orders may be cancelled directly from <strong>My Orders</strong> while in Pending Payment,
          Confirmed, or Processing stages prior to carrier dispatch. For paid orders, any refund reversal
          is verified through Razorpay.
        </p>

        <h2 className="font-heading text-lg font-bold text-ink-primary pt-2">
          Returns on Delivered Supplements
        </h2>
        <p>
          Because sports nutrition products are consumable food supplements under Indian FSSAI standards,
          returns can only be requested within 7 days of delivery when original manufacturer neck seals,
          packaging integrity, and batch labels remain unopened and intact.
        </p>
      </Card>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <div>
        <Badge variant="soft">Legal &amp; Privacy</Badge>
        <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
          Privacy Policy
        </h1>
      </div>

      <Card className="p-6 space-y-4 text-sm leading-relaxed text-ink-secondary">
        <h2 className="font-heading text-lg font-bold text-ink-primary">Information We Collect</h2>
        <p>
          We collect only information necessary to manage your customer account, delivery addresses, and
          orders (name, email, Indian mobile number, and shipping address). Passwords are hashed using
          bcrypt, and card/UPI credentials are never stored on our servers.
        </p>

        <h2 className="font-heading text-lg font-bold text-ink-primary pt-2">
          Session Cookies &amp; Local Storage
        </h2>
        <p>
          Authenticated sessions rely strictly on HttpOnly, SameSite cookies and CSRF tokens. Guest bag
          items and recent product searches stored in browser local storage contain zero passwords,
          tokens, or payment details.
        </p>
      </Card>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <div>
        <Badge variant="soft">Terms of Use</Badge>
        <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
          Terms &amp; Conditions
        </h1>
      </div>

      <Card className="p-6 space-y-4 text-sm leading-relaxed text-ink-secondary">
        <h2 className="font-heading text-lg font-bold text-ink-primary">Product Information &amp; FSSAI Notice</h2>
        <p>
          All sports supplements and health products are sold for general nutritional supplementation by
          adults. Always examine physical manufacturer labels for ingredients, allergen declarations,
          FSSAI registration numbers, and usage instructions before consumption.
        </p>

        <h2 className="font-heading text-lg font-bold text-ink-primary pt-2">Pricing &amp; Orders</h2>
        <p>
          Product pricing, variant availability, and discounts are verified server-side at checkout.
          Orders are confirmed only after backend payment gateway signature verification.
        </p>
      </Card>
    </div>
  );
}
