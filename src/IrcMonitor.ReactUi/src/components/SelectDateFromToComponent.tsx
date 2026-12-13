import { Autocomplete, Box, Button, TextField } from "@mui/material";
import { DesktopDatePicker } from "@mui/x-date-pickers";
import React, { useEffect, useState } from "react";
import moment from "moment";
import { IrcGetIrcRowsRequest } from "api";

export interface SelectDateFromToComponentProps {
  onSearch: (from: Date, to: Date, channelId: string, nick?: string) => void;
  channelId: string | undefined;
  criteria: IrcGetIrcRowsRequest;
  nicks: string[];
}

export const SelectDateFromToComponent: React.FC<SelectDateFromToComponentProps> = ({
  onSearch,
  channelId,
  criteria,
  nicks
}) => {
  const [fromDate, setFromDate] = useState<moment.Moment>(moment().add(-5, "M"));
  const [toDate, setToDate] = useState<moment.Moment>(moment());
  const [nick, setNick] = useState("");

  useEffect(() => {
    setFromDate(moment(criteria.criteriaFrom));
    setToDate(moment(criteria.criteriaTo));
    setNick(criteria.criteriaNick ?? "");
  }, [criteria]);

  return (
    <Box display={"flex"} flexDirection={"column"} width={"100%"} justifyContent={"space-between"}>
      <Box mt={2}>
        <DesktopDatePicker
          label="From"
          inputFormat="DD.MM.YYYY"
          value={fromDate}
          onChange={(value) => {
            if (value) {
              setFromDate((value as moment.Moment).utc(true).startOf("day"));
            }
          }}
          renderInput={(params) => <TextField {...params} />}
        />
      </Box>

      <Box mt={2}>
        <DesktopDatePicker
          label="To"
          inputFormat="DD.MM.YYYY"
          value={toDate}
          onChange={(value) => {
            if (value) {
              setToDate((value as moment.Moment).utc(true).endOf("day"));
            }
          }}
          renderInput={(params) => <TextField {...params} />}
        />
      </Box>
      <Box mt={2}>
        <Autocomplete
          freeSolo
          forcePopupIcon
          options={nicks}
          value={nick || null}
          inputValue={nick}
          onInputChange={(_, value) => setNick(value)}
          onChange={(_, value) => setNick(value ?? "")}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Nick"
              helperText="Choose or type a nick. Leave empty for all nicks."
            />
          )}
        />
      </Box>
      <Box mt={2}>
        <Button
          variant="outlined"
          disabled={!channelId}
          onClick={() => {
            onSearch(fromDate.toDate(), toDate.toDate(), channelId, nick || undefined);
          }}
        >
          Search
        </Button>
      </Box>
    </Box>
  );
};
