export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "PilotDesk — AI Ticket Management API",
    version: "1.0.0",
    description:
      "REST API for PilotDesk featuring JWT + Refresh Token Rotation, Google OAuth2, RBAC, BullMQ + Gemini AI Triage, Analytics, and n8n Webhooks.",
  },
  servers: [
    { url: "/api", description: "Current server API base" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/health": {
      get: {
        summary: "Health check (PostgreSQL + Redis)",
        security: [],
        responses: {
          "200": { description: "Healthy or degraded status JSON" },
          "503": { description: "Database unreachable" },
        },
      },
    },
    "/auth/register": {
      post: {
        summary: "Register a local customer account",
        security: [],
        responses: { "201": { description: "User registered & token pair issued" } },
      },
    },
    "/auth/login": {
      post: {
        summary: "Login with email & password",
        security: [],
        responses: {
          "200": { description: "Authenticated & token pair issued" },
          "400": { description: "Google-only account without password" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/auth/refresh": {
      post: {
        summary: "Rotate refresh token & issue new access token",
        security: [],
        responses: { "200": { description: "Rotated token pair" } },
      },
    },
    "/auth/logout": {
      post: {
        summary: "Revoke refresh token & clear cookies",
        security: [],
        responses: { "200": { description: "Logged out" } },
      },
    },
    "/auth/me": {
      get: {
        summary: "Get current authenticated user profile",
        responses: { "200": { description: "User profile with hasPassword flag" } },
      },
    },
    "/auth/profile": {
      patch: {
        summary: "Update current user display name",
        responses: { "200": { description: "Updated user profile" } },
      },
    },
    "/auth/password": {
      post: {
        summary: "Set password (Google-only) or change existing password",
        responses: { "200": { description: "Password updated" } },
      },
    },
    "/auth/google": {
      get: {
        summary: "Initiate Google OAuth2 redirect flow",
        security: [],
        responses: { "302": { description: "Redirects to Google Consent Screen" } },
      },
    },
    "/auth/google/callback": {
      get: {
        summary: "Google OAuth2 callback (redirects to frontend /auth/callback with 60s code)",
        security: [],
        responses: { "302": { description: "Redirects to frontend callback handler" } },
      },
    },
    "/auth/oauth/exchange": {
      post: {
        summary: "Exchange 60s OAuth exchange code for Access + Refresh tokens",
        security: [],
        responses: { "200": { description: "User & token pair issued" } },
      },
    },
    "/tickets": {
      get: {
        summary: "List role-scoped tickets with filtering & pagination",
        responses: { "200": { description: "Paginated tickets list" } },
      },
      post: {
        summary: "Create ticket (enqueues BullMQ AI triage & emits n8n webhook)",
        responses: { "201": { description: "Ticket created" } },
      },
    },
    "/tickets/{id}": {
      get: {
        summary: "Get ticket detail (internal notes/audit/escalation hidden from USER)",
        responses: { "200": { description: "Ticket details" } },
      },
      patch: {
        summary: "Update ticket (staff only; locked when CLOSED or escalated above role)",
        responses: { "200": { description: "Updated ticket" } },
      },
      delete: {
        summary: "Soft-delete ticket (USER hides locally; staff deletes globally)",
        responses: { "200": { description: "Deleted scope returned" } },
      },
    },
    "/tickets/{id}/close": {
      post: {
        summary: "Close ticket (creator or authorized staff; emits ticket.closed)",
        responses: { "200": { description: "Ticket closed" } },
      },
    },
    "/tickets/{id}/escalate": {
      post: {
        summary: "Escalate ticket (AGENT -> SUPERVISOR -> ADMIN)",
        responses: { "200": { description: "Ticket escalated" } },
      },
    },
    "/tickets/{id}/comments": {
      post: {
        summary: "Add public reply or internal note (staff only for internal)",
        responses: { "201": { description: "Comment added" } },
      },
    },
    "/tickets/{id}/ai/summarize": {
      post: {
        summary: "Generate on-demand Gemini thread summary (staff only)",
        responses: { "200": { description: "AI summary generated" } },
      },
    },
    "/tickets/{id}/ai/draft-reply": {
      post: {
        summary: "Generate on-demand Gemini draft reply (staff only, non-closed)",
        responses: { "200": { description: "AI draft reply generated" } },
      },
    },
    "/tickets/{id}/ai/retry": {
      post: {
        summary: "Retry failed/skipped AI triage via BullMQ (staff only)",
        responses: { "200": { description: "Re-enqueued" } },
      },
    },
    "/departments": {
      get: { summary: "List departments with staff/ticket counts", responses: { "200": { description: "List" } } },
      post: { summary: "Create department (SUPERVISOR / ADMIN)", responses: { "201": { description: "Created" } } },
    },
    "/departments/{id}": {
      patch: { summary: "Update department (SUPERVISOR / ADMIN)", responses: { "200": { description: "Updated" } } },
      delete: { summary: "Delete department (SUPERVISOR / ADMIN)", responses: { "200": { description: "Deleted" } } },
    },
    "/users/staff": {
      get: { summary: "List active staff members (staff only)", responses: { "200": { description: "Staff list" } } },
    },
    "/users": {
      get: { summary: "List all users (ADMIN / SUPERVISOR)", responses: { "200": { description: "All users" } } },
    },
    "/users/{id}": {
      patch: {
        summary: "Update user role, department or active status (RBAC guarded)",
        responses: { "200": { description: "Updated user" } },
      },
    },
    "/analytics/overview": {
      get: {
        summary: "Get ticket KPIs, breakdowns, daily trend & agent workload (SUPERVISOR / ADMIN)",
        responses: { "200": { description: "Analytics overview" } },
      },
    },
  },
} as const;

export const swaggerUiHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>PilotDesk API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body style="margin:0;background:#fff;">
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.ui = SwaggerUIBundle({ url: "/api/docs/openapi.json", dom_id: "#swagger-ui" });
  </script>
</body>
</html>`;
