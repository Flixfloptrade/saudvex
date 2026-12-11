import { useOutletContext } from 'react-router-dom';
import { Copy, Info, Shield, User } from '../../components/ui/Icon.jsx';

const STAFF = [
  { name: 'Operations', email: 'ops@saudvex.example', role: 'Operations', scope: 'Orders, inventory, fulfillment', status: 'Active' },
  { name: 'Finance', email: 'finance@saudvex.example', role: 'Finance', scope: 'Payments, pricing, reports', status: 'Active' },
  { name: 'Compliance', email: 'compliance@saudvex.example', role: 'Compliance', scope: 'Customers, verification, audit logs', status: 'Active' },
  { name: 'Customer care', email: 'care@saudvex.example', role: 'Support', scope: 'Support, orders (read)', status: 'Active' },
];

export default function AdminStaff() {
  useOutletContext();

  return (
    <div className="sv-container sv-container--wide sv-stack">
      <div>
        <span className="sv-eyebrow">Team</span>
        <h2 style={{ margin: '4px 0 0' }}>Staff</h2>
      </div>

      <div className="sv-notice sv-notice--gold">
        <Shield size={18} />
        <span>
          The admin console currently uses a single shared token account. Individual staff accounts and least-privilege
          roles are a future roadmap item (P4) and are not yet enforced.
        </span>
      </div>

      <div className="admin-kpis">
        <div className="admin-kpi">
          <div className="admin-kpi__label">Accounts</div>
          <div className="admin-kpi__value">1 shared</div>
        </div>
        <div className="admin-kpi">
          <div className="admin-kpi__label">Roles (planned)</div>
          <div className="admin-kpi__value">4</div>
        </div>
      </div>

      <div className="sv-table-wrap">
        <table className="sv-table">
          <thead>
            <tr>
              <th>Team</th>
              <th>Email</th>
              <th>Role</th>
              <th>Scope (planned)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {STAFF.map((s) => (
              <tr key={s.email}>
                <td>
                  <div className="sv-row" style={{ gap: 10 }}>
                    <span className="sv-avatar" style={{ width: 32, height: 32, fontSize: '0.8rem' }}>
                      <User size={15} />
                    </span>
                    <strong>{s.name}</strong>
                  </div>
                </td>
                <td className="sv-muted sv-num">{s.email}</td>
                <td>{s.role}</td>
                <td className="sv-muted">{s.scope}</td>
                <td>
                  <span className="sv-badge sv-badge--mute">{s.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="sv-muted" style={{ fontSize: '0.82rem', margin: 0, display: 'flex', gap: 8 }}>
        <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
        Rows above show the staff roles and the access each one grants across the admin console.
      </p>

      <div className="sv-notice">
        <Copy size={18} />
        <span>Shared token: rotate the admin token in deployment to revoke access for everyone at once.</span>
      </div>
    </div>
  );
}
