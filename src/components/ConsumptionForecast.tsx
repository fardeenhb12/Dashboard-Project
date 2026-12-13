// Consumption forecast: bars for the counted months and a dashed reference
// line at the moving-average forecast. No chart library, no model.

import { itemLabel } from "../data/itemCatalog";
import { officeName } from "../data/offices";
import type { ConsumptionForecastRow } from "../domain/reports";

export interface ConsumptionForecastProps {
  rows: ConsumptionForecastRow[];
}

export function ConsumptionForecast({ rows }: ConsumptionForecastProps) {
  if (rows.length === 0) return null;
  return (
    <div className="forecast-list">
      <p className="empty-state">
        Forecast · dashed line is the {rows[0].months.length}-month moving average,
        shown at the next month's reference quantity.
      </p>
      {rows.map((row) => {
        const max = Math.max(
          ...row.months.map((month) => month.quantity),
          row.forecast,
          1,
        );
        return (
          <article
            className="forecast-card"
            key={`${row.officeId}|${row.itemId}`}
            aria-label={`Forecast for ${itemLabel(row.itemId)} at ${officeName(row.officeId)}`}
          >
            <h3>
              {itemLabel(row.itemId)} · {officeName(row.officeId)}
            </h3>
            <p className="empty-state">
              Last {row.months.length} months average {row.average} · {row.nextMonth}{" "}
              forecast {row.forecast}
            </p>
            <div className="forecast-chart">
              <span
                className="forecast-reference"
                style={{ bottom: `${(row.forecast / max) * 100}%` }}
                aria-hidden="true"
              />
              {row.months.map((month) => (
                <div
                  className="forecast-bar"
                  key={month.month}
                  style={{ height: `${(month.quantity / max) * 100}%` }}
                  title={`${month.month}: ${month.quantity}`}
                >
                  <span>{month.month.slice(5)}</span>
                </div>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}
