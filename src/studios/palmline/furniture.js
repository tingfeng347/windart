const avenues = ['Sunset Way', 'Market St', 'Coral Ave', 'Marina Ave', 'Palm Drive'];
const streets = [
  'North Point', 'Biscayne St', 'Ocean Park', 'Vista Blvd', 'Solana St',
  'Bay St', 'Garden St', 'Fiesta St', 'South Point',
];

const sidewalk = 0.16;
const setback = 0.55;
const steel = '#a9aeb1';
const silver = '#dfe1e2';
const graphite = '#3d4551';
const charcoal = '#1c1d1f';
const enamel = '#0f6460';
const gold = '#ffbe2e';
const signGreen = '#146947';

function frame(originX, originZ, yaw) {
  const cosine = Math.round(Math.cos(yaw));
  const sine = Math.round(Math.sin(yaw));
  return (across, height, depth = 0) => [
    originX + across * cosine - depth * sine,
    height,
    originZ + across * sine + depth * cosine,
  ];
}

function plate(g, point, center, level, depth, width, height, cut, color) {
  const left = center - width / 2;
  const right = center + width / 2;
  const top = level + height / 2;
  const bottom = level - height / 2;
  const strip = (lower, upper, insetLow, insetHigh) => g.quad(
    point(left + insetLow, lower, depth), point(right - insetLow, lower, depth),
    point(right - insetHigh, upper, depth), point(left + insetHigh, upper, depth), color,
  );
  strip(bottom, bottom + cut, cut, 0);
  strip(bottom + cut, top - cut, 0, 0);
  strip(top - cut, top, 0, cut);
}

function streetSign(g, point, yaw, center, name, coastal, featured) {
  const width = featured ? 5.02 : coastal ? 4.65 : 3.94;
  const height = featured ? 1.48 : coastal ? 1.14 : 0.98;
  const level = 6.04;
  for (const side of [-1, 1]) {
    g.box(...point(center + side * width * 0.32, 6.62), 0.095, 0.86, 0.14, steel, 3, yaw);
  }
  g.box(...point(center, level, 0.11), width, height, 0.1, '#8d9297', 3, yaw);
  plate(g, point, center, level, 0.17, width, height, 0.075, signGreen);
  plate(g, point, center, level, 0.186, width - 0.08, height - 0.08, 0.06, '#ffffff');
  plate(g, point, center, level, 0.202, width - 0.16, height - 0.16, 0.045, signGreen);
  g.sign(...point(center, level, 0.225), width - 0.29, height - 0.2, yaw,
    name, '#ffffff', signGreen, name.length > 10 ? 'condensed' : 'bold');
}

function signalHead(g, point, yaw, center, northSouth, coastal) {
  const level = 6.02;
  const radius = coastal ? 0.205 : 0.18;
  g.box(...point(center, 6.84), 0.13, 0.39, 0.16, graphite, 3, yaw);
  g.box(...point(center, level), 0.58, 1.6, 0.38, gold, 0, yaw);
  plate(g, point, center, level, 0.196, 0.79, 1.78, 0.105, gold);
  plate(g, point, center, level, 0.212, 0.725, 1.715, 0.09, charcoal);

  function lens(height, color, material) {
    const rim = (angle, size, depth) => point(
      center + Math.sin(angle) * size, height + Math.cos(angle) * size, depth,
    );
    const apex = point(center, height, 0.27);
    const segments = coastal ? 12 : 10;
    const step = 2 * Math.PI / segments;
    for (let index = 0; index < segments; index++) {
      g.tri(apex, rim((index + 1) * step, radius, 0.23),
        rim(index * step, radius, 0.23), color, material);
    }
    const visor = (angle, front) => rim(angle, radius + 0.036,
      front ? 0.28 + 0.2 * Math.cos(angle) : 0.21);
    for (let index = -2; index < 2; index++) {
      const start = index * Math.PI / 4;
      const end = start + Math.PI / 4;
      g.quad(visor(start, false), visor(start, true), visor(end, true), visor(end, false), graphite);
    }
  }
  lens(level + 0.53, '#e52207', northSouth ? 17 : 19);
  lens(level, '#5c410a', 0);
  lens(level - 0.53, '#04c585', northSouth ? 16 : 18);
}

function approach(g, world, originX, originZ, yaw, curb, name, northSouth, featured) {
  const point = frame(originX, originZ, yaw);
  const coastal = northSouth && originX === 0;
  const inner = coastal ? 2.35 : 3.08;
  const mast = point(curb, sidewalk);
  world.solid(mast[0], mast[2], 0.38, 0.38, 7.6);
  g.box(...point(curb, sidewalk + 0.09), 0.49, 0.18, 0.49, graphite, 3);
  g.tube(point(curb, 0.32), point(curb, 7.6), 0.165, 0.09, steel, 3, 6);
  g.box(...point(curb, 6.98), 0.25, 0.33, 0.25, graphite, 3);
  g.tube(point(curb, 6.98), point(inner - 0.42, 6.98), 0.112, 0.068, steel, 3, 6);
  g.tube(point(curb, 7.52), point(curb - 3.45, 6.98), 0.043, 0.032, steel, 3, 4);
  if (coastal) {
    g.tube(point(curb, 0.34), point(curb, 1.06), 0.21, 0.18, enamel, 3, 8);
    g.tube(point(curb, 1.06), point(curb, 1.13), 0.185, 0.18, gold, 3, 8);
    signalHead(g, point, yaw, 8.65, true, true);
  }
  signalHead(g, point, yaw, inner, northSouth, coastal);
  streetSign(g, point, yaw, coastal ? 5.5 : 6, name, coastal, featured);
}

function lamp(g, world, originX, originZ, yaw, coastal) {
  const point = frame(originX, originZ, yaw);
  const level = coastal ? 8.45 : 7.35;
  const reach = coastal ? 2.68 : 2.08;
  const finish = coastal ? enamel : graphite;
  const sides = coastal ? 8 : 6;
  world.solid(originX, originZ, 0.31, 0.31, level - 0.85);
  g.tube(point(0, sidewalk), point(0, 0.94), 0.185, 0.124, finish, 3, sides);
  g.tube(point(0, 0.91), point(0, level - 0.82), 0.115, 0.074, steel, 3, sides);
  g.tube(point(0, level - 0.87), point(0, level - 0.16, 0.63), 0.08, 0.067, steel, 3, 5);
  g.tube(point(0, level - 0.17, 0.59), point(0, level + 0.04, reach - 0.31),
    0.069, 0.051, steel, 3, 5);
  if (coastal) {
    g.tube(point(0, sidewalk), point(0, 0.3), 0.23, 0.207, graphite, 3, 8);
    g.tube(point(0, 0.94), point(0, 1.02), 0.135, 0.126, gold, 3, 8);
    g.tube(point(0, level - 1.42), point(0, level - 0.05, 1.55), 0.048, 0.028, enamel, 3, 5);
  }

  const section = (offset, halfWidth, rise) => [
    point(-halfWidth, level + rise, reach + offset), point(halfWidth, level + rise, reach + offset),
    point(halfWidth, level - 0.065, reach + offset), point(-halfWidth, level - 0.065, reach + offset),
  ];
  const shell = [section(-0.57, 0.1, 0.08), section(-0.25, 0.25, 0.155),
    section(0.32, 0.225, 0.115), section(0.58, 0.11, 0.025)];
  g.quad(...shell[0], finish, 3);
  for (let index = 1; index < shell.length; index++) {
    const near = shell[index - 1];
    const far = shell[index];
    g.quad(near[0], far[0], far[1], near[1], silver, 3);
    g.quad(near[1], far[1], far[2], near[2], finish, 3);
    g.quad(near[2], far[2], far[3], near[3], finish, 3);
    g.quad(near[3], far[3], far[0], near[0], finish, 3);
  }
  g.quad(...shell[3].reverse(), finish, 3);
  g.box(...point(0, level - 0.09, reach + 0.055), 0.344, 0.072, 0.706, '#fff5c2', 15, yaw);
}

function hydrant(g, point) {
  const red = '#d83933';
  g.tube(point(0, sidewalk), point(0, 0.26), 0.204, 0.19, graphite, 3, 8);
  g.tube(point(0, 0.26), point(0, 0.94), 0.148, 0.142, red, 3, 8);
  g.tube(point(0, 0.92), point(0, 0.98), 0.18, 0.18, red, 3, 8);
  g.tube(point(0, 0.98), point(0, 1.11), 0.163, 0.077, red, 3, 8);
  g.tube(point(0, 1.11), point(0, 1.17), 0.043, 0.043, gold, 3, 6);
  g.tube(point(-0.25, 0.78), point(0.25, 0.78), 0.086, 0.086, red, 3, 8);
  g.tube(point(0, 0.64, 0.1), point(0, 0.64, 0.24), 0.108, 0.1, gold, 3, 8);
  g.tube(point(0, 0.64, 0.24), point(0, 0.64, 0.29), 0.049, 0.049, graphite, 3, 6);
}

function parkingMeter(g, point, yaw) {
  g.tube(point(0, sidewalk), point(0, 1.29), 0.051, 0.044, steel, 3, 6);
  g.box(...point(0, 1.45), 0.29, 0.46, 0.205, graphite, 3, yaw);
  g.box(...point(0, 1.68), 0.31, 0.068, 0.24, silver, 3, yaw);
  g.box(...point(0, 1.53, 0.109), 0.232, 0.132, 0.02, charcoal, 2, yaw);
  g.box(...point(0, 1.4, 0.11), 0.14, 0.027, 0.02, steel, 3, yaw);
  g.box(...point(0.08, 1.625, 0.111), 0.05, 0.02, 0.02, '#04c585', 0, yaw);
}

function bin(g, point) {
  g.tube(point(0, sidewalk), point(0, 0.27), 0.27, 0.29, graphite, 3, 10);
  g.tube(point(0, 0.27), point(0, 0.98), 0.29, 0.33, enamel, 3, 10);
  g.tube(point(0, 0.98), point(0, 1.15), 0.282, 0.26, charcoal, 0, 10);
  g.tube(point(0, 1.15), point(0, 1.24), 0.35, 0.26, steel, 3, 10);
  for (const side of [-1, 1]) {
    g.box(...point(side * 0.292, 1.06), 0.045, 0.21, 0.045, enamel, 3);
  }
}

function halfBlock(g, world, originX, originZ, span, northSouth, curb, pattern) {
  const coastal = northSouth && originX === 0;
  const position = (fraction, side) => northSouth
    ? [originX + side * curb, originZ + span * fraction, side * Math.PI / 2]
    : [originX + span * fraction, originZ + side * curb, side > 0 ? Math.PI : 0];
  const side = pattern % 2 ? 1 : -1;
  const light = (fraction, edge) => lamp(g, world, ...position(fraction, edge), coastal);
  light(0.23, side);
  if (coastal) light(0.23, -side);
  if (span > 0) {
    light(0.5, -side);
    if (coastal) light(0.5, side);
  }
  if (coastal || (span > 0 && pattern % 4 < 2)) {
    const [propX, propZ, yaw] = position(0.365, -side);
    const prop = [hydrant, bin, parkingMeter][pattern % 3];
    prop(g, frame(propX, propZ, yaw), yaw);
  }
}

export function buildFurniture(g, world) {
  const { xs, zs } = world;
  for (const [column, east] of xs.entries()) {
    const curbX = (east === 0 ? 11 : 8) + setback;
    const curbZ = 8 + setback;
    for (const [row, south] of zs.entries()) {
      g.group(east, south, 190);
      const featured = east === 0 && (south === 20 || south === -90);
      approach(g, world, east, south - curbZ, 0, curbX, streets[row], true, featured);
      approach(g, world, east, south + curbZ, Math.PI, curbX, streets[row], true, false);
      approach(g, world, east + curbX, south, Math.PI / 2, curbZ, avenues[column], false, false);
      approach(g, world, east - curbX, south, -Math.PI / 2, curbZ, avenues[column], false, false);

      for (const direction of [-1, 1]) {
        const nextZ = zs[row + direction];
        const nextX = xs[column + direction];
        const pattern = column * 5 + row + (direction < 0 ? 1 : 0);
        if (nextZ !== undefined) {
          halfBlock(g, world, east, south, nextZ - south, true, curbX, pattern);
        }
        if (nextX !== undefined) {
          halfBlock(g, world, east, south, nextX - east, false, curbZ, pattern + 3);
        }
      }
    }
  }
}
