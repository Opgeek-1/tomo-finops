type Row = {
  id: string;
  date: string;
  amount: number;
  amountUsd?: number | null;
  category: string;
  type: string;
  currency: string;
};

export default function Table({ rows }: { rows: Row[] }) {
  return (
    <table width="100%" cellPadding={8}>
      <thead>
        <tr>
          <th align="left">日期</th>
          <th align="left">分类</th>
          <th align="left">类型</th>
          <th align="right">金额</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>{new Date(r.date).toLocaleDateString()}</td>
            <td>{r.category}</td>
            <td>{r.type}</td>
            <td align="right">
              {r.amount.toFixed(2)} {r.currency}
              {r.amountUsd != null ? (
                <div style={{ fontSize: 12, opacity: 0.8 }}>
                  ({r.amountUsd.toFixed(2)} USD)
                </div>
              ) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
