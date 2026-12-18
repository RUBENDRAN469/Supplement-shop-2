const ANNOUNCEMENT_MESSAGES = [
  'WELCOME TO OUR SUPPLEMENT STORE',
  'GENUINE SUPPLEMENTS FROM TRUSTED BRANDS',
  'PAN INDIA DELIVERY AVAILABLE',
  'SECURE ONLINE PAYMENTS',
  'EXPLORE YOUR FAVOURITE SUPPLEMENT BRANDS',
  'SPECIAL OFFERS ON SELECTED PRODUCTS',
  'QUALITY PRODUCTS. TRUSTED BRANDS.',
];

// Repeat twice per half-track so each seamless 50% loop spans past ultrawide viewports with zero gap
const SEQUENCE_ITEMS = [...ANNOUNCEMENT_MESSAGES, ...ANNOUNCEMENT_MESSAGES];

function MarqueeSequence({ isDuplicate = false }) {
  return (
    <div
      className={`aurea-marquee-group flex shrink-0 items-center ${isDuplicate ? 'aurea-marquee-dup' : ''}`}
      aria-hidden={isDuplicate ? 'true' : undefined}
    >
      {SEQUENCE_ITEMS.map((message, idx) => (
        <span
          key={`${isDuplicate ? 'dup' : 'pri'}-${idx}`}
          className={`inline-flex shrink-0 items-center whitespace-nowrap ${
            !isDuplicate && idx >= ANNOUNCEMENT_MESSAGES.length ? 'aurea-marquee-dup' : ''
          }`}
          aria-hidden={!isDuplicate && idx >= ANNOUNCEMENT_MESSAGES.length ? 'true' : undefined}
        >
          <span className="px-4 sm:px-6 text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-white">
            {message}
          </span>
          <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-white/30" />
        </span>
      ))}
    </div>
  );
}

export default function AnnouncementMarquee() {
  return (
    <div
      role="region"
      aria-label="Store announcements"
      className="aurea-marquee w-full overflow-hidden border-t border-white/10 bg-[#111827] text-white"
    >
      <div className="aurea-marquee-track flex h-10 w-max items-center">
        <MarqueeSequence />
        <MarqueeSequence isDuplicate />
      </div>
    </div>
  );
}
