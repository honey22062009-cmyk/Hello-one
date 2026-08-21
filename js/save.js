const KEY = "strataforge.slot0.v3";

export function saveExists() {
  try {
    return !!localStorage.getItem(KEY) || !!localStorage.getItem("strataforge.slot0.v2");
  } catch {
    return false;
  }
}

export function writeSave(data) {
  const payload = JSON.stringify(data);
  localStorage.setItem(KEY, payload);
  // clean up the old slot
  try {
    localStorage.removeItem("strataforge.slot0.v2");
  } catch (_) {}
  return payload.length;
}

export function readSave() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY) || localStorage.getItem("strataforge.slot0.v2");
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const save = JSON.parse(raw);
    save._migrated = true;
    return save;
  } catch {
    return null;
  }
}

export function clearSave() {
  localStorage.removeItem(KEY);
  localStorage.removeItem("strataforge.slot0.v2");
}

export function snapshot(game) {
  const edits = [...game.world.edits.entries()];
  return {
    v: 3,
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
      air: game.player.air,
      spawn: { x: game.player.spawn.x, y: game.player.spawn.y, z: game.player.spawn.z },
      discovered: [...game.player.discovered],
      awakenings: game.player.awakenings,
    },
    inv: game.inv.serialize(),
    edits,
    settings: game.settings,
  };
}
