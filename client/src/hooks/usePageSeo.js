import { useEffect } from 'react';
import { clientEnv } from '@/config/env';

function upsertMeta(attrName, attrValue, content) {
  if (!content || typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function usePageSeo({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  ogImage,
  jsonLd = null,
}) {
  const fullTitle = title ? `${title} | ${clientEnv.appName}` : clientEnv.appName;
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    document.title = fullTitle;

    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
    }

    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:type', ogType);

    const origin =
      clientEnv.appUrl || (typeof window !== 'undefined' ? window.location.origin : '');
    const resolvedPath =
      canonicalPath || (typeof window !== 'undefined' ? window.location.pathname : '/');
    const canonicalUrl = origin ? `${origin.replace(/\/$/, '')}${resolvedPath}` : '';

    if (canonicalUrl) {
      upsertMeta('property', 'og:url', canonicalUrl);
      let link = document.head.querySelector('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', canonicalUrl);
    }

    if (ogImage) {
      upsertMeta('property', 'og:image', ogImage);
    }

    let ldScript = null;
    if (serializedJsonLd) {
      ldScript = document.createElement('script');
      ldScript.type = 'application/ld+json';
      ldScript.id = 'aurea-structured-data';
      ldScript.text = serializedJsonLd;
      const prev = document.head.querySelector('#aurea-structured-data');
      if (prev) prev.remove();
      document.head.appendChild(ldScript);
    }

    return () => {
      if (ldScript && ldScript.parentNode) {
        ldScript.parentNode.removeChild(ldScript);
      }
    };
  }, [fullTitle, description, canonicalPath, ogType, ogImage, serializedJsonLd]);
}
