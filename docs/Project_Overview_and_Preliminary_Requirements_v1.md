# PROJECT OVERVIEW AND PRELIMINARY DEVELOPMENT REQUIREMENTS
## Multi-Content Discovery, Promotion, and Referral Platform

**Version:** 1.0 — 16 December 2026  
**Reference application:** Capital Pro  
**Status:** Preliminary — pending project-owner confirmation

This revised document consolidates the original uploaded project overview with later observations and clarifications. It is a working requirements document, not a formally approved SRS.

## 1. Introduction
The proposed project is a new mobile platform for discovering and promoting multiple types of digital content. It includes a mobile app, web admin dashboard, backend APIs, database, media handling, and agreed analytics/integrations.

## 2. Reference application
Capital Pro is a functional reference, not a system to copy exactly. Observed areas include Home, Search, Category, Play, Saved, and advertisements.

### Launch experience
Capital Pro first shows a percentage-counting/loading stage, then an Ethio Arena promotional card. **Open** redirects to Ethio Arena; **Capital Pro Continue to app** opens the main app. Keep an Ethio Arena-style interstitial in the initial proposal, but make its content, destination, frequency, and active state configurable. Owner confirmation is required.

### Main interface and categories
- Home: content feed with thumbnails, titles, descriptions/excerpts, and publication information.
- Search: find content.
- Category: browse content sections.
- Play: observed SMS-related screen with short code and an OK message; purpose unknown, so do not implement until clarified.
- Saved: observed behavior was unclear and did not demonstrate bookmarking; do not assume saved-item functionality.
- Ads: observed in-feed and bottom banner placements.

Categories confirmed for the proposed new app: **Apps, Videos, Free Airdrops, World, Entertainment, and Technology**.

## 3. Purpose and workflow
Authorized content managers prepare posts with titles, descriptions, categories, media, and relevant external actions. They publish through the admin dashboard. Visitors browse/search, open details, and use actions such as Download, Watch, Visit, or Read more. Approved interactions can be recorded for analytics.

The described existing business process involves content managers publishing application links and receiving payment from the owner, while the owner may earn from promotion. The exact revenue arrangement is unverified. Clicks must not be treated as confirmed installs or payable events without provider evidence.

## 4. Roles
- **Public visitor:** browse, search, explore categories, open posts, follow external actions. No public login is planned for the initial release.
- **Administrator/owner:** manage platform, accounts, roles, content, promotions, settings, and analytics.
- **Content manager:** create and update posts, media, categories, and destination links according to permissions.
- **Advertiser/content provider:** may provide promotional material or campaigns; platform account requirement is undecided.

## 5. Development scope
### Mobile app
- Loading and configurable Ethio Arena-style promotional interstitial with Open and Continue actions.
- Home feed and featured/promoted posts.
- Six confirmed categories.
- Search and post details.
- App download destinations.
- Video posts, with hosting/embedding method pending.
- Airdrop and other posts with configurable external actions.
- Ads/promotional placements if approved.
- Related/suggested content and graceful error handling.

Saved/bookmark behavior and the Play/SMS feature are not confirmed requirements.

### Admin dashboard
- Secure admin login.
- Dashboard overview.
- Create, edit, preview, draft, publish, unpublish, archive, and delete posts.
- Manage content types, categories, media, links, launch promotions, ad placements, administrators, roles, and reports as approved.

### Backend and database
- REST APIs for mobile and admin clients.
- Admin authentication and role-based authorization.
- Feed, category, search, detail, related-content, post management, media, link, promotion, and analytics services.
- PostgreSQL persistence and approved interaction tracking.

## 6. Preliminary functional requirements
1. Authorized administrators can authenticate.
2. Administrative roles and permissions are enforced.
3. Managers can create, edit, preview, publish, unpublish, and archive posts.
4. The system supports Apps, Videos, Free Airdrops, World, Entertainment, and Technology.
5. Posts support title, description, content type, category, media, publication status, and external action where applicable.
6. Visitors can browse, search, view details, and open related content.
7. The system supports external destinations, including app download links.
8. The launch interstitial is configurable and supports Open and Continue actions.
9. Approved post views and outbound clicks can be recorded.
10. The dashboard provides basic content and interaction analytics.
11. Advertising integrations are included only if confirmed.

## 7. Non-functional requirements
Security, performance, usability, maintainability, reliability, and privacy should guide implementation. The app should not be blocked if an ad or promotional provider fails. Collect only necessary analytics data and define retention and disclosures.

## 8. Proposed technology stack
| Component | Proposed technology |
|---|---|
| Mobile | Flutter |
| Admin dashboard | React.js |
| Backend | Node.js + Express.js |
| Database | PostgreSQL |
| Media | Cloudinary or equivalent |
| API | REST |
| Admin auth | Secure token/session approach with RBAC |
| Version control | Git + GitHub |

These are proposals, not approved decisions.

## 9. Preliminary architecture
Flutter mobile app and React dashboard communicate with a centralized Node.js/Express API. The backend uses PostgreSQL and integrates with media storage, and—if approved—advertising and analytics providers. Launch promotion content should be configurable through the backend rather than hard-coded.

## 10. Preliminary data model
Candidate entities: `admin_users`, `roles`, `permissions`, `admin_user_roles`, `content_types`, `categories`, `posts`, `post_media`, `post_links`, `launch_promotions`, optional `ad_placements`/`ad_events`, `interaction_events`, and optional `audit_logs`. Public user accounts and saved-item tables are not assumed for the initial release.

## 11. Analytics and monetization
Keep distinct:
- Post views
- Outbound-link clicks
- Ad impressions
- Ad clicks
- Attributed installs
- Verified/reportable revenue

Possible models include CPC, CPI, CPM, direct campaign fees, and referrals. Confirm the actual provider and commercial model. Do not infer installs or revenue from clicks.

## 12. Development phases
1. Requirements and stakeholder confirmation — approved SRS.
2. System design — architecture, ERD, schema plan, APIs, mobile/admin wireframes.
3. Backend and database.
4. Admin dashboard.
5. Mobile application.
6. Testing and quality assurance.
7. Deployment and handover.

## 13. Questions for the owner
- Android only or Android and iOS?
- How often should the launch promotion appear?
- Should the Ethio Arena-style promotion be managed in the dashboard?
- Are all six categories included at launch? Can managers add categories?
- Are videos embedded or uploaded/hosted?
- What is the Play/SMS feature?
- What should Saved do?
- What admin roles and permissions are needed?
- Which advertising/referral provider and revenue model apply?
- Which metrics are required?
- Who pays hosting and third-party costs?
- Who owns source code and IP?
- Who handles app-store publication and post-launch maintenance?
- What are the budget, deadline, payment milestones, and acceptance criteria?

## 14. Developer responsibilities and boundaries
The development scope may include requirements, design, mobile, backend, dashboard, database, integrations, testing, deployment support, documentation, and handover. Ongoing content entry, campaign operation, advertising account management, hosting administration, customer support, and long-term maintenance should be explicitly assigned and compensated separately unless agreed otherwise.

## 15. Assumptions and exclusions
| Area | Current treatment |
|---|---|
| Public login | Not planned for initial release |
| Admin login | Required |
| Content categories | Six categories listed above |
| Launch promotion | Keep Ethio Arena-style interstitial for now; configurable |
| Play/SMS | Unknown; excluded pending clarification |
| Saved | Unclear; bookmarking not assumed |
| Advertising provider | Not selected |
| Revenue | Not defined |
| Install tracking | Requires provider/attribution support |
| Video hosting | Undecided |
| Mobile platform | Flutter proposed; Android/iOS scope pending |

## 16. Conclusion
The project is currently understood as a multi-content discovery and promotion platform inspired by Capital Pro. This revised overview preserves the original complete development scope and business context while incorporating later clarifications and identifying unresolved behavior. Review it with the owner, agree the scope baseline, and then finalize the SRS, ERD, schema, API contract, and implementation plan.
