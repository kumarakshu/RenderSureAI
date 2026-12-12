"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DEMO_CLUSTERS, DEMO_USAGE_TIMESERIES } from "@/lib/demo/mock-data";

const TOOLTIP_STYLE = {
  backgroundColor: "#141C32",
  borderColor: "rgba(148, 163, 184, 0.25)",
  borderRadius: "10px",
  color: "#F8FAFC",
  fontSize: "12px",
};

export function UsageAreaChart({ height = 260 }: { height?: number }) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={DEMO_USAGE_TIMESERIES} margin={{ top: 10, right: 12, left: -14, bottom: 0 }}>
          <defs>
            <linearGradient id="gradStd" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#60A5FA" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#60A5FA" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradPri" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradRush" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
          <XAxis dataKey="day" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Area
            type="monotone"
            dataKey="standard"
            name="Standard (GPU-min)"
            stackId="1"
            stroke="#60A5FA"
            fill="url(#gradStd)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="priority"
            name="Priority (GPU-min)"
            stackId="1"
            stroke="#8B5CF6"
            fill="url(#gradPri)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="rush"
            name="Rush (GPU-min)"
            stackId="1"
            stroke="#22D3EE"
            fill="url(#gradRush)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClusterUtilizationChart({ height = 240 }: { height?: number }) {
  const data = DEMO_CLUSTERS.map((c) => ({
    name: c.code,
    active: c.activeNodes,
    reserved: c.reservedNodes,
    available: c.availableNodes,
  }));

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
          <XAxis dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar dataKey="active" name="Active GPUs" stackId="a" fill="#06B6D4" radius={[0, 0, 0, 0]} />
          <Bar dataKey="reserved" name="Reserved GPUs" stackId="a" fill="#7C3AED" />
          <Bar dataKey="available" name="Available GPUs" stackId="a" fill="#334155" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const LANE_BREAKDOWN = [
  { name: "Standard", value: 44, color: "#60A5FA" },
  { name: "Priority", value: 36, color: "#8B5CF6" },
  { name: "Rush", value: 20, color: "#22D3EE" },
];

export function SpendByLaneChart({ height = 220 }: { height?: number }) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={LANE_BREAKDOWN}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={80}
            paddingAngle={4}
            stroke="none"
          >
            {LANE_BREAKDOWN.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => `${v}%`} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
