"use client";

import { useRef, useState, useTransition } from "react";

import {
  assignUserToGroupAction,
  createGroupAction,
  deleteGroupAction,
  renameGroupAction,
} from "@/lib/actions/groups";

interface UserItem {
  id: string;
  name: string;
  email: string;
  groupId: string | null;
}

interface GroupItem {
  id: string;
  name: string;
}

const UNGROUPED = "__ungrouped__";

export function ManageGroups({
  initialGroups,
  initialUsers,
}: {
  initialGroups: GroupItem[];
  initialUsers: UserItem[];
}) {
  const [groups, setGroups] = useState(initialGroups);
  const [users, setUsers] = useState(initialUsers);
  const [newGroupName, setNewGroupName] = useState("");
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const draggingUser = useRef<string | null>(null);
  const dragEnterCount = useRef<Map<string, number>>(new Map());

  const ungrouped = users.filter((u) => !u.groupId);
  const byGroup = (id: string) => users.filter((u) => u.groupId === id);

  /** Move um usuário para um grupo (otimista; reverte se a action falhar). */
  function moveUser(userId: string, targetGroupId: string | null) {
    setMenuFor(null);
    const user = users.find((u) => u.id === userId);
    if (!user || user.groupId === targetGroupId) return;

    const prev = users;
    setUsers((u) =>
      u.map((x) => (x.id === userId ? { ...x, groupId: targetGroupId } : x)),
    );

    startTransition(async () => {
      const res = await assignUserToGroupAction(userId, targetGroupId);
      if (!res.ok) setUsers(prev);
    });
  }

  function handleDrop(targetGroupId: string | null) {
    const userId = draggingUser.current;
    draggingUser.current = null;
    dragEnterCount.current.clear();
    setDragOver(null);
    if (!userId) return;
    moveUser(userId, targetGroupId);
  }

  function handleDragEnter(colKey: string) {
    const count = (dragEnterCount.current.get(colKey) ?? 0) + 1;
    dragEnterCount.current.set(colKey, count);
    setDragOver(colKey);
  }

  function handleDragLeave(colKey: string) {
    const count = Math.max(0, (dragEnterCount.current.get(colKey) ?? 0) - 1);
    dragEnterCount.current.set(colKey, count);
    if (count === 0) setDragOver((prev) => (prev === colKey ? null : prev));
  }

  function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    const name = newGroupName.trim();
    if (!name) return;
    setNewGroupName("");

    const tempId = `temp-${name}-${Date.now()}`;
    setGroups((g) => [...g, { id: tempId, name }]);

    startTransition(async () => {
      const res = await createGroupAction(name);
      if (res.ok && res.id) {
        setGroups((g) =>
          g.map((x) => (x.id === tempId ? { ...x, id: res.id! } : x)),
        );
      } else {
        setGroups((g) => g.filter((x) => x.id !== tempId));
      }
    });
  }

  function handleDeleteGroup(groupId: string) {
    const count = byGroup(groupId).length;
    if (
      count > 0 &&
      !confirm(
        `Excluir o grupo? Os ${count} membro(s) voltarão para "Sem grupo".`,
      )
    )
      return;

    setGroups((g) => g.filter((x) => x.id !== groupId));
    setUsers((u) =>
      u.map((x) => (x.groupId === groupId ? { ...x, groupId: null } : x)),
    );

    startTransition(async () => {
      await deleteGroupAction(groupId);
    });
  }

  function handleRenameGroup(groupId: string, newName: string) {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setGroups((g) =>
      g.map((x) => (x.id === groupId ? { ...x, name: trimmed } : x)),
    );
    startTransition(async () => {
      await renameGroupAction(groupId, trimmed);
    });
  }

  const columns: Array<{
    key: string;
    groupId: string | null;
    label: string;
    users: UserItem[];
  }> = [
    { key: UNGROUPED, groupId: null, label: "Sem grupo", users: ungrouped },
    ...groups.map((g) => ({
      key: g.id,
      groupId: g.id,
      label: g.name,
      users: byGroup(g.id),
    })),
  ];

  return (
    <div className="space-y-3">
      <form onSubmit={handleCreateGroup} className="flex gap-2">
        <input
          type="text"
          value={newGroupName}
          onChange={(e) => setNewGroupName(e.target.value)}
          placeholder="Nome do novo ecossistema…"
          className="min-w-0 flex-1 rounded-lg border border-line bg-pitch-2 px-3 py-1.5 text-sm text-light placeholder:text-dim focus:border-gold focus:outline-none"
        />
        <button
          type="submit"
          disabled={!newGroupName.trim() || isPending}
          className="rounded-lg border border-gold/60 bg-gold/10 px-4 py-1.5 text-sm font-semibold text-gold hover:bg-gold/20 disabled:opacity-40"
        >
          + Criar
        </button>
      </form>

      {groups.length === 0 && (
        <p className="text-[12px] text-dim">
          Crie um ecossistema acima e arraste (ou toque em ⋯) para mover os
          participantes para dentro dele.
        </p>
      )}

      <div className="flex gap-3 overflow-x-auto pb-2">
        {columns.map((col) => {
          const isOver = dragOver === col.key;
          const isUngrouped = col.key === UNGROUPED;
          return (
            <div
              key={col.key}
              className={`min-w-[160px] flex-shrink-0 rounded-xl border p-2 transition-colors duration-100 ${
                isOver
                  ? "border-gold bg-gold/10"
                  : isUngrouped
                    ? "border-line/50 bg-pitch-2"
                    : "border-line bg-pitch"
              }`}
              onDragOver={(e) => e.preventDefault()}
              onDragEnter={() => handleDragEnter(col.key)}
              onDragLeave={() => handleDragLeave(col.key)}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(col.groupId);
              }}
            >
              <div className="mb-2 flex min-h-[24px] items-center gap-1">
                {!isUngrouped ? (
                  <input
                    defaultValue={col.label}
                    onBlur={(e) =>
                      handleRenameGroup(col.groupId!, e.target.value)
                    }
                    className="min-w-0 flex-1 bg-transparent text-[11px] font-bold tracking-wide text-light uppercase outline-none focus:border-b focus:border-gold"
                  />
                ) : (
                  <span className="flex-1 text-[11px] font-bold tracking-wide text-dim uppercase">
                    Sem grupo
                  </span>
                )}
                <span className="text-[10px] text-dim">{col.users.length}</span>
                {!isUngrouped && (
                  <button
                    onClick={() => handleDeleteGroup(col.groupId!)}
                    title="Excluir grupo"
                    className="ml-0.5 text-sm leading-none text-dim hover:text-danger"
                  >
                    ×
                  </button>
                )}
              </div>

              <div className="min-h-[48px] space-y-1">
                {col.users.map((user) => (
                  <div
                    key={user.id}
                    draggable
                    onDragStart={(e) => {
                      draggingUser.current = user.id;
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      draggingUser.current = null;
                      dragEnterCount.current.clear();
                      setDragOver(null);
                    }}
                    className="relative flex cursor-grab items-center gap-1 rounded-lg border border-line bg-pitch px-2.5 py-1.5 select-none active:cursor-grabbing active:opacity-50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-light">
                        {user.name}
                      </p>
                      <p className="truncate text-[10px] text-dim">
                        {user.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      draggable={false}
                      title="Mover para outro ecossistema"
                      onClick={() =>
                        setMenuFor((id) => (id === user.id ? null : user.id))
                      }
                      className="-mr-1 shrink-0 rounded-md px-1.5 py-1 text-sm leading-none text-dim hover:bg-pitch-2 hover:text-light"
                    >
                      ⋯
                    </button>
                    {menuFor === user.id && (
                      <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                        onClick={() => setMenuFor(null)}
                      >
                        <div
                          className="max-h-[70vh] w-full max-w-xs overflow-y-auto rounded-xl border border-line bg-pitch-2 py-2 shadow-xl"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <p className="px-4 py-1 text-[10px] font-bold tracking-wide text-dim uppercase">
                            Mover {user.name} para
                          </p>
                          {columns
                            .filter((dest) => dest.groupId !== user.groupId)
                            .map((dest) => (
                              <button
                                key={dest.key}
                                type="button"
                                onClick={() => moveUser(user.id, dest.groupId)}
                                className="block w-full truncate px-4 py-2.5 text-left text-sm text-light hover:bg-gold/15 hover:text-gold"
                              >
                                {dest.label}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {col.users.length === 0 && (
                  <div
                    className={`rounded-lg border border-dashed py-3 text-center text-[10px] ${
                      isOver ? "border-gold/40 text-gold/60" : "border-line/40 text-dim"
                    }`}
                  >
                    solte aqui
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
