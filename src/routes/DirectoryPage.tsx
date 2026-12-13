import { currentActor } from "../app/demoSession";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { roleLabel } from "../data/actors";
import { officeName } from "../data/offices";
import { directoryActors, directoryOffices } from "../domain/directory";

const LEVEL_LABELS = {
  admin: "Admin",
  zone: "Zone",
  branch: "Branch",
} as const;

export function DirectoryPage() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const officeId = context?.officeId ?? "admin";
  const actor = currentActor(officeId);
  const offices = directoryOffices(actor);
  const people = directoryActors(actor);

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Directory</h1>
          <p>
            {offices.length} offices · {people.length} people · Read-only demo
            data
          </p>
        </div>
      </header>

      <section className="panel">
        <h2>Offices</h2>
        <div className="table-scroll">
          <table className="transactions-table" aria-label="Offices">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Level</th>
                <th scope="col">Parent</th>
                <th scope="col" className="num">
                  People
                </th>
              </tr>
            </thead>
            <tbody>
              {offices.map((office) => (
                <tr key={office.id}>
                  <td>{office.name}</td>
                  <td>{LEVEL_LABELS[office.level]}</td>
                  <td>{office.parentName ?? "—"}</td>
                  <td className="num">{office.people}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>People</h2>
        <div className="table-scroll">
          <table className="transactions-table" aria-label="People">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">Office</th>
              </tr>
            </thead>
            <tbody>
              {people.map((person) => (
                <tr key={person.id}>
                  <td>{person.name.split(" · ")[0]}</td>
                  <td>{roleLabel(person.role)}</td>
                  <td>{officeName(person.officeId)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
