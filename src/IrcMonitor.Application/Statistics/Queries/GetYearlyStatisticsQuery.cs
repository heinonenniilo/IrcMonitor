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
    public GetYearlyStatisticsQuery(List<int> years, Guid channelId, List<string> nick)
    {
        Years = years;
        ChannelId = channelId;
        Nick = nick;
    }

    public List<int> Years { get; set; }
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

        var channel = await _context.IrcChannels.FirstOrDefaultAsync(x => x.Guid == request.ChannelId, cancellationToken) ?? throw new NotFoundException();

        if (!_identityService.HasAccessToChannel(channel.Id))
        {
            throw new ForbiddenAccessException();
        }

        var years = (request.Years ?? new List<int>()).Distinct().OrderBy(y => y).ToList();

        var query = _context.TimeGroupedRows.Where(x => x.ChannelId == channel.Id && years.Contains(x.Year));

        var hasNickFilter = false;
        if (request.Nick != null && request.Nick.Any())
        {
            hasNickFilter = true;
            query = query.Where(x => request.Nick.Contains(x.Nick));
        }

        var periods = years.SelectMany(year => Enumerable.Range(1, 12).Select(month => (Year: year, Month: month))).ToList();
        var labels = periods.Select(p => years.Count == 1
            ? CultureInfo.CurrentCulture.DateTimeFormat.GetMonthName(p.Month)
            : $"{p.Year}/{p.Month:D2}").ToList();
        var identifiers = periods.Select(p => p.Year * 100 + p.Month).ToList();

        var grouped = await query.GroupBy(x => new { x.Year, x.Nick, x.Month }).Select(d => new
        {
            d.Key.Year,
            d.Key.Month,
            d.Key.Nick,
            Count = d.Sum(r => r.Count)
        }).ToListAsync(cancellationToken);

        var seriesNames = hasNickFilter ? request.Nick : new List<string> { channel.Name };

        var datasets = seriesNames.Select(name => new BarCharDataSet()
        {
            Label = name,
            Values = periods.Select(p => grouped
                .Where(d => d.Year == p.Year && d.Month == p.Month && (!hasNickFilter || d.Nick.ToLower() == name.ToLower()))
                .Sum(d => d.Count)).ToList()
        }).ToList();

        return new YearlyStatisticsVm()
        {
            Channel = channel.Name,
            ChannelId = channel.Guid,
            Years = years,
            Rows = new BarChartReturnModel()
            {
                Labels = labels,
                Identifiers = identifiers,
                DataSets = datasets
            }
        };
    }
}



