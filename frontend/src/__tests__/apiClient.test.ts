import { describe, expect, it, vi, afterEach } from "vitest";
import { apiClient, ApiClientError } from "@/lib/apiClient";

describe("apiClient", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("serializes query params cleanly on GET requests", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const res = await apiClient.get<{ status: string }>("/health", {
      page: 1,
      search: "acme",
      empty: "",
      ignored: undefined,
    });

    expect(res.status).toBe("ok");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/health?page=1&search=acme",
      expect.objectContaining({ method: "GET", credentials: "include" })
    );
  });

  it("parses structured API error envelopes into ApiClientError", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "DNS_VALIDATION_ERROR",
            message: "Invalid IPv4 address.",
            details: [{ field: "values[0]", reason: "Bad IP" }],
          },
          request_id: "req_1234",
        }),
        { status: 422, headers: { "Content-Type": "application/json" } }
      )
    );

    await expect(apiClient.post("/hosted-zones/Z1/records", {})).rejects.toMatchObject({
      name: "ApiClientError",
      status: 422,
      code: "DNS_VALIDATION_ERROR",
      message: "Invalid IPv4 address.",
      requestId: "req_1234",
    });

    try {
      await apiClient.post("/hosted-zones/Z1/records", {});
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
    }
  });
});
