"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import type { Messages } from "@/lib/i18n";

type Member = {
  id: string;
  email: string;
  full_name?: string | null;
  role: "owner" | "admin" | "member" | "viewer";
  status: string;
  created_at: string;
};

export default function TeamMembersManager({
  initialTeamName,
  initialMyRole,
  initialMembers,
  demoMode = false,
  copy,
}: {
  initialTeamName: string;
  initialMyRole: string;
  initialMembers: Member[];
  demoMode?: boolean;
  copy: Messages["team"];
}) {
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [teamName] = useState(initialTeamName);
  const [myRole] = useState(initialMyRole);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Member["role"]>("member");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const canManage = !demoMode && (myRole === "owner" || myRole === "admin");

  const addMember = async () => {
    if (!email.trim()) return;
    setLoading(true);
    setStatus("");
    try {
      const res = await fetch("/api/team/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || copy.addFailed);
      const m = data.member as Member;
      setMembers((prev) => {
        const next = prev.filter((x) => x.id !== m.id);
        next.push(m);
        return next;
      });
      setEmail("");
      setRole("member");
      setStatus(copy.memberAdded);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : copy.addFailed);
    } finally {
      setLoading(false);
    }
  };

  const updateRole = async (memberId: string, nextRole: Member["role"]) => {
    setStatus("");
    try {
      const res = await fetch("/api/team/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId, role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || copy.updateRoleFailed);
      const m = data.member as Member;
      setMembers((prev) => prev.map((x) => (x.id === m.id ? m : x)));
      setStatus(copy.roleUpdated);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : copy.updateRoleFailed);
    }
  };

  return (
    <div className="cardContainer">
      <div className="innerContainer" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0 }}>{copy.heading}</h2>
        <div style={{ color: "var(--muted)", fontSize: 14 }}>
          {copy.teamName}: <strong style={{ color: "var(--text)" }}>{teamName || copy.unassigned}</strong> · {copy.yourRole}{" "}
          <strong style={{ color: "var(--text)" }}>{myRole || copy.roleMember}</strong>
        </div>

        <div style={{ border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden", background: "var(--surface)" }}>
          <table width="100%" cellPadding={10} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--surface-soft)" }}>
                <th align="left">{copy.tableEmail}</th>
                <th align="left">{copy.tableName}</th>
                <th align="left">{copy.tableStatus}</th>
                <th align="left">{copy.tableRole}</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} style={{ borderTop: "1px solid var(--border)" }}>
                  <td>{m.email}</td>
                  <td>{m.full_name || "-"}</td>
                  <td>{m.status}</td>
                  <td>
                    <select
                      value={m.role}
                      onChange={(e) => updateRole(m.id, e.target.value as Member["role"])}
                      disabled={!canManage}
                      style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", background: "var(--surface)" }}
                    >
                      <option value="owner">{copy.roleOwner}</option>
                      <option value="admin">{copy.roleAdmin}</option>
                      <option value="member">{copy.roleMember}</option>
                      <option value="viewer">{copy.roleViewer}</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 10, background: "var(--surface)" }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>{copy.addMember}</div>
          <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr auto", gap: 8 }}>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={copy.emailPlaceholder}
              style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", background: "var(--surface)" }}
              disabled={!canManage}
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Member["role"])}
              style={{ border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", background: "var(--surface)" }}
              disabled={!canManage}
            >
              <option value="admin">{copy.roleAdmin}</option>
              <option value="member">{copy.roleMember}</option>
              <option value="viewer">{copy.roleViewer}</option>
            </select>
            <Button onClick={addMember} disabled={!canManage || !email.trim()} loading={loading}>
              {copy.add}
            </Button>
          </div>
        </div>
        {status ? <div style={{ color: "var(--muted)" }}>{status}</div> : null}
      </div>
    </div>
  );
}
