'use client';
import { useEffect, useRef } from 'react';

// Runs the page's original scripts once, in order, as real global scripts:
// the markup's onclick="..." handlers call the functions they declare, and an
// external script (proj4 on fiber-check) must finish loading before the next one runs.
export default function RunScripts({ scripts }) {
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      for (const { attrs, code } of scripts) {
        const el = document.createElement('script');
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        if (attrs.src) {
          await new Promise((done) => { el.onload = el.onerror = done; document.body.appendChild(el); });
        } else {
          el.text = code;
          document.body.appendChild(el);
        }
      }
    })();
  }, [scripts]);
  return null;
}
