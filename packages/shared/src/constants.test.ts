import { describe, expect, it } from "vitest";
import { APP_NAME } from "./constants";

describe("constants", () => {
  it("exports the product name", () => {
    expect(APP_NAME).toBe("A Minute");
  });
});
