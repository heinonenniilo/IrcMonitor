using AutoMapper;
using FluentAssertions;
using IrcMonitor.Application.Common.Exceptions;
using IrcMonitor.Application.Common.Interfaces;
using IrcMonitor.Application.Common.Mappings;
using IrcMonitor.Application.Irc.Queries;
using IrcMonitor.Domain.Entities;
using IrcMonitor.Infrastructure.Persistence;
using IrcMonitor.Infrastructure.Persistence.Interceptors;
using IrcMonitor.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Moq;
using NUnit.Framework;

namespace IrcMonitor.Application.UnitTests.Irc;

public class GetIrcRowsQueryTests
{
    private ApplicationDbContext _context = null!;
    private Mock<IIdentityService> _identity = null!;
    private GetIrcRowsQueryHandler _handler = null!;
    private IrcChannel _channel = null!;
    private readonly DateTime _from = new(2026, 1, 1);
    private readonly DateTime _to = new(2026, 1, 31);

    [SetUp]
    public async Task SetUp()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var interceptor = new AuditableEntitySaveChangesInterceptor(
            Mock.Of<ICurrentUserService>(), Mock.Of<IDateTime>());
        _context = new ApplicationDbContext(options, interceptor);
        _channel = new IrcChannel { Guid = Guid.NewGuid(), Name = "channel" };
        var otherChannel = new IrcChannel { Guid = Guid.NewGuid(), Name = "other" };
        _context.IrcChannels.AddRange(_channel, otherChannel);
        _context.IrcRows.AddRange(
            Row(_channel, "nick[1]", _from),
            Row(_channel, "nick[1]", _to),
            Row(_channel, "nick[1]", _from.AddDays(-1)),
            Row(_channel, "nick[1]", _to.AddDays(1)),
            Row(_channel, "nick[1]-other", _from),
            Row(otherChannel, "nick[1]", _from));
        await _context.SaveChangesAsync();
        _identity = new Mock<IIdentityService>();
        _identity.Setup(x => x.HasAccessToChannel(_channel.Id)).Returns(true);
        var mapper = new MapperConfiguration(c => c.AddProfile<MappingProfile>()).CreateMapper();
        _handler = new GetIrcRowsQueryHandler(_context, mapper, _identity.Object, new PaginationService<IrcRow>());
    }

    [TearDown]
    public void TearDown() => _context.Dispose();

    [Test]
    public async Task FiltersExactNickWithinChannelAndDatesBeforeCountingAndPaging()
    {
        var criteria = Criteria("nick[1]");
        criteria.PageSize = 1;
        var first = await _handler.Handle(new GetIrcRowsQuery { Criteria = criteria }, default);
        criteria.Page = 1;
        var second = await _handler.Handle(new GetIrcRowsQuery { Criteria = criteria }, default);

        first.TotalRows.Should().Be(2);
        second.TotalRows.Should().Be(2);
        first.Rows.Should().ContainSingle().Which.Nick.Should().Be("nick[1]");
        first.Rows[0].TimeStamp.Should().Be(_from);
        second.Rows.Should().ContainSingle().Which.TimeStamp.Should().Be(_to);
    }

    [TestCase(null, 3)]
    [TestCase("", 3)]
    [TestCase("   ", 3)]
    [TestCase("missing", 0)]
    public async Task SupportsNoNickFilterAndUnknownNicks(string? nick, int expectedCount)
    {
        var result = await _handler.Handle(new GetIrcRowsQuery { Criteria = Criteria(nick) }, default);

        result.TotalRows.Should().Be(expectedCount);
        result.Rows.Should().HaveCount(expectedCount);
    }

    [Test]
    public async Task NickFilterDoesNotBypassChannelAccess()
    {
        _identity.Setup(x => x.HasAccessToChannel(_channel.Id)).Returns(false);

        var act = () => _handler.Handle(new GetIrcRowsQuery { Criteria = Criteria("nick[1]") }, default);

        await act.Should().ThrowAsync<ForbiddenAccessException>();
    }

    private GetIrcRowsCriteria Criteria(string? nick) => new()
    {
        ChannelId = _channel.Guid,
        Nick = nick,
        From = _from,
        To = _to,
        PageSize = 100,
        SortColumn = nameof(IrcRow.TimeStamp),
        IsAscendingOrder = true
    };

    private static IrcRow Row(IrcChannel channel, string nick, DateTime timestamp) => new()
    {
        Channel = channel,
        Nick = nick,
        TimeStamp = timestamp,
        Message = "message"
    };
}
