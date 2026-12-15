import { Link } from "../app/Link";
import type { PipelineStage } from "../domain/dashboard";

export interface PipelinePanelProps {
  stages: PipelineStage[];
  loading?: boolean;
}

export function PipelinePanel({ stages, loading = false }: PipelinePanelProps) {
  const total = stages.reduce((sum, stage) => sum + stage.count, 0);
  const max = Math.max(...stages.map((stage) => stage.count), 1);

  return (
    <section className="panel" aria-labelledby="pipeline-heading">
      <div className="panel-header">
        <h2 id="pipeline-heading">Request pipeline</h2>
        <Link to="/requests">Open requests</Link>
      </div>
      {loading ? (
        <p className="empty-state" aria-busy="true">
          Loading pipeline…
        </p>
      ) : (
        <>
          {total > 0 && (
            <div className="pipeline-segments" aria-hidden="true">
              {stages.map((stage, index) =>
                stage.count > 0 ? (
                  <span
                    key={stage.status}
                    className={`pipeline-seg pipeline-seg-${index}`}
                    style={{ width: `${(stage.count / total) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
          )}
          <ol className="pipeline" aria-label="Requests by stage">
            {stages.map((stage, index) => (
              <li key={stage.status} className="pipeline-stage">
                <Link className="pipeline-stage-link" to="/requests">
                  <span className="pipeline-label-row">
                    <span
                      className={`pipeline-dot pipeline-seg-${index}`}
                      aria-hidden="true"
                    />
                    <span className="pipeline-label">{stage.status}</span>
                  </span>
                  <span className="pipeline-count">{stage.count}</span>
                  <span className="pipeline-bar" aria-hidden="true">
                    <span
                      className={`pipeline-seg-${index}`}
                      style={{ width: `${(stage.count / max) * 100}%` }}
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="pipeline-foot">
            {total} request{total === 1 ? "" : "s"} in flight · counts follow the zone
            filter, not the date range
          </p>
        </>
      )}
    </section>
  );
}
