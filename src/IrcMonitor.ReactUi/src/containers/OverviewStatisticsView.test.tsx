import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { createStore } from "redux";
import { vi } from "vitest";
import { userActions } from "actions/userActions";
import { getChannelOverviewNicks } from "reducers/ircReducer";
import { appRootReducer } from "setup/appRootReducer";
import { OverViewStatisticsView } from "./OverviewStatisticsView";

const api = vi.hoisted(() => ({
  ircGetOverviewStatistics: vi.fn(),
  ircGetNickBasedStatistics: vi.fn()
}));

vi.mock("hooks/useApiHook", () => ({ useApiHook: () => ({ ircApi: api }) }));
vi.mock("framework/AppContentWrapper", () => ({
  AppContentWrapper: ({ children, leftMenu }) => <>{leftMenu}{children}</>
}));
vi.mock("components/BarChartComponent", () => ({ BarChartComponent: () => null }));
vi.mock("components/NickStatisticsDialog", () => ({ NickStatisticsDialog: () => null }));

test("the overview filters both charts and clears the selection with the clear icon", async () => {
  const channelId = "channel-1";
  const statistics = {
    channelId,
    rows: { labels: ["nick"], identifiers: [0], dataSets: [{ label: "channel", values: [10] }] }
  };
  api.ircGetOverviewStatistics.mockResolvedValue(statistics);
  api.ircGetNickBasedStatistics.mockImplementation(async ({ years }) => ({ ...statistics, years }));

  const store = createStore(appRootReducer);
  store.dispatch(userActions.selectChannel(channelId));
  await act(async () => {
    render(
      <Provider store={store}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <OverViewStatisticsView />
        </MemoryRouter>
      </Provider>
    );
  });

  const yearSelect = screen.getByRole("combobox", { name: "Years" });
  expect(yearSelect).toHaveTextContent("All years");
  expect(api.ircGetOverviewStatistics.mock.lastCall[0].years).toBeUndefined();
  await act(async () => { fireEvent.mouseDown(yearSelect); });

  for (const year of [2009, 2012]) {
    await act(async () => { fireEvent.click(screen.getByRole("option", { name: String(year) })); });
  }
  expect(api.ircGetOverviewStatistics.mock.lastCall[0]).toEqual({ channelId, years: [2009, 2012] });
  expect(api.ircGetNickBasedStatistics.mock.lastCall[0]).toEqual({ channelId, years: [2009, 2012] });
  expect(getChannelOverviewNicks(store.getState()).years).toBeUndefined();

  await act(async () => { fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" }); });
  const clearFilter = await screen.findByRole("button", { name: "Clear year filter" });
  await act(async () => { fireEvent.click(clearFilter); });
  expect(api.ircGetOverviewStatistics.mock.lastCall[0].years).toBeUndefined();
  expect(api.ircGetNickBasedStatistics.mock.lastCall[0].years).toBeUndefined();
  expect(yearSelect).toHaveTextContent("All years");
});
