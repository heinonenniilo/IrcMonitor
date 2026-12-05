import { Box } from "@mui/material";
import { ircActions } from "actions/ircActions";
import { StatisticsVmBase, YearlyStatisticsVm } from "api";
import { BarChartComponent } from "components/BarChartComponent";
import { YearlyViewMenu } from "components/YearlyViewMenu";
import { years } from "constants/conts";
import { AppContentWrapper } from "framework/AppContentWrapper";
import { useApiHook } from "hooks/useApiHook";
import moment from "moment";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getChannels, getSelectecChannel } from "reducers/userReducer";
import { dateFormat } from "utilities/dateUtils";
import { routes } from "utilities/routes";

export const YearlyStatisticsView: React.FC = () => {
  const { year } = useParams<{ year: string }>();
  const selectedChannel = useSelector(getSelectecChannel);
  const channels = useSelector(getChannels);
  const selectedYear = year ? parseInt(year, 10) : undefined;
  const [searchParams, setSearchParams] = useSearchParams();
  const yearTo = Number(searchParams.get("yearTo"));
  const selectedYearTo = years.includes(yearTo) && yearTo >= selectedYear ? yearTo : undefined;
  const [yearlyResponse, setYearlyResponse] = useState<YearlyStatisticsVm | undefined>(undefined);
  const [nickResponse, setNickResponse] = useState<StatisticsVmBase | undefined>(undefined);
  const [hourlyResponse, setHourlyResponse] = useState<StatisticsVmBase | undefined>(undefined);
  const [isLoadingYearlyData, setIsLoadingYearlyData] = useState<boolean>(false);
  const [isLoadingNickData, setIsLoadingNickData] = useState<boolean>(false);
  const [isLoadingHourlyData, setIsLoadingHourlyData] = useState<boolean>(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const apiHook = useApiHook();
  useEffect(() => {
    if (selectedYear !== undefined && selectedChannel && apiHook.ircApi) {
      setIsLoadingYearlyData(true);
      apiHook.ircApi
        .ircGetYearlyStatistics({
          year: selectedYear,
          channelId: selectedChannel,
          yearTo: selectedYearTo
        })
        .then((res) => {
          setYearlyResponse(res);
          setIsLoadingYearlyData(false);
        })
        .catch((er) => {
          setIsLoadingYearlyData(false);
          console.error(er);
        });
    }
  }, [selectedYear, selectedYearTo, selectedChannel, apiHook.ircApi]);

  useEffect(() => {
    if (selectedYear !== undefined && selectedChannel && apiHook.ircApi) {
      setIsLoadingNickData(true);
      setIsLoadingHourlyData(true);
      apiHook.ircApi
        .ircGetNickBasedStatistics({
          channelId: selectedChannel,
          year: selectedYear
        })
        .then((res) => {
          setNickResponse(res);
          setIsLoadingNickData(false);
          dispatch(ircActions.storeChannelYearlyStatistics(res));
        })
        .catch((er) => {
          console.error(er);
          setIsLoadingNickData(false);
        });

      apiHook.ircApi
        .ircGetHourlyStatistics({ channelId: selectedChannel, year: selectedYear })
        .then((res) => {
          setHourlyResponse(res);
          setIsLoadingHourlyData(false);
        })
        .catch((er) => {
          console.error(er);
          setIsLoadingHourlyData(false);
        });
    }
  }, [selectedYear, selectedChannel, apiHook.ircApi, dispatch]);

  const handleUserClick = (index: number) => {
    const correspondingUser = nickResponse?.rows.labels[index];

    if (correspondingUser) {
      dispatch(ircActions.storeSelectedNicks([correspondingUser]));
      navigate(`${routes.nickOverView}/${year}`);
    }
  };

  const monthlyPoints = yearlyResponse?.rows.dataSets.flatMap((dataSet, yearIndex) =>
    yearlyResponse.rows.identifiers.map((month, monthIndex) => ({
      year: yearlyResponse.year + yearIndex,
      month,
      label: `${month}/${yearlyResponse.year + yearIndex}`,
      value: dataSet.values[monthIndex]
    }))
  );
  const monthlyRows = monthlyPoints
    ? {
        labels: monthlyPoints.map((point) => point.label),
        identifiers: monthlyPoints.map((point) => point.month),
        dataSets: [{
          label: yearlyResponse.channel,
          values: monthlyPoints.map((point) => point.value)
        }]
      }
    : undefined;

  const handleMonthClick = (index: number) => {
    const correspondingMonth = monthlyPoints?.[index];

    if (correspondingMonth) {
      const startMoment = moment({
        year: correspondingMonth.year,
        month: correspondingMonth.month - 1,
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
        { text: selectedYearTo === undefined ? year : `${year}–${selectedYearTo}` }
      ]}
      isLoading={isLoadingYearlyData || isLoadingNickData || isLoadingHourlyData}
      leftMenu={
        <YearlyViewMenu
          years={years}
          selectedYear={selectedYear}
          selectedYearTo={selectedYearTo}
          onChangeYearTo={(yearTo) => {
            const params = new URLSearchParams(searchParams);
            if (yearTo === undefined) {
              params.delete("yearTo");
            } else {
              params.set("yearTo", yearTo.toString());
            }
            setSearchParams(params);
          }}
          onChangeYear={(year) => {
            navigate(`${routes.statistics}/${year}`);
          }}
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
          rows={hourlyResponse?.rows}
          dataSetLabel={yearlyResponse?.channel ?? ""}
          chartTitle={"Hourly statistics"}
        />
        <BarChartComponent
          rows={nickResponse?.rows}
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
          rows={monthlyRows}
          dataSetLabel={yearlyResponse?.channel ?? ""}
          chartTitle={"Monthly statistics"}
          showPointerOnHover
          onClick={handleMonthClick}
        />
      </Box>
    </AppContentWrapper>
  );
};
