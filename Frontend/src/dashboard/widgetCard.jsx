import React from 'react';

export function WidgetCard({ title, value, change, isPositive = true, icon }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      {/* Header: Title and Icon */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-500">{title}</span>
        {icon && <div className="text-gray-400">{icon}</div>}
      </div>

      {/* Body: Main Metric */}
      <div className="mt-3">
        <h3 className="text-3xl font-bold text-gray-900">{value}</h3>
      </div>

      {/* Footer: Trend or Subtitle */}
      {change && (
        <div className="mt-4 flex items-center text-sm">
          <span
            className={`font-medium ${
              isPositive ? 'text-green-600' : 'text-red-600'
            }`}
          >
            {isPositive ? '↑' : '↓'} {change}
          </span>
          <span className="ml-2 text-gray-500">vs last month</span>
        </div>
      )}
    </div>
  );
}
