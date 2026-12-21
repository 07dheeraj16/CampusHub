const request = require("supertest");
const app = require("../server");

describe("CampusHub API", () => {
  test("GET /health returns 200", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  test("GET /metrics exposes Prometheus counters", async () => {
    const res = await request(app).get("/metrics");
    expect(res.status).toBe(200);
    expect(res.text).toContain("campushub_requests_total");
  });

  test("GET /api/events requires auth", async () => {
    const res = await request(app).get("/api/events");
    expect(res.status).toBe(401);
  });
});