using IrcMonitor.Application.Statistics.Base;

namespace IrcMonitor.Application.Statistics.Queries;
public class YearlyStatisticsVm: StatisticsVmBase
{
    public string Channel { get; set; }
    public int YearTo { get; set; }
}
