import { afterEach, describe, expect, it } from "vitest";
import pageParamsManager from "./pageParamsManager";
import {
  DEFAULT_CURRENT_PAGE,
  DEFAULT_DAYS,
  DEFAULT_EMPTY_ARRAY,
  DEFAULT_EMPTY_STRING,
  DEFAULT_PAGE_SIZE,
} from "./constants";

describe("PageParamsManager (Refactored)", () => {
  afterEach(() => {
    pageParamsManager.clearAllDynamicAllowedValues();
  });

  describe("shouldResetPage", () => {
    it("returns true if at least one 'shouldResetPage' param is in newParams", () => {
      expect(pageParamsManager.shouldResetPage({ days: DEFAULT_DAYS })).toBe(
        true,
      );
      expect(pageParamsManager.shouldResetPage({ type: "someType" })).toBe(
        true,
      );
    });

    it("returns false if none of the 'shouldResetPage' params are in newParams", () => {
      expect(pageParamsManager.shouldResetPage({ currentPage: 3 })).toBe(false);
    });

    it("returns false if newParams is empty", () => {
      expect(pageParamsManager.shouldResetPage({})).toBe(false);
    });
  });

  describe("sanitizeSearchParams", () => {
    it("removes invalid date fromDate/toDate", () => {
      const params = new URLSearchParams({
        fromDate: "not-a-valid-date",
        toDate: "invalid-date",
      });
      const sanitized = pageParamsManager.sanitizeSearchParams(params);
      expect(sanitized.has("fromDate")).toBe(false);
      expect(sanitized.has("toDate")).toBe(false);
    });

    it("keeps valid date fromDate/toDate", () => {
      const params = new URLSearchParams({
        fromDate: "2023-01-01T00:00:00Z",
        toDate: "2023-12-31T23:59:59Z",
      });
      const sanitized = pageParamsManager.sanitizeSearchParams(params);
      expect(sanitized.get("fromDate")).toBe("2023-01-01T00:00:00Z");
      expect(sanitized.get("toDate")).toBe("2023-12-31T23:59:59Z");
    });

    it("removes param if it matches its default (e.g. pageSize, days)", () => {
      const params = new URLSearchParams({
        pageSize: DEFAULT_PAGE_SIZE.toString(),
        days: DEFAULT_DAYS,
      });
      const sanitized = pageParamsManager.sanitizeSearchParams(params);
      expect(sanitized.has("pageSize")).toBe(false);
      expect(sanitized.has("days")).toBe(false);
    });

    it("removes param if it's not in dynamic allowed values", () => {
      pageParamsManager.registerDynamicAllowedValues("os", [
        "linux",
        "windows",
      ]);
      const params = new URLSearchParams({ os: "mac" });
      const sanitized = pageParamsManager.sanitizeSearchParams(params);
      expect(sanitized.has("os")).toBe(false);
    });

    it("keeps param if it is in dynamic allowed values", () => {
      pageParamsManager.registerDynamicAllowedValues("os", [
        "linux",
        "windows",
      ]);
      const params = new URLSearchParams({ os: "linux" });
      const sanitized = pageParamsManager.sanitizeSearchParams(params);
      expect(sanitized.get("os")).toBe("linux");
    });

    it("removes array param if any item is disallowed", () => {
      pageParamsManager.registerDynamicAllowedValues("tags", ["tagA", "tagB"]);
      const params = new URLSearchParams({ tags: "tagA,invalidTag" });
      const sanitized = pageParamsManager.sanitizeSearchParams(params);
      expect(sanitized.has("tags")).toBe(false);
    });

    it("keeps array param if all items are allowed", () => {
      pageParamsManager.registerDynamicAllowedValues("tags", ["tagA", "tagB"]);
      const params = new URLSearchParams({ tags: "tagA,tagB" });
      const sanitized = pageParamsManager.sanitizeSearchParams(params);
      expect(sanitized.get("tags")).toBe("tagA,tagB");
    });
  });

  describe("getParsedParams", () => {
    it("applies default values when param is absent", () => {
      const params = new URLSearchParams(); // empty
      const parsed = pageParamsManager.getParsedParams(params);

      expect(parsed.currentPage).toBe(DEFAULT_CURRENT_PAGE);
      expect(parsed.pageSize).toBe(DEFAULT_PAGE_SIZE);
      expect(parsed.days).toBe(DEFAULT_DAYS);
      expect(parsed.search).toBe(DEFAULT_EMPTY_STRING);
      expect(parsed.disabledColumns).toEqual(DEFAULT_EMPTY_ARRAY);
    });

    it("splits comma-separated array fields", () => {
      const params = new URLSearchParams({
        accessGroups: "groupA,groupB",
        tags: "tag1,tag2",
      });
      const parsed = pageParamsManager.getParsedParams(params);
      expect(parsed.accessGroups).toEqual(["groupA", "groupB"]);
      expect(parsed.tags).toEqual(["tag1", "tag2"]);
    });

    it("parses numeric fields as numbers", () => {
      const testPageSize = 99;
      const params = new URLSearchParams({
        currentPage: "10",
        pageSize: String(testPageSize),
      });
      const parsed = pageParamsManager.getParsedParams(params);
      expect(parsed.currentPage).toBe(10);
      expect(parsed.pageSize).toBe(testPageSize);
    });

    it("falls back to default if numeric parse fails", () => {
      const params = new URLSearchParams({
        pageSize: "not-a-number",
      });
      const parsed = pageParamsManager.getParsedParams(params);
      expect(parsed.pageSize).toBe(DEFAULT_PAGE_SIZE);
    });

    it("treats defaultValue === null as a 'free form' string param", () => {
      // e.g. "sort" has defaultValue = null
      const params = new URLSearchParams({ sort: "asc" });
      const parsed = pageParamsManager.getParsedParams(params);
      expect(parsed.sort).toBe("asc");
    });
  });

  describe("registerDynamicAllowedValues", () => {
    it("properly sets dynamic values and affects sanitization", () => {
      pageParamsManager.registerDynamicAllowedValues("type", [
        "type1",
        "type2",
      ]);
      const validParams = new URLSearchParams({ type: "type1" });
      const invalidParams = new URLSearchParams({ type: "invalid" });

      const sanitizedValid =
        pageParamsManager.sanitizeSearchParams(validParams);
      const sanitizedInvalid =
        pageParamsManager.sanitizeSearchParams(invalidParams);

      expect(sanitizedValid.get("type")).toBe("type1");
      expect(sanitizedInvalid.has("type")).toBe(false);
    });
  });

  describe("clearDynamicAllowedValues", () => {
    it("removes dynamic values so the param is no longer restricted", () => {
      pageParamsManager.registerDynamicAllowedValues("type", ["type1"]);
      pageParamsManager.clearDynamicAllowedValues("type");

      const params = new URLSearchParams({ type: "type2" });

      expect(pageParamsManager.sanitizeSearchParams(params).get("type")).toBe(
        "type2",
      );
    });
  });

  describe("dynamic allowed values registrations", () => {
    it("uses the newest registration as the effective rule", () => {
      pageParamsManager.registerDynamicAllowedValues("type", ["type1"]);
      pageParamsManager.registerDynamicAllowedValues("type", ["type2"]);

      const params = new URLSearchParams({ type: "type1" });

      expect(pageParamsManager.sanitizeSearchParams(params).has("type")).toBe(
        false,
      );
    });

    it("restores the previous registration when the newest one unregisters", () => {
      pageParamsManager.registerDynamicAllowedValues("type", ["type1"]);
      const secondId = pageParamsManager.registerDynamicAllowedValues("type", [
        "type2",
      ]);

      pageParamsManager.unregisterDynamicAllowedValues("type", secondId);

      const params = new URLSearchParams({ type: "type1" });

      expect(pageParamsManager.sanitizeSearchParams(params).get("type")).toBe(
        "type1",
      );
    });

    it("handles unregistration out of order", () => {
      const firstId = pageParamsManager.registerDynamicAllowedValues("type", [
        "type1",
      ]);
      const secondId = pageParamsManager.registerDynamicAllowedValues("type", [
        "type2",
      ]);
      pageParamsManager.registerDynamicAllowedValues("type", ["type3"]);

      pageParamsManager.unregisterDynamicAllowedValues("type", secondId);

      let params = new URLSearchParams({ type: "type3" });

      expect(pageParamsManager.sanitizeSearchParams(params).get("type")).toBe(
        "type3",
      );

      pageParamsManager.unregisterDynamicAllowedValues("type", firstId);

      params = new URLSearchParams({ type: "type1" });

      expect(pageParamsManager.sanitizeSearchParams(params).has("type")).toBe(
        false,
      );
    });

    it("clearDynamicAllowedValues removes the whole registration stack", () => {
      pageParamsManager.registerDynamicAllowedValues("type", ["type1"]);
      pageParamsManager.registerDynamicAllowedValues("type", ["type2"]);

      pageParamsManager.clearDynamicAllowedValues("type");

      const params = new URLSearchParams({ type: "anything" });

      expect(pageParamsManager.sanitizeSearchParams(params).get("type")).toBe(
        "anything",
      );
    });
  });

  describe("getCurrentPageParam", () => {
    it("returns the urlParam for current page", () => {
      expect(pageParamsManager.getCurrentPageParam()).toBe("currentPage");
    });
  });

  describe("version param", () => {
    it("drops version when no valid sidePath is present", () => {
      const params = new URLSearchParams("tab=scripts&version=2");

      expect(pageParamsManager.sanitizeSearchParams(params).toString()).toBe(
        "tab=scripts",
      );
    });

    it("drops version when sidePath fails dynamic validation", () => {
      pageParamsManager.registerDynamicAllowedValues("sidePath", ["view"]);
      const params = new URLSearchParams(
        "tab=scripts&sidePath=invalid&version=2",
      );

      expect(pageParamsManager.sanitizeSearchParams(params).toString()).toBe(
        "tab=scripts",
      );
    });

    it("keeps version when a valid sidePath is present", () => {
      pageParamsManager.registerDynamicAllowedValues("sidePath", [
        "view",
        "version",
      ]);
      const params = new URLSearchParams(
        "tab=scripts&sidePath=view,version&name=1&version=2",
      );

      expect(
        decodeURIComponent(
          pageParamsManager.sanitizeSearchParams(params).toString(),
        ),
      ).toBe("tab=scripts&sidePath=view,version&name=1&version=2");
    });
  });
});
