import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { years } from "constants/conts";
import { statisticsYearsSearch } from "utilities/routes";

export function useStatisticsYears(allowEmpty = false) {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedYears = useMemo(() => {
    const requestedYears = searchParams.getAll("years").map(Number);
    const matchingYears = years.filter((year) => requestedYears.includes(year));
    return allowEmpty || matchingYears.length ? matchingYears : years.slice(-1);
  }, [allowEmpty, searchParams]);

  return {
    selectedYears,
    setSelectedYears: (nextYears: number[]) => setSearchParams(statisticsYearsSearch(nextYears))
  };
}
