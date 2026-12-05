using System.Globalization;
using System.Linq.Dynamic.Core;
using IrcMonitor.Application.Common.Exceptions;
using IrcMonitor.Application.Common.Interfaces;
using IrcMonitor.Domain.Models;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace IrcMonitor.Application.Statistics.Queries;
public class GetYearlyStatisticsQuery: IRequest<YearlyStatisticsVm>
{
    public GetYearlyStatisticsQuery(int yearFrom, int yearTo, Guid channelId, List<string> nick)
    {
        YearFrom = yearFrom;
        YearTo = yearTo;
        ChannelId = channelId;
        Nick = nick;
    }

    public int YearFrom { get; set; }
    public int YearTo { get; set; }
    public Guid ChannelId { get; set; }
    public List<string> Nick { get; set; }
}


public class GetYearlyStatisticsQueryHandler : IRequestHandler<GetYearlyStatisticsQuery, YearlyStatisticsVm>
{
    private readonly IApplicationDbContext _context;
    private readonly IIdentityService _identityService;
    public GetYearlyStatisticsQueryHandler(IApplicationDbContext context, IIdentityService identityService)
    {
        _context = context;
        _identityService = identityService;
    }

    public async Task<YearlyStatisticsVm> Handle(GetYearlyStatisticsQuery request, CancellationToken cancellationToken)
    {

        var channel = await _context.IrcChannels.FirstOrDefaultAsync(x => x.Guid == request.ChannelId, cancellationToken);

        if (channel == null) {
            throw new NotFoundException();
        }

        if (!_identityService.HasAccessToChannel(channel.Id))
        {
            throw new ForbiddenAccessException();
        }

        var query = _context.TimeGroupedRows.Where(x => x.ChannelId == channel.Id && x.Year >= request.YearFrom && x.Year <= request.YearTo);

        var hasNickFilter = false;
        if (request.Nick != null && request.Nick.Any())
        {
            hasNickFilter = true;
            query = query.Where(x => request.Nick.Contains(x.Nick));
        }

        var months = Enumerable.Range(1, 12);
        var years = Enumerable.Range(request.YearFrom, Math.Max(request.YearTo - request.YearFrom + 1, 1)).ToList();
        if (hasNickFilter)
        {
            var grouped = await query.GroupBy(x => new { x.Nick, x.Year, x.Month }).Select(d => new
            {
                d.Key.Year,
                d.Key.Month,
                d.Key.Nick,
                Count = d.Sum(d => d.Count)
            }).ToListAsync(cancellationToken);

            var datasets = new List<BarCharDataSet>();

            request.Nick.ForEach(nick =>
            {
                foreach (var year in years)
                {
                    var values = new List<int>();
                    foreach (var month in months)
                    {
                        values.Add(grouped.Where(d => d.Nick.ToLower() == nick.ToLower() && d.Year == year && d.Month == month).Sum(d => d.Count));
                    }

                    datasets.Add(new BarCharDataSet()
                    {
                        Label = years.Count > 1 ? $"{nick} {year}" : nick,
                        Values = values
                    });
                }
            });

            var returnModel = new BarChartReturnModel()
            {
                DataSets = datasets,
                Labels = months.Select(CultureInfo.CurrentCulture.DateTimeFormat.GetMonthName).ToList(),
                Identifiers = months.ToList()
            };

            return new YearlyStatisticsVm()
            {
                Channel = channel.Name,
                Year = request.YearFrom,
                YearTo = request.YearTo,
                ChannelId = channel.Guid,
                Rows = returnModel
            };

        }
        else
        {
            var monthlyRows = await query.GroupBy(x => new { x.Year, x.Month }).Select(x => new
            {
                x.Key.Year,
                x.Key.Month,
                Count = x.Sum(x => x.Count)
            }).ToListAsync(cancellationToken);

            var identifiers = months.ToList();
            var labels = months.Select(CultureInfo.CurrentCulture.DateTimeFormat.GetMonthName).ToList();
            var datasets = years.Select(year => new BarCharDataSet()
            {
                Label = years.Count > 1 ? $"{channel.Name} {year}" : channel.Name,
                Values = months.Select(month => monthlyRows.Where(r => r.Year == year && r.Month == month).Sum(r => r.Count)).ToList()
            }).ToList();

            return new YearlyStatisticsVm()
            {
                ChannelId = channel.Guid,
                Year = request.YearFrom,
                YearTo = request.YearTo,
                Channel = channel.Name,
                Rows = new BarChartReturnModel()
                {
                    Labels = labels,
                    Identifiers = identifiers,
                    DataSets = datasets
                }
            };

        }

    }
}



