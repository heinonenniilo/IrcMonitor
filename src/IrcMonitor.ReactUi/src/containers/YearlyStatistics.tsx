import { Box } from "@mui/material";
import { ircActions } from "actions/ircActions";
import { BarChartReturnModel, YearlyStatisticsVm } from "api";
import { BarChartComponent } from "components/BarChartComponent";
import { YearlyViewMenu } from "components/YearlyViewMenu";
import { years } from "constants/conts";
import { AppContentWrapper } from "framework/AppContentWrapper";
import { useApiHook } from "hooks/useApiHook";
import { useStatisticsYears } from "hooks/useStatisticsYears";
import moment from "moment";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { getChannels, getSelectecChannel } from "reducers/userReducer";
import { dateFormat } from "utilities/dateUtils";
import { routes, statisticsYearsSearch } from "utilities/routes";

export const YearlyStatisticsView: React.FC = () => {
  const { selectedYears, setSelectedYears } = useStatisticsYears();
  const selectedChannel = useSelector(getSelectecChannel);
  const channels = useSelector(getChannels);
  const [yearlyResponse, setYearlyResponse] = useState<YearlyStatisticsVm | undefined>(undefined);
  const [nickRows, setNickRows] = useState<BarChartReturnModel>();
  const [hourlyRows, setHourlyRows] = useState<BarChartReturnModel>();
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { ircApi } = useApiHook();
  useEffect(() => {
    setYearlyResponse(undefined);
    setNickRows(undefined);
    setHourlyRows(undefined);
    if (!selectedChannel || !ircApi) {
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    setIsLoading(true);

    const monthlyRequest = ircApi.ircGetYearlyStatistics({ years: selectedYears, channelId: selectedChannel }, { signal })
      .then((response) => {
        if (!signal.aborted) setYearlyResponse(response);
      });
    const nickRequest = ircApi.ircGetNickBasedStatistics({ channelId: selectedChannel, years: selectedYears }, { signal })
      .then((response) => {
        if (signal.aborted) return;

        setNickRows(response.rows);
        dispatch(ircActions.storeChannelYearlyStatistics(response));
      });
    const hourlyRequest = ircApi.ircGetHourlyStatistics({ channelId: selectedChannel, years: selectedYears }, { signal })
      .then((response) => {
        if (!signal.aborted) setHourlyRows(response.rows);
      });

    Promise.allSettled([monthlyRequest, nickRequest, hourlyRequest]).then((results) => {
      if (signal.aborted) return;

      for (const result of results) {
        if (result.status === "rejected") console.error(result.reason);
      }
      setIsLoading(false);
    });

    return () => controller.abort();
  }, [selectedYears, selectedChannel, ircApi, dispatch]);

  const handleUserClick = (index: number) => {
    const correspondingUser = nickRows?.labels[index];

    if (correspondingUser) {
      dispatch(ircActions.storeSelectedNicks([correspondingUser]));
      navigate({ pathname: routes.nickYearly, search: statisticsYearsSearch(selectedYears) });
    }
  };

  const handleMonthClick = (index: number) => {
    const yearMonth = yearlyResponse?.rows.identifiers[index];

    if (yearMonth) {
      const startMoment = moment({
        year: Math.floor(yearMonth / 100),
        month: (yearMonth % 100) - 1,
        day: 1
      });

      navigate(
        `${routes.browse}?start=${startMoment.format(dateFormat)}&end=${startMoment
          .add(1, "M")
          .add(-1, "day")
          .format(dateFormat)}`
      );
    }
  };

  const matchingChannel = channels?.find((c) => c.guid === selectedChannel);

  return (
    <AppContentWrapper
      titleParts={[
        { text: `${matchingChannel?.name}`, to: `${routes.statistics}` },
        { text: selectedYears.join(", ") }
      ]}
      isLoading={isLoading}
      leftMenu={
        <YearlyViewMenu
          years={years}
          selectedYears={selectedYears}
          onChangeYears={setSelectedYears}
        />
      }
    >
      <Box
        display={"flex"}
        justifyContent="space-evenly"
        width="100%"
        flexGrow={1}
        sx={{
          flexDirection: {
            xs: "column",
            xl: "row"
          },

          columnGap: {
            xl: 3
          },
          "& > *": {
            xl: {
              maxWidth: "50%",
              maxHeight: "50%"
            }
          }
        }}
      >
        <BarChartComponent
          rows={hourlyRows}
          dataSetLabel={yearlyResponse?.channel ?? ""}
          chartTitle={"Hourly statistics"}
        />
        <BarChartComponent
          rows={nickRows}
          dataSetLabel={"Nick"}
          chartTitle={"Nick statistics"}
          onClick={handleUserClick}
          showPointerOnHover
        />
      </Box>
      <Box
        display={"flex"}
        width="100%"
        flexDirection={"column"}
        flex={1}
        sx={{ maxHeight: { lg: "300px", xl: "50%" } }}
      >
        <BarChartComponent
          rows={yearlyResponse?.rows}
          dataSetLabel={yearlyResponse?.channel ?? ""}
          chartTitle={"Monthly statistics"}
          showPointerOnHover
          onClick={handleMonthClick}
        />
      </Box>
    </AppContentWrapper>
  );
};
