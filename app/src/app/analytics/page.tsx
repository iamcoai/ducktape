'use client';

import { useState } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  DollarSign,
  Coins,
  Users,
  Bot,
  Calendar,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

/* ------------------------------------------------------------------ */
/*  Mock data                                                          */
/* ------------------------------------------------------------------ */

const tokenConsumptionData = [
  { date: '2026-03-24', input: 45200, output: 32100 },
  { date: '2026-03-25', input: 52800, output: 41300 },
  { date: '2026-03-26', input: 38900, output: 29700 },
  { date: '2026-03-27', input: 61400, output: 48200 },
  { date: '2026-03-28', input: 49100, output: 37800 },
  { date: '2026-03-29', input: 55600, output: 43500 },
  { date: '2026-03-30', input: 42300, output: 31900 },
];

const costBreakdownData = [
  { model: 'GPT-4o', cost: 48.50, fill: '#6366f1' },
  { model: 'Claude 3.5 Sonnet', cost: 32.20, fill: '#f59e0b' },
  { model: 'GPT-4o Mini', cost: 12.80, fill: '#10b981' },
  { model: 'Gemini Pro', cost: 8.40, fill: '#ef4444' },
  { model: 'Llama 3.1 70B', cost: 4.10, fill: '#8b5cf6' },
];

const agentPerformanceData = [
  {
    name: 'Research Agent',
    executions: 284,
    avgResponseTime: '2.3s',
    successRate: 97.2,
    tokensUsed: 182400,
  },
  {
    name: 'Code Review',
    executions: 156,
    avgResponseTime: '4.1s',
    successRate: 94.8,
    tokensUsed: 298100,
  },
  {
    name: 'Support Bot',
    executions: 512,
    avgResponseTime: '1.8s',
    successRate: 99.1,
    tokensUsed: 124600,
  },
  {
    name: 'Data Pipeline',
    executions: 89,
    avgResponseTime: '6.7s',
    successRate: 91.0,
    tokensUsed: 410200,
  },
  {
    name: 'QA Agent',
    executions: 203,
    avgResponseTime: '3.5s',
    successRate: 88.6,
    tokensUsed: 267300,
  },
  {
    name: 'Deploy Agent',
    executions: 47,
    avgResponseTime: '8.2s',
    successRate: 95.7,
    tokensUsed: 58900,
  },
];

const PIE_COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6'];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function getSuccessRateBadgeVariant(
  rate: number
): 'success' | 'warning' | 'destructive' {
  if (rate >= 95) return 'success';
  if (rate >= 90) return 'warning';
  return 'destructive';
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function AnalyticsPage() {
  const [dateFrom, setDateFrom] = useState('2026-03-24');
  const [dateTo, setDateTo] = useState('2026-03-30');

  const totalSpend = costBreakdownData.reduce((s, d) => s + d.cost, 0);
  const totalTokens = agentPerformanceData.reduce(
    (s, d) => s + d.tokensUsed,
    0
  );

  return (
    <div className="flex flex-col gap-[1.5rem] p-[1.5rem] md:p-[2rem]">
      {/* ---------- Header + Date Range ---------- */}
      <div className="flex flex-col gap-[1rem] sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">
            Usage Analytics
          </h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Monitor token consumption, costs, and agent performance.
          </p>
        </div>
        <div className="flex items-center gap-[0.5rem]">
          <Calendar className="h-[1rem] w-[1rem] text-muted-foreground" />
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-[10rem]"
          />
          <span className="text-[0.875rem] text-muted-foreground">to</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-[10rem]"
          />
        </div>
      </div>

      {/* ---------- Overview Cards ---------- */}
      <div className="grid gap-[1rem] sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">
              Total Spend
            </CardTitle>
            <DollarSign className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.75rem] font-bold">
              ${totalSpend.toFixed(2)}
            </div>
            <p className="text-[0.75rem] text-muted-foreground">
              +12.3% from last period
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">
              Total Tokens
            </CardTitle>
            <Coins className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.75rem] font-bold">
              {formatTokens(totalTokens)}
            </div>
            <p className="text-[0.75rem] text-muted-foreground">
              Across all models and agents
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">
              Active Users
            </CardTitle>
            <Users className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.75rem] font-bold">8</div>
            <p className="text-[0.75rem] text-muted-foreground">
              3 new this week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-[0.5rem]">
            <CardTitle className="text-[0.875rem] font-medium text-muted-foreground">
              Most Active Agent
            </CardTitle>
            <Bot className="h-[1rem] w-[1rem] text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-[1.75rem] font-bold">Support Bot</div>
            <p className="text-[0.75rem] text-muted-foreground">
              512 executions this period
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ---------- Charts Row ---------- */}
      <div className="grid gap-[1rem] lg:grid-cols-3">
        {/* Token Consumption Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-[1.125rem]">
              Token Consumption
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[20rem] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tokenConsumptionData}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v: string) => v.slice(5)}
                  />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v: number) => formatTokens(v)}
                  />
                  <RechartsTooltip
                    formatter={(value: number, name: string) => [
                      formatTokens(value),
                      name === 'input' ? 'Input Tokens' : 'Output Tokens',
                    ]}
                    labelFormatter={(label: string) => `Date: ${label}`}
                  />
                  <Legend />
                  <Bar
                    dataKey="input"
                    name="Input Tokens"
                    stackId="tokens"
                    fill="#6366f1"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="output"
                    name="Output Tokens"
                    stackId="tokens"
                    fill="#a78bfa"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Cost Breakdown Pie */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Cost by Model</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[20rem] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={costBreakdownData}
                    dataKey="cost"
                    nameKey="model"
                    cx="50%"
                    cy="45%"
                    outerRadius={80}
                    label={({ model, percent }: { model: string; percent: number }) =>
                      `${model.split(' ')[0]} ${(percent * 100).toFixed(0)}%`
                    }
                  >
                    {costBreakdownData.map((entry, index) => (
                      <Cell
                        key={entry.model}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(value: number) => [`$${value.toFixed(2)}`, 'Cost']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            {/* Legend */}
            <div className="mt-[0.5rem] flex flex-col gap-[0.375rem]">
              {costBreakdownData.map((entry, i) => (
                <div
                  key={entry.model}
                  className="flex items-center justify-between text-[0.8125rem]"
                >
                  <div className="flex items-center gap-[0.5rem]">
                    <span
                      className="inline-block h-[0.625rem] w-[0.625rem] rounded-full"
                      style={{ backgroundColor: PIE_COLORS[i] }}
                    />
                    <span>{entry.model}</span>
                  </div>
                  <span className="font-medium">${entry.cost.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ---------- Agent Performance Table ---------- */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Agent Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-[0.875rem]">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">
                    Agent Name
                  </th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium text-right">
                    Executions
                  </th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium text-right">
                    Avg Response Time
                  </th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium text-right">
                    Success Rate
                  </th>
                  <th className="pb-[0.75rem] font-medium text-right">
                    Tokens Used
                  </th>
                </tr>
              </thead>
              <tbody>
                {agentPerformanceData.map((agent) => (
                  <tr
                    key={agent.name}
                    className="border-b last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="py-[0.75rem] pr-[1rem] font-medium">
                      {agent.name}
                    </td>
                    <td className="py-[0.75rem] pr-[1rem] text-right tabular-nums">
                      {agent.executions.toLocaleString()}
                    </td>
                    <td className="py-[0.75rem] pr-[1rem] text-right tabular-nums">
                      {agent.avgResponseTime}
                    </td>
                    <td className="py-[0.75rem] pr-[1rem] text-right">
                      <Badge
                        variant={getSuccessRateBadgeVariant(agent.successRate)}
                      >
                        {agent.successRate}%
                      </Badge>
                    </td>
                    <td className="py-[0.75rem] text-right tabular-nums">
                      {formatTokens(agent.tokensUsed)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
