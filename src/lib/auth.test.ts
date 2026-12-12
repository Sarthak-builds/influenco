import { describe, expect, it } from "vitest";
import { adminAuthorized, cronAuthorized } from "./auth";

const basic = (user: string, pass: string) => `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;

describe("cronAuthorized", () => {
  it("accepts only the exact bearer secret", () => {
    expect(cronAuthorized("Bearer s3cret", "s3cret")).toBe(true);
    expect(cronAuthorized("Bearer wrong", "s3cret")).toBe(false);
    expect(cronAuthorized(null, "s3cret")).toBe(false);
  });
  it("is disabled when no secret is configured, even for an empty bearer", () => {
    expect(cronAuthorized("Bearer ", undefined)).toBe(false);
    expect(cronAuthorized("Bearer ", "")).toBe(false);
  });
});

describe("adminAuthorized", () => {
  it("accepts the configured password with any username", () => {
    expect(adminAuthorized(basic("admin", "pw"), "pw")).toBe(true);
    expect(adminAuthorized(basic("x", "pw"), "pw")).toBe(true);
  });
  it("rejects wrong, missing or malformed credentials", () => {
    expect(adminAuthorized(basic("admin", "nope"), "pw")).toBe(false);
    expect(adminAuthorized(null, "pw")).toBe(false);
    expect(adminAuthorized("Bearer pw", "pw")).toBe(false);
    expect(adminAuthorized(`Basic ${Buffer.from("nocolon").toString("base64")}`, "pw")).toBe(false);
  });
  it("is disabled when no password is configured", () => {
    expect(adminAuthorized(basic("a", ""), undefined)).toBe(false);
    expect(adminAuthorized(basic("a", ""), "")).toBe(false);
  });
});
