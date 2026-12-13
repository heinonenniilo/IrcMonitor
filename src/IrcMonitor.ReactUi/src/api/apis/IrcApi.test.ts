import { vi } from "vitest";
import { IrcApi } from "./IrcApi";
import { Configuration } from "../runtime";

test("serializes the optional nick filter, including IRC nick punctuation", async () => {
  const fetchApi = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ rows: [] }), {
    status: 200, headers: { "Content-Type": "application/json" }
  }));
  const api = new IrcApi(new Configuration({ basePath: "https://example.test", fetchApi }));

  await api.ircGetIrcRows({ criteriaChannelId: "channel", criteriaNick: "nick[1]\\+" });
  const url = new URL(fetchApi.mock.calls[0][0]);
  expect(url.searchParams.get("Criteria.Nick")).toBe("nick[1]\\+");
  expect(url.searchParams.get("Criteria.ChannelId")).toBe("channel");

  await api.ircGetIrcRows({ criteriaChannelId: "channel" });
  expect(new URL(fetchApi.mock.calls[1][0]).searchParams.has("Criteria.Nick")).toBe(false);
});
