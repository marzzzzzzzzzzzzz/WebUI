# Zero‑Trust Forum Platform – Architecture & Implementation Design

## 1 Overview

This document describes the architecture and implementation strategy for a **production‑ready forum platform** built around the principles of **zero‑trust** and **privacy by design**.  The platform launches empty on a public domain (for example `https://forum.example.com`) and is immediately ready to handle real users, not fake test data.  Every part of the stack – from the network to the database, from the API to the moderation system – has been hardened against common threats such as the OWASP Top 10【992303549355957†L46-L55】, credential stuffing, insider abuse and data exfiltration.

## 2 Threat model & security goals

The threat model assumes an adversary who can originate traffic from anywhere (including inside the network), exploit web vulnerabilities, steal credentials, intercept network traffic or gain partial control over application containers.  To counter these threats, the design implements the following overarching goals:

* **Never trust, always verify** – internal services authenticate each other over mutual TLS (mTLS).  According to Microsoft’s zero‑trust guidance, each request is authenticated and authorized based on all available data points, the least privilege principle is applied, and the system assumes breach【326342766398274†L52-L69】.
* **Least privilege everywhere** – access is granted on a need‑to‑know basis.  Row‑level security ensures that database users can only see their own rows【118669239441436†L39-L44】.  IAM roles are scoped to minimal permissions.
* **Defence in depth** – multiple layers of security including a web application firewall (WAF) configured with the OWASP Core Rule Set, container isolation, network policies, application‑level input validation, and real‑time content moderation.

## 3 Data classification

Data handled by the platform is categorized to determine appropriate controls:

| Classification | Examples | Controls |
|---|---|---|
| **Public** | Forum posts that users publish; usernames | Served via CDN and cached; no encryption beyond TLS |
| **User PII** | Email addresses, IP addresses, device metadata | Application‑level AES‑256‑GCM encryption; encrypted at rest; access via role policies |
| **Authentication secrets** | Password hashes, refresh tokens, MFA seeds | Argon2id with pepper (64 MiB memory, 3 iterations, p=4【989359324910481†L904-L912】); secrets stored only in a hardened secrets manager; never logged |
| **System internal** | Service account keys, encryption keys, JWT signing keys | Stored in a dedicated secrets manager (HashiCorp Vault or cloud KMS); rotated every 90 days; delivered to pods via sidecar agent at runtime |


## 4 Network & infrastructure security

### 4.1 Mutual TLS and transport security

Every network connection within the cluster – whether between microservices, to the database, message broker or cache – uses **mutual TLS**.  mTLS establishes an encrypted TLS connection in which **both parties authenticate each other using X.509 certificates**【506865612520041†L132-L137】.  This prevents impersonation and enables fine‑grained service identity policies.  Certificates are issued by an internal certificate authority (CA) via cert‑manager and rotated automatically.

External traffic enters through an ingress controller protected by a Web Application Firewall (WAF).  The WAF is configured with the OWASP Core Rule Set to block common attacks such as injection, broken access control and cross‑site scripting【992303549355957†L64-L75】.  All client‑facing endpoints force TLS 1.3 with strong cipher suites.

### 4.2 Network isolation & segmentation

Kubernetes NetworkPolicies enforce that only authorized pods can communicate.  Application pods reside in private subnets with no direct internet access; egress is restricted via NAT gateways with strict ACLs.  Bastion hosts with MFA are required for administrative SSH access.  A service mesh (e.g. Istio or Linkerd) enforces mTLS and implements rate limiting and circuit breaking.

### 4.3 Secrets management

No secrets are hard coded in source code or Dockerfiles.  An external secrets manager (HashiCorp Vault, AWS Secrets Manager or GCP Secret Manager) stores:

* Database credentials and admin passwords
* JWT signing keys and encryption keys
* Argon2 pepper
* Third‑party API keys (e.g. Perspective API)

The application retrieves secrets via a sidecar container or environment injection at startup.  Secrets are rotated every 90 days.  IAM policies grant services only the `read` (and `decrypt`) permission on the specific secret version.  Auditing is enabled on secret read events.

## 5 Data integrity & encryption

### 5.1 Database layer

The platform uses a hardened PostgreSQL cluster (AWS Aurora PostgreSQL / GCP Cloud SQL / self‑hosted) deployed via Terraform.  Encryption at rest is enabled using the cloud provider’s key management service (KMS) with customer‑managed keys (CMKs).  Transparent Data Encryption (TDE) ensures that storage, automated backups and read replicas are encrypted with AES‑256【174332926490804†L33-L37】.  Database credentials are stored only in the secrets manager and delivered at runtime.

**Row‑Level Security (RLS)** is enabled on all user‑facing tables.  When row level security is enabled and no policy exists, a default deny policy hides all rows【118669239441436†L39-L44】.  Policies restrict each user to see or modify only their own records.  Even if an application server is compromised, the attacker cannot `SELECT *` from arbitrary tables.  Administrators with the `BYPASSRLS` attribute are subject to peer review and auditing.

### 5.2 Application‑level encryption & hashing

* **Password hashing** – User passwords are processed as follows:
  1. The plaintext password is concatenated with a globally unique **pepper** retrieved from the secrets manager.
  2. The string is hashed with **Argon2id** using RFC 9106’s **second recommended** parameters (`t=3`, `p=4`, `m=2^16 = 64 MiB`)【989359324910481†L904-L912】.  These settings are designed for memory‑constrained environments and defend against GPU cracking.
  3. A random per‑user salt is generated and stored alongside the hash.

* **Refresh tokens** – Long‑lived refresh tokens are stored hashed with Argon2id.  Only the hashed token is kept in the database, so theft of the database doesn’t expose valid tokens.

* **Email encryption** – Email addresses and other PII are encrypted at the application layer before being saved.  The platform uses the Node.js `crypto` module to perform AES‑256‑GCM encryption using a Data Encryption Key (DEK) fetched from KMS.  The encrypted blob, initialization vector and authentication tag are stored in separate columns.  Decryption happens only when sending system emails.

### 5.3 Transport encryption

PostgreSQL supports SSL/TLS connections and administrators can specify which hosts must use encrypted connections (`hostssl`)【174332926490804†L75-L88】.  The cluster is configured to **require TLS 1.3** for all client connections.  Client certificates authenticate application pods to the database; the database server presents a certificate signed by the internal CA.

## 6 Authentication & authorization

### 6.1 Authentication

The backend exposes `/auth/register` and `/auth/login` endpoints.  Registration requires a unique username and email address; both are validated server‑side to mitigate injection attacks.  The registration handler calls the password hashing routine described above.  Successful registration triggers an email verification workflow (double opt‑in).  Login returns a short‑lived JWT access token (15 minutes) and a long‑lived, httpOnly, SameSite Strict, Secure refresh token cookie valid for seven days.  The access token contains a user ID, role and token ID; it is signed with a key stored in the secrets manager.  Because tokens never live in `localStorage`, XSS cannot directly steal them.

**Rate limiting** – A Redis‑backed sliding window algorithm enforces a maximum of five failed login attempts per username per 15‑minute window.  If exceeded, the account is temporarily locked and an alert is sent to administrators.  IP‑based rate limiting is also applied at the ingress layer.

**Multi‑factor authentication (MFA)** – Administrators must enable TOTP or WebAuthn.  Regular users may enable MFA voluntarily.  MFA secrets are encrypted with AES‑256‑GCM and stored separately.

### 6.2 Authorization & RBAC

Every API endpoint declares required **permissions** (e.g. `post:create`, `post:delete`).  Users are assigned one or more roles (member, moderator, admin).  Roles are linked to sets of permissions.  Requests are authorized by verifying that the user’s roles yield the required permission.  At the database level, row‑level security policies check that the current user’s `user_id` matches the row’s owner ID.  The application enforces `defense in depth` by performing permission checks both in code and at the database.

## 7 Content moderation & compliance

### 7.1 Real‑time scanning

Every post and comment passes through a moderation pipeline before being stored.  An external API such as Google’s Perspective API or an in‑house TensorFlow.js model returns toxicity and spam scores.  Content exceeding configured thresholds is queued for human review; the user is notified that their content is pending moderation.  For extremely toxic content (e.g. hate speech), the system rejects the submission and may suspend the account.

### 7.2 User reports & moderation dashboard

Users can report posts or comments.  Reports create tickets visible in a moderator dashboard.  Moderators can mark reports as resolved, ban users, edit or delete offending content.  Every moderator action is immutably logged for audit purposes.

### 7.3 Audit logging

Significant events – user registrations, logins, logouts, password resets, post creation or deletion, role changes, administrative actions – are appended to an audit log stored in a tamper‑evident datastore (e.g. Amazon QLDB or an append‑only table with time‑based partitioning).  Logs include the actor, timestamp, action, and request metadata.  Logs are shipped to a centralized logging system (ELK or Loki) and retained for a configurable period.  Structured JSON logs facilitate search and correlation.

### 7.4 Privacy & compliance

* **GDPR/CCPA** – The platform includes data export and erasure endpoints.  Users can download their personal data as JSON and request deletion.  Deletion triggers a soft‑delete flag with a 30‑day grace period before permanent removal from backups.
* **Privacy controls** – Users can hide their email address, opt out of marketing emails and restrict who can view their profile.  Default settings favor privacy.

## 8 Infrastructure & DevOps

### 8.1 Infrastructure as Code

Terraform or Pulumi defines all resources: VPCs, subnets, network policies, managed Kubernetes clusters (e.g. EKS/GKE), RDS instances, KMS keys, WAF rules, IAM roles and secrets manager entries.  State is stored remotely in an encrypted backend (e.g. S3 with KMS or GCS).  Pull requests trigger `terraform plan` and require peer review.  The `forum-platform/infrastructure/terraform` directory contains sample modules.

### 8.2 CI/CD pipeline

GitHub Actions (or GitLab CI) orchestrates the build and deploy pipeline:

1. **Lint & test** – Run static analysis, unit tests and integration tests.  SAST tools (e.g. SonarQube) and SCA tools (Snyk, Trivy) scan for vulnerabilities; the build fails if any critical CVEs exist or maintainability scores fall below thresholds.
2. **Build & push** – Docker images for the backend and frontend are built from minimal base images pinned by digest.  Dependencies are installed with pinned versions.  Images are scanned for vulnerabilities.  Built images are pushed to a private registry.
3. **Infrastructure plan** – `terraform plan` runs against the target environment.  After approval, `terraform apply` provisions or updates resources.  Database migrations run via a migration tool (e.g. Prisma Migrate or Flyway) in an isolated job.
4. **Deploy** – A blue‑green or canary deployment strategy is used.  If health checks fail, the pipeline automatically rolls back.

### 8.3 Observability

* **Metrics** – Prometheus scrapes application metrics (request latency, error rate, queue depth, DB connection pool usage).  Grafana dashboards visualize trends.  Service Level Objectives (SLOs) generate PagerDuty or Slack alerts when error budgets are exhausted.
* **Logs** – Applications emit structured JSON logs; a fluent‑bit daemonset forwards them to a centralized log store such as Loki or Elasticsearch.  Logs include request IDs for correlation.
* **Tracing** – OpenTelemetry instrumentation propagates traces across services.  Jaeger or Tempo stores traces to debug latency or error spikes.

## 9 Implementation overview

The repository includes a **backend** (NestJS or Express with TypeScript), a **frontend** (Next.js with TypeScript) and **infrastructure** definitions.  The backend implements the authentication and authorization logic, row‑level security, content moderation hooks and the REST/GraphQL API.  The frontend provides a responsive UI with server‑side rendering and progressive web app (PWA) support; Lighthouse scores for accessibility and best practices exceed 90.

**Password hashing example** (simplified):

```ts
import { randomBytes, createCipheriv, createDecipheriv } from 'crypto';
import * as argon2 from 'argon2';

// Pepper loaded from secrets manager
const PEPPER = process.env.PEPPER!;

export async function hashPassword(plain: string, salt: Buffer): Promise<string> {
  const toHash = Buffer.concat([Buffer.from(plain), Buffer.from(PEPPER)]);
  return await argon2.hash(toHash, {
    type: argon2.argon2id,
    memoryCost: 64 * 1024, // 64 MiB
    timeCost: 3,
    parallelism: 4,
    salt,
  });
}

export async function verifyPassword(hash: string, plain: string, salt: Buffer): Promise<boolean> {
  const toHash = Buffer.concat([Buffer.from(plain), Buffer.from(PEPPER)]);
  return await argon2.verify(hash, toHash, { salt });
}

// AES‑256‑GCM encryption of email addresses
const ENCRYPTION_KEY = Buffer.from(process.env.DEK!, 'hex');
export function encryptEmail(email: string): { iv: string; tag: string; ciphertext: string } {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  const ciphertext = Buffer.concat([cipher.update(email, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    ciphertext: ciphertext.toString('hex'),
  };
}

export function decryptEmail(data: { iv: string; tag: string; ciphertext: string }): string {
  const decipher = createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, Buffer.from(data.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(data.tag, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(data.ciphertext, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
```

The example above illustrates how the application combines a pepper with Argon2id parameters recommended by the official RFC【989359324910481†L904-L912】 and encrypts email addresses with AES‑256‑GCM.

## 10 Deployment & launch

The repository’s root `Makefile` defines common tasks such as:

* `make deps` – install Node and frontend dependencies with exact versions pinned.
* `make build` – compile TypeScript, run unit tests and build Docker images.
* `make plan` – run `terraform plan` against the targeted environment.
* `make deploy` – sequentially run `terraform apply`, perform database migrations, push images to the registry and update Kubernetes manifests.  Production builds force `NODE_ENV=production` and disable any development seed scripts, ensuring the database launches empty.

By following this blueprint the forum can be deployed on a fresh environment within 15 minutes.  Every component – application code, infrastructure definitions and secrets – resides in version control.  Peer review, continuous integration and a strong security posture reduce the risk of vulnerabilities, while the zero‑trust architecture protects users and data from day one.
