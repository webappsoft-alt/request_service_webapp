# Kitchen & Bathroom Remodeling Design Platform
## Implementation Plan and Engineering Guide

**Status:** Planning document  
**Basis:** Client's *Kitchen & Bathroom Remodeling Design Platform — Feature Guide for Client Review*  
**Purpose:** Define a practical, phased implementation plan for the design platform while preserving its independent identity and integrating it into the parent application.

---

## 1. Product Vision

Build a browser-based kitchen and bathroom remodeling platform for project teams and customers. It should support room setup, 2D planning, editable 3D visualization, cabinet and material selection, estimating, proposals, revisions, customer approvals, and operational workflows.

The platform must connect the design model to measurements, quantities, product data, and pricing. A design change should update dependent outputs where applicable, rather than leaving the drawing, bill of materials, and estimate inconsistent.

The client guide lists 48 capabilities. This plan groups them into deliverable phases so the team can establish a reliable foundation before implementing advanced design-engineering features.

## 2. Non-Negotiable Integration and Identity Rule

This platform will live **inside the parent project/repository**, but it must operate as a **separate product module with its own identity and boundaries**.

### 2.1 Independent module, shared parent design system

- Treat the design platform as a self-contained module with its own routes, feature folders, state, domain models, and internal services.
- Do not make its frontend visually independent from the parent application.
- Reuse the parent's existing design system exactly: theme, color tokens, typography, font families and weights, spacing, component styles, buttons, inputs, cards, dialogs, tables, navigation conventions, icons, and responsive behavior.
- Do not introduce a second font, separate color palette, parallel component library, or module-specific global CSS reset.
- Prefer existing parent UI components and tokens. If a required component does not exist, add it through the parent's established component system rather than creating an inconsistent one-off.
- Scope module-specific CSS to its own root/container. Avoid global selectors that can alter parent pages.
- Match the parent application's loading, error, empty, disabled, validation, accessibility, and responsive patterns.
- The module may have its own information architecture and workflows, but it must look and feel native to the parent application.

### 2.2 API integration without frontend coupling

- The module may communicate with the parent system through documented APIs and webhooks.
- Do not directly import parent frontend pages, parent feature state, or parent-specific UI internals as a substitute for an API contract.
- Keep integration adapters behind a module service layer. Design-domain logic should not depend directly on parent CRM implementation details.
- Use stable identifiers for customers, CRM projects, users, and estimates; do not duplicate parent records unnecessarily.
- Define API contracts, authentication, authorization, validation, error formats, retries, and synchronization rules before integration work.
- If embedded in a parent page, mount the module through a clear route or workspace boundary. If opened through a secure link, validate access server-side.
- Do not assume that “separate identity” means a separate deployment, database, authentication system, or brand. Those are architectural decisions to confirm with the client.

**Acceptance rule:** A user should recognize the module as part of the parent product visually, while developers can understand, test, and evolve it as a bounded feature area.

## 3. Scope and Feature Map

The 48 client-guide features are grouped below. The grouping is an implementation proposal; it does not imply that the client has approved phase boundaries.

| Domain | Client guide features |
|---|---|
| CRM and project context | 1–3, 30, 40–41, 46–48 |
| Room planning and design editor | 4–10, 16–22, 34–35 |
| Product catalog and reusable assets | 6–7, 10, 27–28, 45 |
| Estimates, quantities, and commercial controls | 11–12, 23–26, 36–37 |
| Presentation, revisions, and customer approvals | 13–15, 19–20, 29, 31–33, 38–39, 43–44 |
| AI assistance | 42 |
| Cross-cutting security and collaboration | 15, 30, 41, 47–48 |

Some features intentionally appear in more than one domain because they serve more than one workflow.

---

## 4. Step-by-Step Delivery Plan

### Phase 0 — Discovery and technical validation

**Goal:** Remove critical unknowns before committing to the design-engine architecture.

Tasks:
1. Inspect the parent repository, routing, authentication, API client, UI components, theme tokens, typography, linting, and test conventions.
2. Confirm how the module is opened: embedded workspace, internal route, secure external link, or a combination.
3. Identify the existing CRM, supported APIs/webhooks, customer/project identifiers, and ownership of each data field.
4. Confirm target browsers, device support, expected room sizes, measurement units, and performance expectations.
5. Define the initial cabinet/product catalog and the configuration rules supplied by the client.
6. Decide the 2D canvas and 3D rendering approach through a small technical proof of concept.
7. Validate whether editable cabinet geometry, automatic dimensions, countertop cutouts, elevations, and export needs are feasible with the chosen approach.
8. Agree on MVP scope, phase acceptance criteria, and which of the 48 features are mandatory for the first release.

**Deliverables:** Architecture decision record, integration map, prioritized backlog, UI reuse inventory, design-engine proof of concept, and phase acceptance criteria.

**Exit criteria:** The team can demonstrate a small room with one editable cabinet in 2D and 3D, explain the data model, and show that parent UI tokens and components can be reused.

### Phase 1 — Module foundation and parent integration boundary

**Goal:** Create a stable module shell that belongs visually to the parent but remains structurally independent.

Tasks:
1. Create a dedicated module route and folder boundary.
2. Reuse parent typography, fonts, theme, tokens, UI components, icons, and responsive conventions.
3. Add a module-level layout and navigation that follows the parent design system.
4. Set up domain types, validation, service interfaces, API client integration, and error handling.
5. Implement permission checks and secure project access using the parent application's supported authentication/API mechanisms.
6. Add logging, environment configuration, and feature flags where needed.
7. Add baseline unit, integration, and end-to-end test structure.

**Client-guide coverage:** Feature 1 foundation, feature 15 foundation, features 30 and 41 integration foundations.

**Exit criteria:** The module opens through the agreed route, matches the parent UI, does not leak styles into parent screens, and can retrieve an authorized customer/project context through an API or documented mock adapter.

### Phase 2 — Projects, rooms, and 2D planning MVP

**Goal:** Deliver the first useful design workflow.

Tasks:
1. Display customer/project context, room type, status, notes, and key job information.
2. Create and save room geometry with wall lengths, doors, windows, and openings.
3. Build the 2D top-down canvas.
4. Support placement, selection, movement, rotation where relevant, snapping, alignment, and deletion of supported objects.
5. Add basic cabinets, appliances, and bathroom fixtures from a starter catalog.
6. Show room and object dimensions.
7. Add starter room/layout templates.
8. Persist project designs and reopen them without losing geometry or object placement.

**Client-guide coverage:** Features 2–4, 6, 8–10, and basic measurement support from feature 9.

**Exit criteria:** A designer can create a room, place supported objects, see dimensions, save, reload, and edit the same design reliably.

### Phase 3 — Editable 3D visualization and materials

**Goal:** Present the same design in a 3D scene.

Tasks:
1. Generate the 3D room from the same canonical room/design model used by the 2D editor.
2. Render supported cabinets, appliances, fixtures, walls, doors, windows, and countertops.
3. Support camera orbit, pan, zoom, and useful presentation views.
4. Allow supported objects to be selected, moved, resized, or replaced in 3D while keeping the canonical model synchronized.
5. Add catalog-backed colors, cabinet styles, countertop finishes, flooring, and wall materials.
6. Add a client presentation mode without internal editing controls.
7. Establish performance limits and graceful fallbacks for complex scenes.

**Client-guide coverage:** Features 5, 7, 19–20, and 45 foundations.

**Exit criteria:** 2D and 3D display the same saved layout and material selections; edits in supported views persist without creating conflicting geometry.

### Phase 4 — Parametric cabinets, countertops, and design validation

**Goal:** Move from placing simple objects to rule-based design components.

Tasks:
1. Define cabinet parameters, allowable ranges, defaults, and configuration rules.
2. Implement base, wall, tall, and specialty cabinet families.
3. Generate dependent cabinet parts such as doors, drawers, shelves, panels, toe kicks, fillers, and hardware from configuration rules.
4. Implement straight and L-shaped countertops, editable dimensions, and supported sink/cooktop cutouts.
5. Add automatic dimensions, enhanced 2.5D axonometric plan view, and section details (2D wall elevations removed per design update in favor of top-down architectural depth & 3D).
6. Implement fit and clearance checks for configured rules such as door swings, appliance clearances, and walkway widths.
7. Add model validation and clear warnings when a configuration is unsupported or invalid.

**Client-guide coverage:** Features 16–18, 21–22, 34–35, and advanced aspects of feature 6.

**Exit criteria:** Supported parameter changes regenerate dependent geometry predictably; dimensions and validation warnings correspond to the current model. Rules and thresholds must be agreed with the client rather than guessed.

### Phase 5 — Catalog, quantities, and commercial estimating

**Goal:** Connect the design to product counts and project costs.

Tasks:
1. Build catalog management for cabinets, fixtures, appliances, materials, textures, and pricing.
2. Define a bill-of-materials schema and trace each generated item to its source design object.
3. Calculate quantities from the saved model.
4. Implement configurable material cost, labor, waste, overhead, markup, discounts, taxes, and adjustments.
5. Build an estimate editor with line items, quantity, unit, rate, and calculated totals.
6. Recalculate dependent quantities and estimate lines when the design or catalog changes.
7. Preserve estimate snapshots or revisions so approved commercial values are auditable.
8. Implement cost and margin views with suitable permissions.

**Client-guide coverage:** Features 11–12, 23–28, and 36.

**Exit criteria:** For agreed test designs, the bill of materials and estimate can be traced back to the design and pricing rules. Revisions do not silently overwrite an already approved commercial record.

### Phase 6 — Proposals, revisions, customer review, and approvals

**Goal:** Make designs usable in the real sales process.

Tasks:
1. Save named design versions and identify the current working version.
2. Generate a proposal from the design and estimate.
3. Export agreed plans, views, dimensions, and estimate details to PDF.
4. Create secure, permission-checked customer links.
5. Add customer comments and design markups.
6. Support side-by-side design comparisons and before/after presentations.
7. Track approval, rejection, and change requests.
8. Add digital acceptance/signature through an agreed provider or approved implementation.
9. Lock or snapshot the approved design and estimate for traceability.
10. Handle post-approval change orders with revised scope, price, and history.

**Client-guide coverage:** Features 12–15, 29, 31–33, 37–39, and 43–44.

**Exit criteria:** The team can identify exactly which design and estimate a customer reviewed and approved, retrieve its history, and distinguish later changes from the approved record.

### Phase 7 — CRM synchronization, collaboration, and business operations

**Goal:** Connect the module to the wider business workflow.

Tasks:
1. Synchronize agreed customer, project, estimate, and approval fields through secured APIs/webhooks.
2. Define retry, duplicate-event, conflict, and failure-recovery behavior.
3. Add cloud access for authorized staff and project-level collaboration.
4. Implement role and permission policies for administrators, designers, sales staff, managers, and clients.
5. Add configurable project stages and workflow handoffs.
6. Add designer assignment and workload views.
7. Add installation milestones and project timeline views.
8. Add business reports for projects, estimates, products, sales, and design activity.
9. Add audit records for important actions and access-controlled administrative operations.

**Client-guide coverage:** Features 1–3, 15, 30, 32–33, 38, 40–41, and 46–48.

**Exit criteria:** CRM synchronization is observable and recoverable; access rules are enforced server-side; workflow, assignment, reporting, and audit data agree with actual project records.

### Phase 8 — AI design assistant

**Goal:** Add controlled natural-language editing after the underlying design operations are reliable.

Tasks:
1. Define a limited set of supported commands, such as changing a finish, resizing an island, or replacing a supported catalog item.
2. Convert natural-language requests into validated structured operations.
3. Preview proposed changes before applying them where appropriate.
4. Enforce the same model validation, permissions, constraints, and revision history used by manual editing.
5. Reject ambiguous, unsupported, or unsafe-to-apply changes rather than silently guessing.
6. Record the requested operation and resulting changes for traceability.
7. Test incorrect instructions, invalid dimensions, conflicting constraints, and unavailable products.

**Client-guide coverage:** Feature 42, built on features 16–18 and 34–35.

**Exit criteria:** The assistant can only execute supported operations through validated application services. It does not directly mutate arbitrary geometry or bypass permission and approval controls.

### Phase 9 — Hardening, acceptance, and release

**Goal:** Prepare the integrated module for production.

Tasks:
1. Test all core workflows from room creation through approved proposal.
2. Test permissions, customer-link access, API authentication, and data isolation.
3. Test geometry, dimensions, quantities, and pricing against agreed reference cases.
4. Test browser responsiveness, accessibility, performance, and large projects.
5. Test API outages, duplicate webhooks, failed exports, and recovery paths.
6. Verify parent theme/font/component consistency and absence of global style leakage.
7. Add operational logs, monitoring, backups, deployment configuration, and support documentation.
8. Run client acceptance tests and resolve blocking defects.

**Exit criteria:** Agreed acceptance tests pass, critical security and data-consistency defects are resolved, and deployment/rollback procedures are documented.

---

## 5. Core Architecture Principles

### 5.1 One canonical design model

The room, objects, cabinet parameters, materials, dimensions, quantities, and downstream outputs must derive from a shared canonical design model. The 2D canvas and 3D scene are views of that model, not unrelated copies.

Recommended conceptual entities:

- `CustomerReference`
- `ProjectReference`
- `Design`
- `DesignVersion`
- `Room`
- `Wall`
- `Opening`
- `DesignObject`
- `CabinetConfiguration`
- `CountertopConfiguration`
- `CatalogProduct`
- `MaterialSelection`
- `Dimension`
- `ValidationIssue`
- `BillOfMaterials`
- `Estimate`
- `EstimateVersion`
- `Proposal`
- `Approval`
- `ChangeOrder`
- `Comment`
- `AuditEvent`

These are suggested domain concepts, not a finalized database schema. The final structure depends on the parent project's existing conventions and the chosen geometry engine.

### 5.2 Separate domain logic from rendering

- The domain model owns dimensions, product references, parameters, and constraints.
- The 2D editor renders and edits supported parts of the model.
- The 3D renderer generates visual geometry from the same model.
- The pricing service calculates quantities and costs from validated model data.
- The integration layer communicates with the CRM and parent APIs.
- The presentation/export layer builds customer-facing views and documents.

Avoid putting pricing formulas, CRM calls, and cabinet rules directly inside canvas or rendering components.

### 5.3 Keep module boundaries explicit

Suggested conceptual structure (adapt to the existing repository; do not force this exact layout):

```text
parent-project/
  existing-parent-app/
  modules/
    kitchen-bathroom-design/
      routes/
      components/
      features/
        projects/
        room-editor/
        scene-3d/
        catalog/
        cabinet-configuration/
        materials/
        estimating/
        proposals/
        approvals/
        collaboration/
        reporting/
        ai-assistant/
      domain/
      services/
      integrations/
        parent-api/
      state/
      validation/
      tests/
```

If the parent project already has an established monorepo or feature-module convention, follow that convention instead of introducing a competing structure.

### 5.4 API contracts

Define contracts for:
- Retrieving authorized customer/project context.
- Creating and updating design records.
- Saving and retrieving design versions.
- Reading catalog products and pricing rules.
- Generating quantities and estimates.
- Creating proposals and recording approval events.
- Receiving CRM updates and sending webhooks.

Use the parent project's existing authentication and API conventions where possible. Validate all input on the server. Never trust a client-provided project ID or role as proof of access.

### 5.5 Versioning and consistency

- Persist design versions with stable identifiers.
- Associate estimates and proposals with the design version from which they were generated.
- Define whether catalog price changes affect drafts only or also trigger a new estimate revision.
- Preserve approved design and estimate snapshots.
- Make webhook handling idempotent where possible.
- Record synchronization failures and provide a recovery path.
- Avoid silent last-write-wins behavior for important concurrent edits.

---

## 6. UI and Design-System Requirements

The module must use the parent application's visual system without creating a competing one.

### Required rules

1. **Fonts:** Use the exact parent font families, weights, and typography tokens.
2. **Colors:** Use parent theme tokens for backgrounds, text, borders, states, and accents.
3. **Components:** Reuse the parent buttons, inputs, selects, dialogs, cards, tables, tabs, tooltips, and notifications.
4. **Spacing:** Follow existing spacing, radius, shadow, and layout conventions.
5. **Themes:** Support the parent application's theme behavior, including dark/light modes if available.
6. **Navigation:** Match the parent application's navigation and page structure while keeping module workflows distinct.
7. **Responsive behavior:** Follow the parent's breakpoints and responsive interaction patterns.
8. **Accessibility:** Maintain keyboard access, focus states, readable contrast, and appropriate labels.
9. **Styling isolation:** Scope design-editor styles to the module root and avoid global CSS changes.
10. **No duplicate design system:** Do not add another component library or hard-coded palette simply to style this module.

The 2D/3D canvas may require specialized drawing controls, but its surrounding interface must still use parent components and tokens. Any unavoidable custom canvas styling should be documented and visually reviewed against the parent.

---

## 7. Security, Permissions, and Data Integrity

- Enforce authorization on the server and on every project/design API.
- Treat customer share links as sensitive access credentials; use revocation and expiry policies where appropriate.
- Do not expose internal prices, margins, staff notes, or administrative controls to customers unless explicitly authorized.
- Validate geometry, dimensions, product identifiers, and pricing inputs.
- Keep an audit trail for approvals, signatures, estimates, change orders, and permission-sensitive actions.
- Store secrets in environment/secret management, never in frontend source.
- Define data retention, backup, recovery, and deletion rules with the client.
- Confirm legal requirements for electronic signatures and customer data before selecting the final implementation.

---

## 8. Testing Strategy

### Unit tests
- Dimension and unit conversion logic.
- Cabinet parameter rules and dependent geometry calculations.
- Countertop dimensions and supported cutouts.
- Quantity calculation and pricing formulas.
- Permission decisions and workflow state transitions.
- Version comparison and revision rules.

### Integration tests
- Design persistence and restoration.
- 2D/3D model synchronization.
- Design-to-quantity and quantity-to-estimate synchronization.
- CRM API and webhook handling.
- Proposal generation, PDF export, and approval recording.
- Audit history and customer-link authorization.

### End-to-end tests
1. Create a customer project and room.
2. Add and configure cabinets and fixtures.
3. Inspect the design in 2D and 3D.
4. Change a cabinet dimension and verify dependent updates.
5. Generate the bill of materials and estimate.
6. Create and share a proposal.
7. Submit customer comments and a change request.
8. Save a revised version and approve it.
9. Confirm the approved version and estimate remain identifiable.
10. Verify CRM status, permissions, and audit history.

Use agreed reference rooms and price tables as test fixtures. Do not claim measurement, estimating, or clearance accuracy until these cases have passed.

---

## 9. Definition of Done for Each Phase

A phase is complete only when:

- Its agreed requirements are implemented.
- UI changes match the parent theme, typography, and component conventions.
- Loading, empty, validation, error, and permission states are handled.
- Data persists and can be recovered after reload where applicable.
- Relevant unit, integration, and end-to-end tests pass.
- API contracts and important domain decisions are documented.
- No unresolved critical security or data-consistency defects remain.
- The client can verify the phase against written acceptance criteria.

---

## 10. Delivery Priorities

### Minimum useful release
Prioritize:
- Parent integration boundary and design-system reuse.
- Customer/project context.
- Room setup and a functional 2D editor.
- Starter catalog and basic 3D visualization.
- Basic dimensions and saved designs.
- A clearly scoped first estimate/proposal workflow, if confirmed by the client.

### Professional design release
Add:
- Parametric cabinets and countertops.
- Automatic quantities and dimensioning.
- Clearance checks and elevations.
- Material catalog management.
- Estimate synchronization, revisions, customer review, and PDF output.

### Business operations release
Add:
- CRM webhooks and recovery.
- Team collaboration and workload management.
- Workflow automation, reporting, audit logs, and change orders.
- Electronic acceptance and installation milestone views.

### Advanced intelligence release
Add:
- AI-assisted design operations.
- More advanced configuration rules and validation.
- Further performance, rendering, and workflow optimization.

These are proposed priorities, not a statement that the client has agreed to defer any feature. Confirm scope and dependencies before committing dates or cost.

---

## 11. Open Decisions Before Implementation

The following must be resolved with the client or by repository inspection:

1. Which parent application and CRM are being integrated?
2. What frontend/backend stack and deployment architecture already exist?
3. Is the design module served from the same origin and authentication session?
4. Which geometry and rendering capabilities are required for the first release?
5. What catalog data, cabinet rules, units, and pricing formulas will the client provide?
6. Which PDF outputs and external file formats are required?
7. Which electronic-signature provider, if any, is required?
8. What are the expected user roles, customer-link policies, and audit-retention rules?
9. Which features are mandatory for the first client acceptance milestone?
10. What are the budget, timeline, performance targets, and acceptance-test expectations?

Do not invent answers to these questions. Record the decisions and their owners before estimating delivery.

---

## 12. Final Engineering Rule

**Build a visually native but structurally independent module.** Reuse the parent application's theme, fonts, tokens, and UI components. Integrate with the parent through explicit APIs and adapters. Build the room, cabinets, dimensions, quantities, and estimates around one validated design model. Deliver the system in phases, validating each phase against agreed acceptance criteria before layering on advanced functionality.

This plan translates the client's 48-feature guide into a proposed engineering sequence. It does not replace client approval of scope, technical choices, schedule, or commercial requirements.

---

## 13. Implementation Progress & Phase Tracking

| Phase | Description | Status | Reference Deliverables / Notes |
|---|---|---|---|
| **Phase 0** | Discovery & Technical Validation | **Completed** | Parent app integration tokens (`#003f7d`, `#969FAB`), Next.js 16 App Router, React 19, TypeScript, Three.js validated. |
| **Phase 1** | Layout Structure & Visual Matching | **Completed** | Full visual alignment with client reference PDF mockups across all 7 primary screens: CRM Project Link (Page 1), 2D Planner Toolbox & Toolbar (Page 2), 3D Floating Palette & Materials Panel (Page 3), Estimating & Proposal Preview PDF (Page 4), Wall Elevations & Cabinet Properties (Page 5), Customer Approval Portal (Page 6), AI Design Assistant (Page 8), and Materials & Finish Selector (Page 9). |
| **Phase 2** | 2D Design Experience | **Pending** | Architectural room drawing, CAD walls, custom door/window openings, dynamic collision & snapping engine. *(Not started per Phase 1 scope constraints)*. |
| **Phase 3** | 3D Design Experience | **Pending** | Advanced real-time Three.js scene engine, procedural geometry, lighting calculations, texture mappings. *(Not started per Phase 1 scope constraints)*. |
| **Phase 4** | Parametric Cabinets & Validation | **Pending** | Parametric door/drawer generators, countertop cutouts, collision clearances. |
| **Phase 5** | Commercial Estimator & Quantities | **Pending** | Dynamic BOM sync, margin formulas, product catalog DB. |
| **Phase 6** | Proposals, Revisions & E-Signatures | **Pending** | Multi-revision snapshots, customer link generator, digital sign-off. |
| **Phase 7** | CRM Synchronization & Webhooks | **Pending** | Bi-directional API syncing, background queues, webhooks. |
| **Phase 8** | AI Design Assistant Integration | **Pending** | LLM natural-language command executor & parametric parser. |
| **Phase 9** | Hardening & Production Release | **Pending** | Performance optimization, browser compatibility testing, client UAT. |

