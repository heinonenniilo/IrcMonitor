export const routes = {
  main: "/",
  browse: "/browse",
  processedLogFiles: "/management/processed-log-files",
  statistics: "/statistics",
  nickOverView: "/statistics/nicks",
  nickYearly: "/statistics/nicks/yearly",
  yearlyStatistics: "/statistics/yearly"
};

export function statisticsYearsSearch(years: number[]): string {
  return new URLSearchParams([...years].sort((a, b) => a - b).map((year) => ["years", String(year)])).toString();
}
