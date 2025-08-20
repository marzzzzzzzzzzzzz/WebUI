# Frontend

This folder is reserved for the web client of the forum platform.  The recommended framework is **Next.js** (version 14 or higher) with TypeScript.  Key requirements include:

* **Server‑Side Rendering (SSR)** for the main forum pages to deliver fast initial load times and improve SEO.
* **Accessibility & performance** – Lighthouse accessibility and best practices scores should exceed 90.
* **Authentication** – Use the backend’s `/auth/login` and `/auth/register` endpoints.  Store the refresh token in a httpOnly cookie and the access token in memory (e.g. React context).  Rotate tokens automatically when access tokens expire.
* **Role‑based UI** – Hide administrative functions unless the authenticated user possesses the appropriate permissions.
* **Moderation dashboard** – Provide moderators with a queue of flagged content and user reports, with options to approve, edit, delete or ban.

The repository intentionally omits a complete Next.js implementation to focus on the security and infrastructure pieces.  Implementers should scaffold a Next.js project using `npx create-next-app@latest --typescript`, then consume the backend API documented in `docs/design.md`.