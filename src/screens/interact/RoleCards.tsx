import type { CustomerPayload, VendorPayload } from '../../learning/mission/payloads';

/** The Customer's private card (spec §4.5). Rendered only while revealed; all text is escaped by React. */
export function CustomerCardView({ p }: { p: CustomerPayload }) {
  return (
    <section className="role-card role-customer" data-testid="customer-card" aria-label="Customer card">
      <p className="eyebrow">Customer card{p.cardName ? ` · ${p.cardName}` : ''}</p>
      <ul className="role-facts">
        <li>
          <span aria-hidden="true">💰 </span>You have <strong>{p.budget} baht</strong>.
        </li>
        <li>
          <span aria-hidden="true">🍽️ </span>You want <strong>one meal and one drink</strong>.
        </li>
        <li>
          <span aria-hidden="true">🌶️ </span>
          {p.noSpicy ? (
            <>
              You do <strong>not</strong> want spicy food.
            </>
          ) : (
            <>Spicy food is OK for you.</>
          )}
        </li>
        <li>
          <span aria-hidden="true">⭐ </span>Your first choice: <strong>{p.firstChoice}</strong>
        </li>
        {p.planB && (
          <li>
            <span aria-hidden="true">↪️ </span>If you cannot have it: <strong>{p.planB}</strong> (or another meal that fits)
          </li>
        )}
        <li>
          <span aria-hidden="true">🥤 </span>Your drink: <strong>{p.drink}</strong>
        </li>
        {p.foodNote && (
          <li>
            <span aria-hidden="true">📝 </span>Your note: {p.foodNote}
          </li>
        )}
      </ul>
      <details className="role-steps">
        <summary>Your steps</summary>
        <ol>
          {p.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </details>
    </section>
  );
}

/** The Vendor's private card (spec §4.6). */
export function VendorCardView({ p }: { p: VendorPayload }) {
  return (
    <section className="role-card role-vendor" data-testid="vendor-card" aria-label="Vendor card">
      <p className="eyebrow">Vendor card</p>
      <table className="menu-table">
        <caption className="sr-only">Today’s menu</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Price</th>
            <th scope="col">Today</th>
          </tr>
        </thead>
        <tbody>
          {p.menu.map((m) => (
            <tr key={m.id} data-item={m.id}>
              <th scope="row">
                {m.name}
                {m.spicy && <span className="tag-spicy"> 🌶️ spicy</span>}
                {m.kind === 'meal' && !m.spicy && <span className="muted small"> · not spicy</span>}
              </th>
              <td>{m.priceBaht} baht</td>
              <td>{m.soldOut ? <strong className="sold-out">Sold out</strong> : 'Available'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="role-facts small">
        {p.howTo.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
    </section>
  );
}
