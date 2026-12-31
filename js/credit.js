import { html } from "./ui.js";

// Replace with the profile address (https://www.linkedin.com/in/...) when known.
const LINKEDIN_URL = "https://www.linkedin.com/feed/foryou/";

export const credit = () => html`
  <span class="credit">
    <span class="by">
      <span>تصميم وتطوير: م. محمد البحيري</span>
      <a class="phone" href="tel:+201020253907" dir="ltr">01020253907</a>
    </span>
    <a class="linkedin" href="${LINKEDIN_URL}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn: محمد البحيري (يفتح في نافذة جديدة)">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4V21H3zM9.5 9.75h3.8v1.6h.06c.53-.95 1.83-1.9 3.76-1.9 4.02 0 4.76 2.5 4.76 5.76V21h-4v-5.1c0-1.3-.02-2.96-1.9-2.96-1.9 0-2.18 1.4-2.18 2.86V21h-4z"/></svg>
    </a>
  </span>`;
