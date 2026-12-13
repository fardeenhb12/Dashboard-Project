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
          <ol className="pipeline" aria-label="Requests by stage">
            {stages.map((stage) => (
              <li key={stage.status} className="pipeline-stage">
                <span className="pipeline-label">{stage.status}</span>
                <span className="pipeline-count">{stage.count}</span>
                <span className="pipeline-bar" aria-hidden="true">
                  <span style={{ width: `${(stage.count / max) * 100}%` }} />
                </span>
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
