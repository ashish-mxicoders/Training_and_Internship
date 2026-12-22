// E2E Smoke Tests for PilotDesk (Run after `npm i -D cypress` with backend & frontend running)
// npx cypress run
describe("PilotDesk Critical E2E Flows", () => {
  it("USER cannot view Priority, Audit Log, or Escalation badges", () => {
    cy.visit("/login");
    cy.get("#email").type("user@pilot.com");
    cy.get("#password").type("Password@123");
    cy.contains("button", "Continue").click();

    cy.url().should("include", "/tickets");
    cy.contains("th", "Priority").should("not.exist");
    cy.get("tbody tr").first().click();

    cy.url().should("include", "/tickets/");
    cy.contains("Audit Log").should("not.exist");
    cy.contains("Escalation").should("not.exist");
  });

  it("ADMIN can drill down from Analytics KPIs to filtered Tickets", () => {
    cy.visit("/login");
    cy.get("#email").type("admin@pilot.com");
    cy.get("#password").type("Password@123");
    cy.contains("button", "Continue").click();

    cy.url().should("include", "/analytics");
    cy.contains("Unassigned").click();
    cy.url().should("include", "/tickets?unassigned=true");
  });

  it("SUPERVISOR can open Admin Panel with Departments & Users tabs", () => {
    cy.visit("/login");
    cy.get("#email").type("supervisor@pilot.com");
    cy.get("#password").type("Password@123");
    cy.contains("button", "Continue").click();

    cy.contains("Admin Panel").click();
    cy.url().should("include", "/admin");
    cy.contains("Departments").should("be.visible");
    cy.contains("Users & Roles").should("be.visible");
  });

  it("Account Settings page loads profile & password controls", () => {
    cy.visit("/login");
    cy.get("#email").type("user@pilot.com");
    cy.get("#password").type("Password@123");
    cy.contains("button", "Continue").click();

    cy.get('button[aria-label="User menu"]').click();
    cy.contains("Settings").click();
    cy.url().should("include", "/settings");
    cy.contains("Account Settings").should("be.visible");
  });
});
