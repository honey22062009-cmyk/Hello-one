const KEY = "strataforge.slot0.v2";

export function saveExists() {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

export function writeSave(data) {
  const payload = JSON.stringify(data);
  localStorage.setItem(KEY, payload);
  return payload.length;
}

export function readSave() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearSave() {
  localStorage.removeItem(KEY);
}

export function snapshot(game) {
  const edits = [...game.world.edits.entries()];
  return {
    v: 2,
    saveKind: "seed-plus-edits",
    seed: game.world.seed,
    time: game.time,
    weatherT: game.weatherT,
    raining: game.raining,
    player: {
      x: game.player.pos.x,
      y: game.player.pos.y,
      z: game.player.pos.z,
      yaw: game.player.yaw,
      pitch: game.player.pitch,
      health: game.player.health,
      hunger: game.player.hunger,
      stamina: game.player.stamina,
      spawn: { x: game.player.spawn.x, y: game.player.spawn.y, z: game.player.spawn.z },
      discovered: [...game.player.discovered],
      awakenings: game.player.awakenings,
    },
    inv: game.inv.serialize(),
    edits,
    settings: game.settings,
  };
}
