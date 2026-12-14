// Human-readable names for IDs in a Coordination task world: calendars, sheets,
// correspondents (by email and id), and client identity.

export type Names = Record<string, string>;

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

export function namesOf(taskOrWorld: unknown): Names {
  if (!isRow(taskOrWorld)) return {};
  const world = isRow(taskOrWorld.world) ? taskOrWorld.world : taskOrWorld;
  const names: Names = {};
  const add = (id: string, name: string) => {
    if (id && name) names[id] = name;
  };

  if (Array.isArray(world.calendars)) {
    for (const row of world.calendars) {
      if (!isRow(row)) continue;
      const id = text(row.id);
      const label = text(row.name) || text(row.owner);
      if (id && label) add(id, label);
    }
  } else if (isRow(world.calendars)) {
    for (const [id, row] of Object.entries(world.calendars)) {
      if (!isRow(row)) continue;
      add(id, text(row.name) || text(row.owner) || id);
    }
  }

  if (isRow(world.sheets)) {
    for (const [id, row] of Object.entries(world.sheets)) {
      if (!isRow(row)) continue;
      add(id, text(row.name) || text(row.title) || id);
    }
  }

  if (isRow(world.correspondents)) {
    for (const [key, row] of Object.entries(world.correspondents)) {
      if (!isRow(row)) continue;
      const name = text(row.name);
      const email = text(row.email).toLowerCase() || key.toLowerCase();
      const role = text(row.role);
      const label = name ? (role ? `${name} (${role})` : name) : email;
      if (email) add(email, label);
      if (text(row.id)) add(text(row.id), label);
      add(key, label);
    }
  }

  if (text(world.clientEmail) && text(world.clientName)) {
    add(text(world.clientEmail).toLowerCase(), text(world.clientName));
  }

  return names;
}
