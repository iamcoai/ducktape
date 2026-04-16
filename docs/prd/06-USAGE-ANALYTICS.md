# USAGE ANALYTICS PRD — COCREATORS AI Native Workspace

## 1. Overview
Comprehensive analytics tracking for all AI interactions, agent activity, and system usage. Provides both real-time and historical insights.

## 2. Metrics Tracked

### 2.1 Token Usage
- Input tokens per request
- Output tokens per request
- Total tokens per session/agent/user
- Token efficiency (useful output vs total)

### 2.2 Cost Tracking
- Cost per request (based on OpenRouter pricing)
- Cost per agent, per user, per model
- Daily/weekly/monthly cost aggregation
- Budget alerts and limits

### 2.3 Agent Metrics
- Execution count per agent
- Average response time
- Success/failure rate
- Token consumption per agent
- Task completion rate (for task-oriented agents)

### 2.4 System Metrics
- Active sessions count
- Concurrent streaming connections
- API response times
- WebSocket connection health
- Database query performance

## 3. Dashboard Views

### 3.1 Overview Dashboard
- Total spend (current period)
- Total tokens consumed
- Active users count
- Most active agent
- Trend sparklines (7-day)

### 3.2 Token Consumption Chart
- Stacked bar chart: input vs output tokens
- Grouped by model or agent
- Time series with configurable granularity

### 3.3 Cost Breakdown
- Pie chart: cost distribution by model
- Line chart: daily cost trend
- Table: top 10 most expensive sessions
- Projected monthly cost

### 3.4 Agent Performance
- Leaderboard: agents by usage
- Timeline: agent activity over time
- Heatmap: agent activity by hour/day

## 4. Data Pipeline
```
Request → UsageLog (write) → Redis (cache) → Aggregate (BullMQ cron) → AnalyticsSummary (read)
```

### 4.1 Real-time
- WebSocket events for live token counting
- In-memory aggregation during active sessions
- Dashboard auto-refresh via Socket.IO

### 4.2 Historical
- Hourly aggregation job (BullMQ)
- Daily rollup to summary tables
- 90-day retention for detailed logs
- Indefinite retention for daily summaries

## 5. Export & Reporting
- CSV export for any chart/table
- Scheduled email reports (weekly/monthly)
- Embeddable chart widgets
- API endpoint for programmatic access

## 6. Implementation

### 6.1 Logging Middleware
```typescript
// Middleware to log every AI API call
async function logUsage(req, res, data) {
  await prisma.usageLog.create({
    data: {
      userId: req.user.id,
      model: data.model,
      tokens: data.usage.totalTokens,
      cost: calculateCost(data.model, data.usage),
      endpoint: req.url,
      agentId: data.agentId || null,
    },
  });
}
```

### 6.2 Charts (Recharts)
- Responsive container sizing
- Dark theme colors matching ShadCN
- Tooltips with detailed breakdowns
- Date range picker integration
