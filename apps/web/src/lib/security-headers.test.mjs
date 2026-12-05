import assert from "node:assert/strict";
import test from "node:test";
import { strictTransportSecurity } from "./security-headers.ts";

test("HSTS is opt-in and only accepts a sane max-age", () => {
  assert.equal(strictTransportSecurity({}), null);
  assert.equal(strictTransportSecurity({ HSTS_MAX_AGE: "" }), null);
  assert.equal(strictTransportSecurity({ HSTS_MAX_AGE: "abc" }), null);
  assert.equal(strictTransportSecurity({ HSTS_MAX_AGE: "-1" }), null);
  assert.equal(strictTransportSecurity({ HSTS_MAX_AGE: "60" }), null, "too short to be useful");
  assert.equal(strictTransportSecurity({ HSTS_MAX_AGE: " 31536000 " }), "max-age=31536000");
});
