import {
  DataGrid,
  GridColDef,
  GridRowsProp,
  GridSortModel,
  GridValueGetterParams
} from "@mui/x-data-grid";
import { GetIrcRowsVm, IrcGetIrcRowsRequest } from "api";
import { SelectDateFromToComponent } from "components/SelectDateFromToComponent";
import { AppContentWrapper } from "framework/AppContentWrapper";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { getSelectecChannel } from "reducers/userReducer";
import { getChannelOverviewNicks } from "reducers/ircReducer";
import { ircActions } from "actions/ircActions";
import moment from "moment";
import { useApiHook } from "hooks/useApiHook";
import { useSearchParams } from "react-router-dom";
import { dateFormat } from "utilities/dateUtils";
import { useMediaQuery, useTheme } from "@mui/material";
import { alpha } from "@mui/material/styles";

const defaultPageSize = 100;
const timeStampColumn = "timeStamp";

const defaultCriteria: IrcGetIrcRowsRequest = {
  criteriaSortColumn: timeStampColumn,
  criteriaIsAscendingOrder: true,
  criteriaPage: 0,
  criteriaPageSize: defaultPageSize,
  criteriaFrom: moment().add(-1, "M").toDate(),
  criteriaTo: moment().toDate()
};

export const BrowseView: React.FC = () => {
  const useApi = useApiHook();
  const channelId = useSelector(getSelectecChannel);
  const overviewNicks = useSelector(getChannelOverviewNicks);
  const dispatch = useDispatch();
  const [rows, setRows] = useState<GridRowsProp>([]);
  const rowsRequest = useRef<AbortController>();
  const searchContext = useRef<{ channelId: string; start: string | null; end: string | null }>();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const theme = useTheme();
  const drawDesktop = useMediaQuery(theme.breakpoints.up("lg"));

  const [pageSize, setPageSize] = useState(defaultPageSize);

  let [searchParams] = useSearchParams();

  const [response, setResponse] = useState<GetIrcRowsVm | undefined>();

  const [criteria, setCriteria] = useState<IrcGetIrcRowsRequest | undefined>({
    ...defaultCriteria
  });

  const handleFetchRows = useCallback(
    (criteria: IrcGetIrcRowsRequest) => {
      const api = useApi.ircApi;
      if (!api) {
        return;
      }
      rowsRequest.current?.abort();
      const controller = new AbortController();
      rowsRequest.current = controller;
      setCriteria(criteria);

      setIsLoading(true);
      api
        .ircGetIrcRows(criteria, { signal: controller.signal })
        .then((res) => {
          if (controller.signal.aborted) return;
          setRows(res.rows);
          setResponse(res);
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          console.error(err);
        })
        .finally(() => {
          if (controller.signal.aborted) return;
          setIsLoading(false);
        });
    },
    [useApi.ircApi]
  );

  const startString = searchParams.get("start");
  const endString = searchParams.get("end");

  useEffect(() => {
    setRows([]);
    setResponse(undefined);
    setIsLoading(false);
    if (channelId && useApi.ircApi) {
      const previous = searchContext.current;
      searchContext.current = { channelId, start: startString, end: endString };
      if (previous?.channelId === channelId && previous.start === startString && previous.end === endString) {
        handleFetchRows(criteria);
      } else if (startString && endString) {
        const momentStart = moment(startString, dateFormat).startOf("day");
        const momentEnd = moment(endString, dateFormat).endOf("day");
        handleFetchRows({
          ...defaultCriteria,
          criteriaPageSize: pageSize,
          criteriaChannelId: channelId,
          criteriaFrom: momentStart.startOf("day").toDate(),
          criteriaTo: momentEnd.endOf("day").toDate()
        });
      } else {
        handleFetchRows({
          ...defaultCriteria,
          criteriaPageSize: pageSize,
          criteriaChannelId: channelId
        });
      }
    }
    return () => rowsRequest.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startString, endString, channelId, handleFetchRows, useApi.ircApi]);

  useEffect(() => {
    if (!useApi.ircApi || !channelId || overviewNicks?.channelId === channelId) return;
    const controller = new AbortController();
    useApi.ircApi
      .ircGetNickBasedStatistics({ channelId }, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          dispatch(ircActions.storeChannelOverviewStatistics(res));
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) console.error(err);
      });
    return () => controller.abort();
  }, [useApi.ircApi, channelId, overviewNicks?.channelId, dispatch]);

  const columns: GridColDef[] = [
    {
      field: "timeStamp",
      headerName: "Timestamp",
      minWidth: 170,
      sortable: true,
      filterable: false,
      valueGetter: (params: GridValueGetterParams) => {
        return moment(params.value).format("DD.MM.YYYY HH:mm:ss");
      }
    },
    { field: "nick", headerName: "Nick", minWidth: 100, sortable: false, filterable: false },
    {
      field: "message",
      headerName: "Message",
      minWidth: 150,
      sortable: false,
      flex: 1,
      filterable: false
    }
  ];

  return (
    <AppContentWrapper
      titleParts={[{ text: "Browse" }]}
      leftMenu={
        <SelectDateFromToComponent
          key={channelId}
          channelId={channelId}
          nicks={overviewNicks && overviewNicks.channelId === channelId ? overviewNicks.rows.labels : []}
          onSearch={(from: Date, to: Date, channelId: string, nick?: string) => {
            handleFetchRows({
              ...criteria,
              criteriaChannelId: channelId,
              criteriaFrom: from,
              criteriaTo: to,
              criteriaNick: nick,
              criteriaPage: 0
            });
          }}
          criteria={criteria}
        />
      }
    >
      <DataGrid
        sx={(theme) => ({
          fontFamily: 'Consolas, "Liberation Mono", monospace',
          '& .MuiDataGrid-cell': {
            borderBottom: `1px solid ${alpha(theme.palette.text.primary, 0.25)}`
          },
          '& .MuiDataGrid-cell[data-field="timeStamp"]': { color: "text.secondary" },
          '& .MuiDataGrid-cell[data-field="nick"]': { color: "secondary.main" }
        })}
        rows={rows}
        rowCount={response?.totalRows ?? 0}
        page={criteria?.criteriaPage ?? 0}
        rowsPerPageOptions={[30, 50, 100]}
        onPageSizeChange={(pageSize: number) => {
          setPageSize(pageSize);
          handleFetchRows({ ...criteria, criteriaPage: 0, criteriaPageSize: pageSize });
        }}
        paginationMode="server"
        sortingMode="server"
        initialState={{
          sorting: {
            sortModel: [{ field: timeStampColumn, sort: "asc" }]
          }
        }}
        density="compact"
        getRowHeight={drawDesktop ? undefined : () => "auto"}
        pageSize={pageSize}
        onSortModelChange={(model: GridSortModel) => {
          if (model.length === 1) {
            const sortItem = model[0];
            handleFetchRows({
              ...criteria,
              criteriaPage: 0,
              criteriaSortColumn: sortItem.field,
              criteriaIsAscendingOrder: sortItem.sort === "asc"
            });
          } else {
            handleFetchRows({ ...criteria, criteriaPage: 0, criteriaChannelId: channelId });
          }
        }}
        onPageChange={(page: number) => {
          handleFetchRows({ ...criteria, criteriaPage: page, criteriaChannelId: channelId });
        }}
        columns={columns}
        loading={isLoading}
        pagination
      />
    </AppContentWrapper>
  );
};
