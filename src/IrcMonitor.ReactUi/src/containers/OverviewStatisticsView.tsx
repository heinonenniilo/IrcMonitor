import { Box } from "@mui/material";
import { ircActions } from "actions/ircActions";
import { IrcGetHourlyStatisticsRequest, StatisticsVmBase } from "api";
import { OverviewStatisticsVm } from "api/models/OverviewStatisticsVm";
import { BarChartComponent } from "components/BarChartComponent";
import { NickStatisticsDialog } from "components/NickStatisticsDialog";
import { YearlyViewMenu } from "components/YearlyViewMenu";
import { years } from "constants/conts";
import { AppContentWrapper } from "framework/AppContentWrapper";
import { useApiHook } from "hooks/useApiHook";
import { useStatisticsYears } from "hooks/useStatisticsYears";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router";
import { getSelectecChannel } from "reducers/userReducer";
import { routes, statisticsYearsSearch } from "utilities/routes";

export const OverViewStatisticsView: React.FC = () => {
  const selectedChannel = useSelector(getSelectecChannel);
  const { selectedYears, setSelectedYears } = useStatisticsYears(true);

  const [response, setResponse] = useState<OverviewStatisticsVm | undefined>(undefined);

  const [nickResponse, setNickResponse] = useState<StatisticsVmBase | undefined>(undefined);

  const [isLoadingOverViewData, setIsLoadingOverViewData] = useState<boolean>(false);
  const [isLoadingNickData, setIsLoadingNickData] = useState(false);
  const [userStatisticsRequest, setUserStatisticsRequest] = useState<
    IrcGetHourlyStatisticsRequest | undefined
  >(undefined);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const apiHook = useApiHook();

  useEffect(() => {
    if (selectedChannel && apiHook.ircApi) {
      const controller = new AbortController();
      const { signal } = controller;
      const filters = { channelId: selectedChannel, years: selectedYears.length ? selectedYears : undefined };
      setIsLoadingOverViewData(true);
      setIsLoadingNickData(true);

      apiHook.ircApi
        .ircGetNickBasedStatistics(filters, { signal })
        .then((res) => {
          if (signal.aborted) return;

          setNickResponse(res);
          if (!selectedYears.length) dispatch(ircActions.storeChannelOverviewStatistics(res));
          setIsLoadingNickData(false);
        })
        .catch((er) => {
          if (signal.aborted) return;

          console.error(er);
          setIsLoadingNickData(false);
        });

      apiHook.ircApi
        .ircGetOverviewStatistics(filters, { signal })
        .then((res) => {
          if (signal.aborted) return;

          setResponse(res);
          setIsLoadingOverViewData(false);
        })
        .catch((err) => {
          if (signal.aborted) return;

          setIsLoadingOverViewData(false);
          console.error(err);
        });

      return () => controller.abort();
    }
  }, [selectedChannel, selectedYears, apiHook.ircApi, dispatch]);

  const handleOnClickYear = (index: number) => {
    if (!response) {
      return;
    }

    const correspondingRow = response.rows.identifiers[index];

    if (correspondingRow) {
      navigate({ pathname: routes.yearlyStatistics, search: statisticsYearsSearch([correspondingRow]) });
    }
  };

  const handleOnClickUser = (index: number) => {
    const correspondingUser = nickResponse?.rows.labels[index];

    if (correspondingUser) {
      dispatch(ircActions.storeSelectedNicks([correspondingUser]));
      navigate(`${routes.nickOverView}`);
    }
  };

  return (
    <AppContentWrapper
      isLoading={isLoadingOverViewData || isLoadingNickData}
      titleParts={[{ text: `Overview statistics ${response?.channelName ?? ""}` }]}
      leftMenu={
        <Box sx={{ maxWidth: "304px" }}>
          <YearlyViewMenu years={years} selectedYears={selectedYears} onChangeYears={setSelectedYears} allowEmptyYears />
        </Box>
      }
    >
      <NickStatisticsDialog
        isOpen={userStatisticsRequest !== undefined}
        onClose={() => {
          setUserStatisticsRequest(undefined);
        }}
        params={userStatisticsRequest}
      />
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          flexGrow: {
            xs: 1
          },
          maxWidth: "100%",
          width: "100%",
          height: "100%",
          "& > *": {
            maxHeight: "50%"
          }
        }}
      >
        <BarChartComponent
          rows={response?.rows}
          dataSetLabel={response?.channelName ?? ""}
          chartTitle="Rows per year"
          onClick={handleOnClickYear}
          showPointerOnHover
        />
        <BarChartComponent
          rows={nickResponse?.rows}
          dataSetLabel={response?.channelName ?? ""}
          chartTitle="Nick based statistics"
          showPointerOnHover
          onClick={handleOnClickUser}
        />
      </Box>
    </AppContentWrapper>
  );
};
