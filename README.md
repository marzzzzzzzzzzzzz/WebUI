# Forum Platform Monorepo

This monorepo contains the source code and infrastructure definitions for a **zero‑trust forum platform**.  It is designed from the ground up to launch an empty, production‑ready discussion board on a public domain (for example `https://forum.example.com`) while enforcing **zero‑trust** and **privacy by design** principles.

Key high‑level features include:

* **Zero‑trust architecture** – all communication within the platform uses mutual TLS (mTLS) to authenticate both ends of each connection.  The overall security strategy follows the “never trust, always verify” mindset【326342766398274†L52-L69】.
* **Encryption everywhere** – secrets are never hard coded.  All application‑level secrets (database passwords, JWT signing keys, encryption peppers, etc.) are fetched from an external secrets manager at runtime.  User data is encrypted both at rest (transparent data encryption via the cloud provider) and in transit (TLS 1.3 enforced).  Sensitive fields such as email addresses are encrypted at the application layer using AES‑256‑GCM【174332926490804†L75-L88】.
* **Hardened authentication** – users authenticate via short‑lived access tokens and long‑lived refresh tokens stored in `httpOnly`/`SameSite=Strict` cookies.  Passwords are hashed with Argon2id using RFC 9106‑recommended parameters of `t=3`, `p=4` and `m=64 MiB` (64 MiB memory cost)【989359324910481†L904-L912】.  A per‑deployment pepper is added to the password before hashing.  Optional multi‑factor authentication (TOTP/WebAuthn) is supported.
* **Row‑level security** – PostgreSQL row security policies are enabled so that every query is constrained by the owner’s identity.  When row security is enabled, if no policy exists a default deny policy is used and no rows are visible【118669239441436†L39-L44】.  Policies ensure that a breached application account cannot exfiltrate all data.
* **Content moderation** – all user generated content is scored via a third‑party API (e.g. Perspective API) for toxicity, spam and hate speech.  Content exceeding configured thresholds is quarantined for human review.  An immutable audit log captures all significant actions for forensic analysis.
* **Infrastructure as code** – Terraform modules define networks, databases, Kubernetes clusters, and IAM roles.  Running `make deploy` performs a complete, one‑command deployment.  Production deployments always use blue‑green or canary strategies with automatic rollback.

This document provides a high‑level overview of the repository.  See `docs/design.md` for a detailed architecture discussion.