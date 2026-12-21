import { prisma } from "../../src/config/prisma.js";

export async function seedDepartments() {
  const departments = [
    { name: "Technical Support", description: "Application bugs, crashes, API & login issues" },
    { name: "Billing & Payments", description: "Invoices, refunds, GST & subscription plans" },
    { name: "Account & Access", description: "Permissions, roles, 2FA & password resets" },
    { name: "DevOps & Infrastructure", description: "Cloud outages, deployments, latency & CI/CD" },
    { name: "General Inquiry", description: "Product questions, pricing & general feedback" },
    { name: "Security & Compliance", description: "SOC2 audits, vulnerability reports & data privacy" },
    { name: "Mobile Apps (iOS/Android)", description: "Mobile crashes, push notifications & store builds" },
    { name: "API & Webhooks", description: "REST API rate limits, SDKs & webhook deliveries" },
    { name: "Enterprise Onboarding", description: "Dedicated workspace setup & data migration" },
    { name: "Data & Analytics", description: "Reports, CSV exports, dashboards & metrics" },
    { name: "Integrations & SSO", description: "SAML, OAuth, Slack, Jira & n8n connectors" },
    { name: "Hardware & Logistics", description: "Device provisioning, shipping & asset tracking" },
    { name: "Customer Success", description: "Account reviews, renewals & feature adoption" },
    { name: "Legal & Privacy", description: "GDPR requests, DPAs & terms compliance" },
    { name: "QA & Bug Reports", description: "Reproducible defects, regression & beta feedback" },
  ];

  for (const dept of departments) {
    await prisma.department.upsert({
      where: { name: dept.name },
      update: { description: dept.description },
      create: dept,
    });
  }
  console.log(`✅ Seeded ${departments.length} departments`);
}
