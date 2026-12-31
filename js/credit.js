import { html } from "./ui.js";

// Replace with the profile address (https://www.linkedin.com/in/...) when known.
const LINKEDIN_URL = "https://www.linkedin.com/feed/foryou/";

export const credit = () => html`
  <span class="credit">
    <span class="by"><span>تصميم وتطوير: <b>م. محمد البحيري</b></span></span>
    <span class="contact">
      <a class="phone" href="tel:+201020253907" dir="ltr">
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1.1-.2 1.2.4 2.4.6 3.7.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.4c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.7.1.4 0 .8-.2 1.1z"/></svg>
        <span>01020253907</span></a>
      <a class="linkedin" href="${LINKEDIN_URL}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn: محمد البحيري (يفتح في نافذة جديدة)">
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4V21H3zM9.5 9.75h3.8v1.6h.06c.53-.95 1.83-1.9 3.76-1.9 4.02 0 4.76 2.5 4.76 5.76V21h-4v-5.1c0-1.3-.02-2.96-1.9-2.96-1.9 0-2.18 1.4-2.18 2.86V21h-4z"/></svg>
      </a>
    </span>
  </span>`;
