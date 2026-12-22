import { useMemo } from "react";
import { useLanguage } from "../i18n/useLanguage";

const slices = [
  { status: "Reported", color: "#e5a528" },
  { status: "In Progress", color: "#4c86d9" },
  { status: "Collected", color: "#22965a" }
];

const createSlicePath = (startAngle, endAngle) => {
  const toPoint = (angle) => {
    const radians = (angle * Math.PI) / 180;
    return {
      x: 50 + 45 * Math.cos(radians),
      y: 50 + 45 * Math.sin(radians)
    };
  };
  const start = toPoint(startAngle);
  const end = toPoint(endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return `M 50 50 L ${start.x} ${start.y} A 45 45 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
};

function ReportStatusPieChart({ counts, onSelectStatus }) {
  const { t, translateStatus } = useLanguage();
  const total = slices.reduce((sum, slice) => sum + counts[slice.status], 0);
  const percentages = useMemo(() => {
    let startAngle = -90;
    return slices.map((slice) => {
      const count = counts[slice.status];
      const percentage = total ? (count / total) * 100 : 0;
      const endAngle = startAngle + (percentage / 100) * 360;
      const result = {
        ...slice,
        count,
        percentage,
        startAngle,
        endAngle
      };
      startAngle = endAngle;
      return result;
    });
  }, [counts, total]);

  const selectFromKeyboard = (event, status) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelectStatus(status);
    }
  };

  return (
    <section className="admin-report-section report-status-chart" aria-labelledby="report-status-chart-title">
      <div className="admin-section-heading">
        <div>
          <p className="admin-section-kicker">{t("admin.dashboardOverview")}</p>
          <h2 id="report-status-chart-title">{t("admin.reportStatusDistribution")}</h2>
        </div>
        <span>{t("admin.totalReports", { count: total })}</span>
      </div>

      <div className="report-status-chart-content">
        <svg
          className="report-status-pie"
          viewBox="0 0 100 100"
          role="img"
          aria-label={t("admin.reportStatusChartLabel", { count: total })}
        >
          {total === 0 ? (
            <circle cx="50" cy="50" r="45" fill="#e7eee9" />
          ) : percentages.map((slice) => {
            if (!slice.count) return null;
            if (slice.percentage >= 100) {
              return (
                <circle
                  key={slice.status}
                  cx="50"
                  cy="50"
                  r="45"
                  fill={slice.color}
                  role="button"
                  tabIndex={0}
                  aria-label={t("admin.chartSliceLabel", {
                    status: translateStatus(slice.status),
                    count: slice.count,
                    percentage: "100.0"
                  })}
                  onClick={() => onSelectStatus(slice.status)}
                  onKeyDown={(event) => selectFromKeyboard(event, slice.status)}
                />
              );
            }
            return (
              <path
                key={slice.status}
                d={createSlicePath(slice.startAngle, slice.endAngle)}
                fill={slice.color}
                stroke="#fff"
                strokeWidth="1"
                role="button"
                tabIndex={0}
                aria-label={t("admin.chartSliceLabel", {
                  status: translateStatus(slice.status),
                  count: slice.count,
                  percentage: slice.percentage.toFixed(1)
                })}
                onClick={() => onSelectStatus(slice.status)}
                onKeyDown={(event) => selectFromKeyboard(event, slice.status)}
              />
            );
          })}
        </svg>

        <div className="report-status-legend">
          {percentages.map((slice) => (
            <button
              type="button"
              key={slice.status}
              className="report-status-legend-item"
              onClick={() => onSelectStatus(slice.status)}
            >
              <span className="report-status-legend-color" style={{ backgroundColor: slice.color }} />
              <span className="report-status-legend-name">{translateStatus(slice.status)}</span>
              <strong>{slice.count}</strong>
              <span className="report-status-legend-percent">
                {t("admin.chartPercentage", { percentage: slice.percentage.toFixed(1) })}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default ReportStatusPieChart;
