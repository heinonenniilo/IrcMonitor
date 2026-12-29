import { Box } from "@mui/material";
import { ircActions } from "actions/ircActions";
import { BarChartReturnModel, YearlyStatisticsVm } from "api";
import { BarChartComponent } from "components/BarChartComponent";
import { YearlyViewMenu } from "components/YearlyViewMenu";
import { years } from "constants/conts";
import { AppContentWrapper } from "framework/AppContentWrapper";
import { useApiHook } from "hooks/useApiHook";
import { useStatisticsYears } from "hooks/useStatisticsYears";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  getChannelYearlyNicks,
  getSelectedNicks,
  getYearlyNicksWithCount
} from "reducers/ircReducer";
import { getChannels, getSelectecChannel } from "reducers/userReducer";
import { routes, statisticsYearsSearch } from "utilities/routes";

export const NickStatisticsYear: React.FC = () => {
  const { selectedYears, setSelectedYears } = useStatisticsYears();
  const dispatch = useDispatch();

  const [yearlyResponse, setYearlyResponse] = useState<YearlyStatisticsVm | undefined>(undefined);
  const [hourlyRows, setHourlyRows] = useState<BarChartReturnModel>();
  const [isLoadingYearlyStatistics, setIsLoadingYearlyStatistics] = useState(false);
  const [isLoadingHourlyData, setIsLoadingHourlyData] = useState(false);

  const channels = useSelector(getChannels);

  const selectedChannel = useSelector(getSelectecChannel);
  const channelYearlyStatistics = useSelector(getChannelYearlyNicks);
  const selectedNicks = useSelector(getSelectedNicks);
  const yearlyNicksWithCount = useSelector(getYearlyNicksWithCount);

  const apiHook = useApiHook();

  const matchingChannel = channels?.find((c) => c.guid === selectedChannel);
  const cachedYears = channelYearlyStatistics?.years;
  const hasCachedNicks = channelYearlyStatistics?.channelId === selectedChannel &&
    cachedYears?.length === selectedYears.length &&
    selectedYears.every((year, index) => year === cachedYears[index]);

  useEffect(() => {
    const { ircApi } = apiHook;
    setYearlyResponse(undefined);
    setHourlyRows(undefined);
    if (!ircApi || !selectedNicks.length || !selectedChannel || !selectedYears.length) {
      setIsLoadingYearlyStatistics(false);
      setIsLoadingHourlyData(false);
      return;
    }

    const controller = new AbortController();
    const filters = { channelId: selectedChannel, nick: selectedNicks };
    setIsLoadingYearlyStatistics(true);
    setIsLoadingHourlyData(true);

    ircApi.ircGetYearlyStatistics({ ...filters, years: selectedYears }, { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setYearlyResponse(response);
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingYearlyStatistics(false);
      });

    ircApi.ircGetHourlyStatistics({ ...filters, years: selectedYears }, { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setHourlyRows(response.rows);
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingHourlyData(false);
      });

    return () => controller.abort();
  }, [apiHook.ircApi, selectedNicks, selectedChannel, selectedYears]);

  useEffect(() => {
    const { ircApi } = apiHook;
    if (!ircApi || !selectedChannel || !selectedYears.length || hasCachedNicks) {
      return;
    }

    const controller = new AbortController();
    ircApi.ircGetNickBasedStatistics({ channelId: selectedChannel, years: selectedYears }, { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) {
          dispatch(ircActions.storeChannelYearlyStatistics(response));
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      });

    return () => controller.abort();
  }, [apiHook.ircApi, dispatch, hasCachedNicks, selectedChannel, selectedYears]);

  return (
    <AppContentWrapper
      titleParts={[
        {
          text: matchingChannel?.name,
          to: routes.statistics
        },
        { text: "nicks", to: `${routes.nickOverView}` },
        {
          text: selectedYears.join(", "),
          to: `${routes.yearlyStatistics}?${statisticsYearsSearch(selectedYears)}`
        }
      ]}
      isLoading={isLoadingYearlyStatistics || isLoadingHourlyData}
      leftMenu={
        <YearlyViewMenu
          years={years}
          onChangeYears={setSelectedYears}
          selectedYears={selectedYears}
          nicks={hasCachedNicks ? yearlyNicksWithCount : undefined}
          selectedNicks={selectedNicks}
          onChangeNick={(newNick: string, selected: boolean) => {
            if (selected) {
              dispatch(ircActions.storeSelectedNicks([...selectedNicks, newNick]));
            } else {
              dispatch(ircActions.storeSelectedNicks(selectedNicks.filter((s) => s !== newNick)));
            }
          }}
        />
      }
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          flexGrow: {
            xs: 1
          },
          columnGap: {
            xl: 3
          },
          "& > *": {
            maxHeight: "40%"
          }
        }}
      >
        <BarChartComponent
          rows={hourlyRows}
          dataSetLabel={"Hour"}
          chartTitle="Hourly statistics"
          onClick={undefined}
        />
        <BarChartComponent
          rows={yearlyResponse?.rows}
          dataSetLabel={"Month"}
          chartTitle="Rows per month"
          onClick={undefined}
          showPointerOnHover
        />
      </Box>
    </AppContentWrapper>
  );
};
