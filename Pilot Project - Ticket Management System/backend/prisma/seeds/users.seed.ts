import bcrypt from "bcryptjs";
import { prisma } from "../../src/config/prisma.js";
import { Role } from "../../src/generated/prisma/client.js";

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

export async function seedUsers() {
  const passwordHash = await bcrypt.hash("Password@123", 10);

  const departments = await prisma.department.findMany({
    select: { id: true, name: true },
  });
  const deptByName = new Map(departments.map((d) => [d.name, d.id]));

  const users: {
    name: string;
    email: string;
    role: Role;
    dept: string | null;
    isActive?: boolean;
    joinedDaysAgo: number;
  }[] = [
    // 2 Admins
    { name: "System Admin", email: "admin@pilot.com", role: Role.ADMIN, dept: null, joinedDaysAgo: 90 },
    { name: "Meera Kapoor", email: "meera.admin@pilot.com", role: Role.ADMIN, dept: null, joinedDaysAgo: 82 },

    // 4 Supervisors
    { name: "Rohan Mehta", email: "supervisor@pilot.com", role: Role.SUPERVISOR, dept: null, joinedDaysAgo: 80 },
    { name: "Priya Sharma", email: "priya.lead@pilot.com", role: Role.SUPERVISOR, dept: "Technical Support", joinedDaysAgo: 75 },
    { name: "Siddharth Rao", email: "siddharth.lead@pilot.com", role: Role.SUPERVISOR, dept: "Billing & Payments", joinedDaysAgo: 68 },
    { name: "Kavita Nair", email: "kavita.lead@pilot.com", role: Role.SUPERVISOR, dept: "DevOps & Infrastructure", joinedDaysAgo: 62 },

    // 12 Agents (11 active + 1 deactivated)
    { name: "Support Agent", email: "agent@pilot.com", role: Role.AGENT, dept: "Technical Support", joinedDaysAgo: 60 },
    { name: "Karan Verma", email: "karan.billing@pilot.com", role: Role.AGENT, dept: "Billing & Payments", joinedDaysAgo: 56 },
    { name: "Neha Patel", email: "neha.devops@pilot.com", role: Role.AGENT, dept: "DevOps & Infrastructure", joinedDaysAgo: 52 },
    { name: "Arjun Malhotra", email: "arjun.access@pilot.com", role: Role.AGENT, dept: "Account & Access", joinedDaysAgo: 48 },
    { name: "Sneha Joshi", email: "sneha.sec@pilot.com", role: Role.AGENT, dept: "Security & Compliance", joinedDaysAgo: 45 },
    { name: "Devansh Kulkarni", email: "devansh.mobile@pilot.com", role: Role.AGENT, dept: "Mobile Apps (iOS/Android)", joinedDaysAgo: 40 },
    { name: "Pooja Bansal", email: "pooja.api@pilot.com", role: Role.AGENT, dept: "API & Webhooks", joinedDaysAgo: 36 },
    { name: "Rahul Tiwari", email: "rahul.onboard@pilot.com", role: Role.AGENT, dept: "Enterprise Onboarding", joinedDaysAgo: 32 },
    { name: "Isha Agarwal", email: "isha.data@pilot.com", role: Role.AGENT, dept: "Data & Analytics", joinedDaysAgo: 28 },
    { name: "Manish Dubey", email: "manish.sso@pilot.com", role: Role.AGENT, dept: "Integrations & SSO", joinedDaysAgo: 25 },
    { name: "Nikhil Jain", email: "nikhil.qa@pilot.com", role: Role.AGENT, dept: "QA & Bug Reports", joinedDaysAgo: 20 },
    { name: "Former Agent", email: "inactive.agent@pilot.com", role: Role.AGENT, dept: "General Inquiry", isActive: false, joinedDaysAgo: 70 },

    // 12 Customers (11 active + 1 deactivated)
    { name: "Demo Customer", email: "user@pilot.com", role: Role.USER, dept: null, joinedDaysAgo: 50 },
    { name: "Ananya Iyer", email: "ananya@acme.io", role: Role.USER, dept: null, joinedDaysAgo: 44 },
    { name: "Vikram Singh", email: "vikram@startup.in", role: Role.USER, dept: null, joinedDaysAgo: 38 },
    { name: "Riya Deshmukh", email: "riya@fintech.co", role: Role.USER, dept: null, joinedDaysAgo: 33 },
    { name: "Kabir Malhotra", email: "kabir@cloudops.dev", role: Role.USER, dept: null, joinedDaysAgo: 29 },
    { name: "Tanvi Saxena", email: "tanvi@retailhub.com", role: Role.USER, dept: null, joinedDaysAgo: 24 },
    { name: "Aditya Menon", email: "aditya@logitech.in", role: Role.USER, dept: null, joinedDaysAgo: 19 },
    { name: "Shruti Chawla", email: "shruti@edutech.org", role: Role.USER, dept: null, joinedDaysAgo: 15 },
    { name: "Harsh Vardhan", email: "harsh@medicare.io", role: Role.USER, dept: null, joinedDaysAgo: 11 },
    { name: "Nandini Bose", email: "nandini@designlab.co", role: Role.USER, dept: null, joinedDaysAgo: 7 },
    { name: "Pranav Gokhale", email: "pranav@saasflow.io", role: Role.USER, dept: null, joinedDaysAgo: 3 },
    { name: "Suspended User", email: "suspended@example.com", role: Role.USER, dept: null, isActive: false, joinedDaysAgo: 65 },
  ];

  for (const u of users) {
    const departmentId = u.dept ? (deptByName.get(u.dept) ?? null) : null;
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        role: u.role,
        departmentId,
        isActive: u.isActive ?? true,
      },
      create: {
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        departmentId,
        isActive: u.isActive ?? true,
        createdAt: daysAgo(u.joinedDaysAgo),
      },
    });
  }

  console.log(`✅ Seeded ${users.length} users (Password: Password@123)`);
}
