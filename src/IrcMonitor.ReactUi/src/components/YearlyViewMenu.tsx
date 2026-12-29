import CloseIcon from "@mui/icons-material/Close";
import { Box, FormControl, IconButton, InputAdornment, InputLabel, MenuItem, Select, Tooltip } from "@mui/material";
import React, { useState } from "react";
import { getFormattedNumber } from "utilities/numberFormatterUtils";

export interface NickWithCount {
  nick: string;
  count: number;
}

export interface YearlyViewMenuProps {
  years?: number[];
  nicks?: NickWithCount[];

  selectedYears?: number[];
  allowEmptyYears?: boolean;
  selectedNicks?: string[];
  onChangeYears?: (years: number[]) => void;
  onChangeNick?: (nick: string, select: boolean) => void;
}

export const YearlyViewMenu: React.FC<YearlyViewMenuProps> = ({
  years,
  nicks,
  selectedYears,
  allowEmptyYears = false,
  selectedNicks,
  onChangeYears,
  onChangeNick
}) => {
  const [isNickMenuOpen, setIsNickMenuOpen] = useState(false);
  return (
    <>
      {years?.length > 0 && selectedYears ? (
        <FormControl fullWidth>
          <InputLabel id="years-select-label" shrink={allowEmptyYears || undefined}>Years</InputLabel>
          <Select<number[]>
            labelId="years-select-label"
            id="years-select"
            label="Years"
            multiple
            displayEmpty={allowEmptyYears}
            value={selectedYears}
            endAdornment={allowEmptyYears && selectedYears.length > 0 ? (
              <InputAdornment position="end" sx={{ mr: 2 }}>
                <IconButton size="small" aria-label="Clear year filter" onClick={() => onChangeYears?.([])}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : undefined}
            onChange={({ target: { value } }) => {
              const nextYears = typeof value === "string" ? value.split(",").map(Number) : value;
              if (allowEmptyYears || nextYears.length > 0) {
                onChangeYears?.(nextYears);
              }
            }}
            renderValue={(value) => value.length ? value.join(", ") : "All years"}
          >
            {years.map((year) => (
              <MenuItem key={year} value={year}>
                {year}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      ) : null}

      {nicks && nicks.length > 0 ? (
        <Box sx={{ mt: 4 }}>
          <Tooltip
            title={
              !isNickMenuOpen && selectedNicks.length > 0 ? selectedNicks?.join(", ") : undefined
            }
          >
            <FormControl fullWidth>
              <InputLabel id="nick-select-label">Nick</InputLabel>
              <Select
                labelId="nick-select-label"
                onOpen={() => {
                  console.log("open");
                  setIsNickMenuOpen(true);
                }}
                onClose={() => {
                  setIsNickMenuOpen(false);
                  console.log("Close");
                }}
                id="nick-select"
                value={selectedNicks}
                label="Nick"
                renderValue={(d) => {
                  return d.join(",");
                }}
                multiple
              >
                {nicks.map((row) => (
                  <MenuItem
                    value={row.nick}
                    key={`nick-${row.nick}`}
                    onClick={() => {
                      if (onChangeNick) {
                        const isInSelection = selectedNicks.some((s) => s === row.nick);
                        onChangeNick(row.nick, !isInSelection);
                      }
                    }}
                  >
                    {`${row.nick} (${getFormattedNumber(row.count)})`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Tooltip>
        </Box>
      ) : null}
    </>
  );
};
