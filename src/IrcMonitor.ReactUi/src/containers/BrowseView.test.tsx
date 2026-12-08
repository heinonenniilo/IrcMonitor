import React from "react";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterMoment } from "@mui/x-date-pickers/AdapterMoment";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { createStore } from "redux";
import { vi } from "vitest";
import { appRootReducer } from "setup/appRootReducer";
import { userActions } from "actions/userActions";
import { ircActions } from "actions/ircActions";
import { BrowseView } from "./BrowseView";

const api = vi.hoisted(() => ({
  ircGetIrcRows: vi.fn(),
  ircGetNickBasedStatistics: vi.fn()
}));
vi.mock("hooks/useApiHook", () => ({ useApiHook: () => ({ ircApi: api }) }));
vi.mock("framework/AppContentWrapper", () => ({
  AppContentWrapper: ({ children, leftMenu }) => <div>{leftMenu}{children}</div>
}));
vi.mock("@mui/x-data-grid", () => ({
  DataGrid: (props) => <div>
    <span>Page {props.page}</span>
    <button onClick={() => props.onPageChange(props.page + 1)}>Next page</button>
    <button onClick={() => props.onPageSizeChange(30)}>30 per page</button>
    <button onClick={() => props.onSortModelChange([{ field: "timeStamp", sort: "desc" }])}>Sort rows</button>
    {props.rows.map((row) => <span key={row.id}>{row.message}</span>)}
  </div>
}));

const statistics = (channelId: string, nicks = ["topNick", "anotherNick"]) => ({
  channelId,
  rows: { labels: nicks, identifiers: [0, 1], dataSets: [{ label: "channel", values: [100, 50] }] }
});

beforeEach(() => {
  api.ircGetIrcRows.mockResolvedValue({ rows: [], totalRows: 200 });
  api.ircGetNickBasedStatistics.mockImplementation(({ channelId }) => Promise.resolve(statistics(channelId)));
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

function renderView(cached = false) {
  const store = createStore(appRootReducer);
  store.dispatch(userActions.selectChannel("channel-1"));
  if (cached) store.dispatch(ircActions.storeChannelOverviewStatistics(statistics("channel-1")));
  render(<Provider store={store}>
    <MemoryRouter initialEntries={["/browse?start=01.01.2026&end=31.01.2026"]}>
      <LocalizationProvider dateAdapter={AdapterMoment}>
        <BrowseView />
      </LocalizationProvider>
    </MemoryRouter>
  </Provider>);
  return store;
}

async function clickButton(name: string) {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
}

test("suggests channel nicks, searches selected or typed nicks, and preserves filters when paging and sorting", async () => {
  renderView();
  await waitFor(() => expect(api.ircGetNickBasedStatistics).toHaveBeenCalledWith(
    { channelId: "channel-1" }, expect.anything()
  ));
  const nick = screen.getByRole("combobox", { name: "Nick" });
  await clickButton("Open");
  fireEvent.click(await screen.findByRole("option", { name: "topNick" }));
  await clickButton("Search");
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenLastCalledWith(
    expect.objectContaining({ criteriaNick: "topNick", criteriaPage: 0 }), expect.anything()
  ));
  await clickButton("Next page");
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenLastCalledWith(
    expect.objectContaining({ criteriaNick: "topNick", criteriaPage: 1 }), expect.anything()
  ));

  fireEvent.change(nick, { target: { value: "manual[nick]" } });
  await clickButton("Search");
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenLastCalledWith(
    expect.objectContaining({ criteriaNick: "manual[nick]", criteriaPage: 0 }), expect.anything()
  ));
  await clickButton("30 per page");
  await clickButton("Sort rows");
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenLastCalledWith(
    expect.objectContaining({
      criteriaNick: "manual[nick]", criteriaPage: 0, criteriaPageSize: 30,
      criteriaSortColumn: "timeStamp", criteriaIsAscendingOrder: false
    }), expect.anything()
  ));

  fireEvent.click(screen.getByTitle("Clear"));
  await clickButton("Search");
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenLastCalledWith(
    expect.objectContaining({ criteriaNick: undefined, criteriaPage: 0 }), expect.anything()
  ));
});

test("reuses cached nicks and resets the nick filter and suggestions when changing channels", async () => {
  const store = renderView(true);
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenCalledTimes(1));
  expect(api.ircGetNickBasedStatistics).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("combobox", { name: "Nick" }), { target: { value: "topNick" } });
  await clickButton("Search");
  api.ircGetNickBasedStatistics.mockResolvedValue(statistics("channel-2", ["newNick"]));
  await act(async () => { store.dispatch(userActions.selectChannel("channel-2")); });
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenLastCalledWith(
    expect.objectContaining({ criteriaChannelId: "channel-2", criteriaPage: 0 }), expect.anything()
  ));
  expect(api.ircGetIrcRows.mock.lastCall[0].criteriaNick).toBeUndefined();
  expect(screen.getByRole("combobox", { name: "Nick" })).toHaveValue("");
  await clickButton("Open");
  expect(await screen.findByRole("option", { name: "newNick" })).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "topNick" })).not.toBeInTheDocument();
});

test("manual entry works when the channel has no nick statistics", async () => {
  api.ircGetNickBasedStatistics.mockResolvedValue(statistics("channel-1", []));
  renderView();
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByRole("combobox", { name: "Nick" }), { target: { value: "unlisted" } });
  await clickButton("Search");
  await waitFor(() => expect(api.ircGetIrcRows).toHaveBeenLastCalledWith(
    expect.objectContaining({ criteriaNick: "unlisted" }), expect.anything()
  ));
});
