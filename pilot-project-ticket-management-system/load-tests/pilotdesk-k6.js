import http from "k6/http";
import { check, sleep } from "k6";

// IMPORTANT: Disable GEMINI_API_KEY and N8N_WEBHOOK_URL before load-testing write endpoints!
// Run: k6 run load-tests/pilotdesk-k6.js
export const options = {
  stages: [
    { duration: "15s", target: 20 },
    { duration: "30s", target: 100 },
    { duration: "15s", target: 200 },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.01"],
  },
};

const BASE = __ENV.API_URL || "http://localhost:5000/api";

export function setup() {
  const loginRes = http.post(
    `${BASE}/auth/login`,
    JSON.stringify({
      email: __ENV.TEST_EMAIL || "admin@pilot.com",
      password: __ENV.TEST_PASSWORD || "Password@123",
    }),
    { headers: { "Content-Type": "application/json" } }
  );

  check(loginRes, { "login succeeded": (r) => r.status === 200 });
  return { token: loginRes.json("token") };
}

export default function (data) {
  const params = {
    headers: { Authorization: `Bearer ${data.token}` },
  };

  const health = http.get(`${BASE}/health`);
  check(health, { "health 200": (r) => r.status === 200 });

  const tickets = http.get(`${BASE}/tickets?page=1&limit=20`, params);
  check(tickets, { "tickets 200": (r) => r.status === 200 });

  const analytics = http.get(`${BASE}/analytics/overview?range=30d`, params);
  check(analytics, { "analytics 200": (r) => r.status === 200 });

  sleep(1);
}
