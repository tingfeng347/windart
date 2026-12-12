const { sin, cos, sqrt, PI, hypot, min, max } = Math;
const turn = 2 * PI;
const right = [1, 0, 0];
const up = [0, 1, 0];
const sides = [-1, 1];
const ink = '#20282a';
const ivory = '#fff6dc';
const gold = '#eeb956';
const mint = '#66c2a5';
const teal = '#176c63';
const coral = '#ff6f61';
const vermilion = '#ca4036';
const white = '#fffefa';

const wardrobe = [
  { skin: '#c88760', hair: '#30221e', shirt: coral, pants: '#e8d9bd', shoes: white },
  { skin: '#8f5239', hair: '#251e1b', shirt: '#1b9e77', pants: '#e5c494', shoes: ivory, shorts: true, broad: true },
  { skin: '#d99d72', hair: '#563429', shirt: '#ffd92f', pants: '#fff2ce', shoes: '#a6492f', woman: true },
  { skin: '#efb990', hair: '#c3bdb0', shirt: '#fff8e9', pants: '#214d52', shoes: '#26484c', shorts: true, broad: true },
  { skin: '#734334', hair: '#271d1b', shirt: '#ed5542', pants: '#ed5542', shoes: gold, woman: true, shorts: true, tank: true },
  { skin: '#b87547', hair: '#d6a563', shirt: '#204f54', pants: mint, shoes: '#eb743d', shorts: true, tank: true },
  { skin: '#f1c2a0', hair: '#9f482b', shirt: '#fc8d62', pants: '#276756', shoes: white, woman: true }
];

const add = (point, vector, scale = 1) => [point[0] + vector[0] * scale, point[1] + vector[1] * scale, point[2] + vector[2] * scale];
const sub = (point, origin) => add(point, origin, -1);
const mix = (start, end, amount) => add(start, sub(end, start), amount);
const cross = ([ax, ay, az], [bx, by, bz]) => [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
const unit = vector => {
  const length = hypot(...vector);
  return vector.map(value => value / length);
};
const clamp = value => min(1, max(0, value));
const circle = (count, sample) => Array.from({ length: count }, (_, index) => sample(turn * index / count, index));

function section(center, axis, count, radius, thickness = radius, offset = 0, across = right) {
  const depth = unit(cross(across, axis));
  const width = cross(axis, depth);
  return circle(count, angle =>
    add(add(center, width, radius * sin(angle)), depth, offset + thickness * cos(angle)));
}

function cap(g, ring, color, mat = 0) {
  for (let index = 2; index < ring.length; index++) {
    g.tri(ring[0], ring[index - 1], ring[index], color, mat);
  }
}

function loft(g, rings, colors, caps = 0, mat = 0, mirrorEnd = false) {
  const count = rings[0].length;
  const last = rings.length - 1;
  const paint = row => typeof colors === 'string' ? colors : colors[row];
  const normals = rings.map((ring, row) => ring.map((_, index) => {
    const around = sub(ring[(index + 1) % count], ring[(index + count - 1) % count]);
    const along = sub(rings[min(row + 1, last)][index], rings[max(row - 1, 0)][index]);
    return unit(cross(around, along));
  }));
  for (let row = 0; row < last; row++) {
    const low = rings[row], high = rings[row + 1];
    const below = normals[row], above = normals[row + 1];
    for (let index = 0; index < count; index++) {
      const next = (index + 1) % count;
      if (mirrorEnd && row === last - 1) {
        g.smooth(low[index], low[next], high[index], below[index], below[next], above[index], paint(row), mat);
        g.smooth(low[next], high[next], high[index], below[next], above[next], above[index], paint(row), mat);
      } else {
        g.smooth(low[index], low[next], high[next], below[index], below[next], above[next], paint(row), mat);
        g.smooth(low[index], high[next], high[index], below[index], above[next], above[index], paint(row), mat);
      }
    }
  }
  if (caps & 1) cap(g, rings[0].slice().reverse(), paint(0), mat);
  if (caps & 2) cap(g, rings[last], paint(last - 1), mat);
}

function oval(point, height, width, depth, count, offset = 0) {
  return circle(count, angle => point(width * sin(angle), height, offset + depth * cos(angle)));
}

const walk = [
  [-.302, -.181, -.060, .061, .182, .293, .355, .246, -.024, -.259],
  [-.17, 0, 0, 0, 0, .16, .57, .53, .19, -.12]
];
const run = [
  [-.24, -.058, .124, .302, .454, .518, .39, .066, -.257, -.33],
  [-.083, 0, 0, .19, .74, 1.2, 1.37, .99, .46, -.14]
];

function periodic(values, time) {
  const cursor = time * values.length;
  const index = Math.floor(cursor);
  const frac = cursor - index;
  const sample = offset => values[(index + offset + values.length) % values.length];
  const prev = sample(-1), start = sample(0), end = sample(1), next = sample(2);
  return start + .5 * frac * (end - prev + frac * (2 * prev - 5 * start + 4 * end - next + frac * (3 * (start - end) + next - prev)));
}

function footstep(side, phase, pace, air) {
  const time = (phase / turn + (side < 0 ? .5 : 0) + 1) % 1;
  const running = pace === 2;
  const track = running ? run : walk;
  let advance = -.023 * side, angle = 0, lift = 0;
  if (air) {
    advance = (side > 0 ? -.205 : .44) + .026 * sin(phase);
    angle = side > 0 ? .32 : 1.02;
    lift = side > 0 ? .208 + .027 * cos(phase) : 0;
  } else if (pace) {
    const swing = clamp((time - (running ? .4 : .54)) / (running ? .6 : .46));
    advance = periodic(track[0], time);
    angle = periodic(track[1], time);
    lift = sin(PI * swing) ** 2 * (running ? .282 : .083) * (1 + .36 * cos(PI * swing));
  }
  const stance = air ? .117 : running ? .069 : pace ? .079 : .12;
  const ankle = [side * stance, lift + .102 * cos(angle) + (angle > 0 ? .214 : -.084) * sin(angle), advance];
  const toeOut = side * (pace || air ? .055 : .139);
  const shoe = (lateral, height, depth) => {
    const forward = depth * cos(angle) - (height - .102) * sin(angle);
    return [ankle[0] + lateral * cos(toeOut) - forward * sin(toeOut),
      ankle[1] + (height - .102) * cos(angle) + depth * sin(angle),
      ankle[2] + lateral * sin(toeOut) + forward * cos(toeOut)];
  };
  return { side, ankle, shoe, lift };
}

function pose(style, phase, pace, air) {
  const look = wardrobe[style];
  const gait = air ? 2 : pace;
  const beat = cos(phase), sway = sin(phase), breath = gait ? 0 : sin(phase + style);
  const twist = air ? 1 : gait ? beat : .17 + .08 * breath;
  const hips = -twist * [0.09, .122, .18][gait];
  const chest = twist * [.134, .152, .247][gait];
  const shift = air ? 0 : gait ? sway * (pace === 2 ? .018 : .033) : .011 + .004 * breath;
  const lean = air ? .205 : [.012, .071, .226][gait] + (gait ? .016 * sin(phase * 2) : .006 * breath);
  const feet = sides.map(side => footstep(side, phase, pace, air));
  const floor = min(feet[0].lift, feet[1].lift);
  let height = air ? .94 : [.98, .957 - .019 * cos(2 * phase - .6), .92 + .039 * cos(2 * phase + .72)][gait];
  for (const leg of feet) {
    leg.ankle[1] -= floor;
    const lateral = leg.side * (look.woman ? .101 : .093);
    const hip = [shift + lateral * cos(hips), 0, lateral * sin(hips)];
    const horizontal = hypot(hip[0] - leg.ankle[0], hip[2] - leg.ankle[2]);
    height = min(height, leg.ankle[1] + sqrt(.881 ** 2 - horizontal ** 2));
    leg.hip = hip;
  }
  for (const leg of feet) {
    leg.hip[1] = height;
    const vector = sub(leg.ankle, leg.hip);
    const length = hypot(...vector);
    const along = (length ** 2 + .45 ** 2 - .433 ** 2) / (2 * length);
    const bend = unit(cross(vector, [1, 0, .08 * leg.side]));
    leg.knee = add(add(leg.hip, vector, along / length), bend, -sqrt(.45 ** 2 - along ** 2));
  }
  const torso = (lateral, level, depth) => {
    const ratio = clamp((level - .98) / .46);
    const yaw = hips + (chest - hips) * ratio;
    const vertical = level - .98 + .004 * breath * ratio;
    const localZ = depth * cos(yaw) + lateral * sin(yaw);
    return [shift * (1 + .41 * ratio) + lateral * cos(yaw) - depth * sin(yaw),
      height + vertical * cos(lean) + localZ * sin(lean) - lateral * shift * 1.6,
      localZ * cos(lean) - vertical * sin(lean)];
  };
  const pivot = torso(0, 1.69, -.034);
  if (!gait) pivot[1] = 1.69;
  const yaw = gait ? .041 * twist : .082 * sway;
  const nod = gait ? .25 * lean + .027 * cos(2 * phase) : 0;
  const head = (lateral, level, depth) => {
    const localZ = depth * cos(nod) - (level - 1.69) * sin(nod);
    return [pivot[0] + lateral * cos(yaw) - localZ * sin(yaw),
      pivot[1] + (level - 1.69) * cos(nod) + depth * sin(nod),
      pivot[2] + lateral * sin(yaw) + localZ * cos(yaw)];
  };
  const arms = sides.map(side => {
    const pump = air ? side : side * cos(phase - .21);
    const width = look.woman ? .177 : look.broad ? .226 : .208;
    const shoulder = torso(side * width, 1.445, -.004);
    const swing = air ? -.28 - pump * .97 : [-.116 + side * (.04 + breath * .016), -.127 - .384 * pump, -.41 - .826 * pump][gait];
    const flex = air ? 1.19 - .27 * side : [.317, .417 - .114 * pump, 1.57 - .19 * pump - .11 * pump ** 2][gait];
    const flare = air ? .118 : (look.woman ? .058 : .043) + (gait === 2 ? .026 : 0);
    const elbow = add(shoulder, unit([side * flare, -.317 * cos(swing), -.317 * sin(swing)]), .319);
    const inward = air ? .013 : gait === 2 ? .009 + .126 * min(0, pump) ** 2 : .015 - .016 * pump * gait;
    const direction = unit([-side * inward, -.266 * cos(swing + flex), -.266 * sin(swing + flex)]);
    const wrist = add(elbow, direction, .268);
    return { shoulder, elbow, wrist, direction, side };
  });
  return { style, look, hero: style === 0, torso, head, feet, arms, gait, phase };
}

function sneaker(g, { hero, look }, { shoe }) {
  const count = hero ? 10 : 6;
  const sole = (height, scale) => circle(count, angle => {
    const depth = cos(angle);
    return shoe(sin(angle) * (.066 - .008 * depth) * scale, height, .149 * depth - .065);
  });
  const upper = circle(count, angle => shoe(.058 * sin(angle), .091 + .023 * cos(angle), .135 * cos(angle) - .061));
  const opening = oval(shoe, .134, .05, .066, count, -.004);
  if (!hero) {
    loft(g, [sole(0, .97), sole(.031, 1), upper, opening], ['#ede4d2', look.shoes, look.shoes], 3);
    return;
  }
  const bottom = sole(0, .94);
  const low = sole(.038, 1);
  loft(g, [bottom, sole(.012, 1), low], ['#ad8c65', '#f3edde'], 0, 6);
  const treads = [1, 1.58, 2, 2.42, 3, 3.52, 4].map(position => {
    const index = Math.floor(position), ratio = position - index;
    const left = mix(bottom[10 - index], bottom[9 - index], ratio);
    const edge = mix(bottom[index], bottom[index + 1], ratio);
    const middle = add(mix(left, edge, .5), sub(bottom[5], bottom[0]), .042);
    return [left, middle, edge];
  });
  for (let strip = 0; strip < 2; strip++) {
    g.tri(bottom[0], treads[0][strip], treads[0][strip + 1], '#956c49', 6);
    g.tri(bottom[5], treads[6][strip + 1], treads[6][strip], '#956c49', 6);
    for (let row = 0; row < 6; row++) {
      const start = treads[row], end = treads[row + 1];
      const rubber = ['#c79e74', '#a17850', '#ede2ce', teal, '#c79e74', '#ad8258'];
      g.quad(start[strip], end[strip], end[strip + 1], start[strip + 1], rubber[row], 6);
    }
  }
  loft(g, [low, upper, opening, oval(shoe, .133, .038, .05, count)], ['#fcfbf6', white, '#dedacf'], 2);
  for (const side of sides) {
    const patch = (lateral, level, depth) => shoe(side * lateral, level, depth);
    g.quad(patch(.06, .046, .004), patch(.065, .046, -.07), patch(.063, .067, -.092), patch(.054, .09, -.023), '#dfded6');
    g.quad(patch(.058, .055, .013), patch(.06, .056, -.006), patch(.052, .092, -.037), patch(.053, .095, -.018), teal);
    g.quad(shoe(0, .07, .085), patch(.035, .069, .058), patch(.031, .115, .052), shoe(0, .12, .076), coral);
  }
  g.quad(shoe(-.03, .084, -.157), shoe(.03, .084, -.157), shoe(.025, .149, -.046), shoe(-.025, .149, -.046), '#dedacf');
  for (let lace = 0; lace < 4; lace++) {
    const level = .097 + .012 * lace, depth = -.139 + .02 * lace;
    g.quad(shoe(-.033, level, depth), shoe(.033, level, depth + .005), shoe(.033, level + .006, depth + .012), shoe(-.033, level + .006, depth + .007), white);
  }
}

function trousers(g, person) {
  const { look, torso, hero, style, feet } = person;
  const count = hero ? 10 : 6, arc = hero ? 7 : 4;
  const width = look.woman ? .198 : look.broad ? .201 : .19;
  const belt = oval(torso, 1.009, width, .136, 2 * arc, .005);
  const waist = oval(torso, look.woman ? 1.112 : 1.041, look.woman ? .164 : .169, .113, 2 * arc);
  if (look.woman) {
    loft(g, [belt, oval(torso, 1.071, .174, .121, 2 * arc), waist], [look.pants, style === 4 ? ivory : look.pants], 2);
  } else {
    loft(g, [belt, waist], look.pants, 2);
  }
  for (const leg of feet) {
    const { hip, knee, ankle } = leg;
    const shin = unit(sub(knee, ankle)), thigh = unit(sub(hip, knee));
    const lower = (part, radius, depth, offset) => section(mix(ankle, knee, part), shin, count, radius, depth, offset);
    const upper = (part, radius, depth, offset) => section(mix(knee, hip, part), thigh, count, radius, depth, offset);
    const middle = unit(add(shin, thigh));
    const joint = section(knee, middle, count, .066, .074, -.005);
    const calf = (part, radius, depth) => section(mix(ankle, knee, part), unit(add(shin, middle, .95)), count, radius, depth, .004);
    const quadriceps = (part, radius, depth) => section(mix(knee, hip, part), unit(add(thigh, middle, .95)), count, radius, depth);
    const seat = section(mix(knee, hip, .682), unit(add(thigh, up, .16)), count, .093, .111);
    const top = circle(count, (_, index) => {
      const step = (index * leg.side + 1 + count) % count;
      if (step <= arc) return belt[(step * leg.side + 2 * arc) % (2 * arc)];
      if (hero) seat[index] = add(seat[index], right, leg.side * .018);
      return torso(0, .868, hero ? (step === 8 ? -.038 : .047) : .005);
    });
    const pants = (rings, colors) => loft(g, rings, colors, 1, 0, leg.side > 0);
    if (hero) {
      const hem = lower(.107, .059, .063);
      const below = calf(.714, .063, .068), above = quadriceps(.287, .074, .085);
      const kneecap = (axis, sign, edge) => {
        const round = section(add(knee, axis, sign * .032), unit(add(axis, middle, .62)), count, .067, .074, -.006);
        return circle(count, (angle, index) => mix(mix(joint[index], edge[index], .38), round[index], clamp(.29 - cos(angle))));
      };
      loft(g, [lower(-.022, .039), lower(.132, .041)], '#f7f3e9');
      pants([hem, lower(.157, .063, .067), lower(.181, .058), lower(.41, .061, .066, .004),
        lower(.59, .071, .076, .009), below, kneecap(shin, -1, below), joint, kneecap(thigh, 1, above), above,
        upper(.535, .087, .101, -.005), seat, top], ['#d1bd9f', '#f1e3c9', ...Array(10).fill(look.pants)]);
    } else if (look.shorts) {
      const end = style === 4 ? .47 : style === 5 ? .218 : .29;
      loft(g, [lower(-.026, .036), lower(.3, .041), calf(.65, .064, .069), joint, quadriceps(.3, .073, .08), upper(max(.4, end + .07), .078, .087)], look.skin);
      pants([upper(end, .088, .1), upper(end + .066, .09, .102), seat, top], [style === 5 ? ivory : look.pants, look.pants, look.pants]);
    } else {
      const flare = style === 2;
      pants([lower(-.012, .047), lower(.11, flare ? .089 : .05), calf(.59, flare ? .082 : .069, .077),
        joint, quadriceps(.32, .078, .091), seat, top], look.pants);
    }
    sneaker(g, person, leg);
  }
}

function fabric(rings, levels, radius, origin = 0) {
  const count = rings[0].length;
  return (distance, height, bias = .003) => {
    let row = 0;
    while (row + 2 < levels.length && levels[row + 1] < height) row++;
    const column = ((origin + distance / radius + turn) % turn) * count / turn;
    const index = Math.floor(column), next = (index + 1) % count;
    const across = column - index, along = clamp((height - levels[row]) / (levels[row + 1] - levels[row]));
    const lower = rings[row], upper = rings[row + 1];
    const base = lower[index], diagonal = upper[next];
    const point = across > along
      ? add(mix(base, lower[next], across), sub(diagonal, lower[next]), along)
      : add(mix(base, upper[index], along), sub(diagonal, upper[index]), across);
    const opposite = (index + count / 2) % count;
    const line = ring => mix(ring[opposite], ring[(opposite + 1) % count], across);
    return add(point, unit(sub(point, mix(line(lower), line(upper), along))), bias);
  };
}

function blossom(g, surface, distance, height, size, rotation, color) {
  const polar = (angle, length, width, bias) => surface(
    distance + (cos(angle) * length - sin(angle) * width) * size,
    height + (sin(angle) * length + cos(angle) * width) * size, bias);
  const center = surface(distance, height);
  for (let petal = 0; petal < 5; petal++) {
    const angle = rotation + petal * turn / 5;
    const edge = [polar(angle, .64, -.35), polar(angle, .96, -.18), polar(angle, .96, .22), polar(angle, .56, .36)];
    for (let index = 1; index < edge.length; index++) g.tri(center, edge[index - 1], edge[index], color);
  }
  cap(g, circle(5, angle => polar(angle, .235, 0, .0047)), color === ivory ? '#f3a423' : ivory);
  for (const direction of [rotation + .61, rotation + 3.14]) {
    const root = polar(direction, .52, 0), tip = polar(direction, 1.66, .125);
    g.tri(root, polar(direction, 1.09, -.217), tip, teal);
    g.tri(root, tip, polar(direction, .99, .24), mint);
    g.tri(polar(direction, .71, .02), polar(direction, 1.23, .41), polar(direction, 1.31, .83), teal);
  }
}

const backPrint = [
  [-.176, 1.398, .043, .18], [.016, 1.375, .063, 1.1], [.204, 1.407, .038, 2.3],
  [-.091, 1.286, .047, -.59], [.154, 1.277, .051, .62], [-.228, 1.219, .048, 2.3],
  [.018, 1.184, .035, -.03], [-.102, 1.103, .057, .21], [.134, 1.103, .062, 1.6],
  [-.22, 1.011, .038, -.9], [.015, 1.008, .043, 2.86], [.232, 1.028, .033, 1.1]
];
const frontPrint = [
  [-.152, 1.381, .048, 1.12], [.146, 1.38, .057, -.31], [-.08, 1.249, .039, .94],
  [.079, 1.236, .038, 2.01], [-.179, 1.143, .051, .23], [.17, 1.143, .055, 1.1],
  [-.078, 1.032, .047, 2.81], [.074, 1.02, .042, -.54]
];

function aloha(g, torso, rings, levels) {
  const rear = fabric(rings, levels, .169);
  const front = fabric(rings, levels, .169, PI);
  for (const [surface, print] of [[rear, backPrint], [front, frontPrint]]) {
    print.forEach((flower, index) => blossom(g, surface, ...flower, index % 3 === 0 ? '#ffbf79' : ivory));
  }
  for (const side of sides) {
    const edge = (distance, height, bias) => front(distance * side, height, bias);
    const lapel = edge(.134, 1.493, .013);
    const notch = edge(.119, 1.455, .019);
    const tip = edge(.079, 1.384, .018);
    const fold = edge(.04, 1.427, .017);
    const neck = torso(-side * .066, 1.541, -.061);
    const chest = front(0, 1.315, .005);
    const opening = [[.026, 1.378], [.052, 1.447], [.081, 1.49], [.13, 1.53]];
    let inside = chest, outside = chest;
    for (const [width, height] of opening) {
      const mid = front(0, height, .007), rim = edge(width, height, .01);
      g.tri(inside, mid, rim, wardrobe[0].skin);
      if (outside !== chest) g.tri(inside, rim, outside, wardrobe[0].skin);
      inside = mid;
      outside = rim;
    }
    g.quad(neck, lapel, notch, fold, '#ff9981');
    g.tri(notch, tip, fold, '#ff8b74');
    g.tri(fold, tip, front(0, 1.315, .007), vermilion);
    g.quad(tip, notch, edge(.115, 1.455, .02), edge(.078, 1.392, .019), ivory);
    g.quad(edge(.053, 1.454, .015), front(0, 1.405, .011), front(0, 1.41, .011), edge(.053, 1.459, .015), gold, 3);
  }
  const seam = [.951, 1.053, 1.162, 1.27, 1.319];
  for (let index = 1; index < seam.length; index++) {
    const bottom = seam[index - 1], top = seam[index];
    g.quad(front(-.009, bottom), front(.009, bottom), front(.009, top), front(-.009, top), '#e85044');
    cap(g, circle(5, angle => front(.005 * cos(angle), bottom + .03 + .005 * sin(angle), .006)), ivory);
  }
  for (let column = -3; column < 3; column++) {
    const edge = position => rear(.066 * position, 1.456 + .002 * position ** 2);
    const piping = position => rear(.066 * position, 1.46 + .002 * position ** 2);
    g.quad(edge(column), edge(column + 1), piping(column + 1), piping(column), '#ffa38a');
  }
  const band = oval(torso, 1.518, .105, .086, 12);
  const rim = oval(torso, 1.555, .076, .071, 12);
  for (let index = 8; index < 16; index++) {
    const first = index % 12, next = (first + 1) % 12;
    g.quad(band[first], band[next], rim[next], rim[first], vermilion);
  }
}

function shirt(g, { hero, look, style, torso, feet }) {
  const raise = angle => feet.reduce((height, { hip, knee, side }) => {
    const lift = clamp((hip[2] - knee[2] - .067) / .322);
    return height + lift * max(0, .54 * sin(angle) * side - .84 * cos(angle)) ** 2;
  }, 0);
  if (hero) {
    const levels = [.922, .944, 1.053, 1.162, 1.27, 1.378, 1.447, 1.49, 1.53];
    const profile = [[.21, .148], [.211, .149], [.185, .128], [.18, .122], [.196, .136], [.216, .144], [.23, .13], [.196, .105], [.085, .072]];
    const rings = profile.map(([width, depth], index) => circle(16, angle => {
      const lift = index < 3 ? raise(angle) : 0;
      const drape = index < 2 ? .02 * sin(angle) ** 2 - .008 * cos(angle) + .12 * lift : .044 * lift;
      const wrinkle = index < 5 ? .004 * sin(6 * angle + index * .4) : 0;
      return torso((width + wrinkle) * sin(angle), levels[index] + drape, (depth + wrinkle + .021 * lift) * cos(angle) + .004);
    }));
    loft(g, rings, [vermilion, coral, coral, coral, coral, coral, coral, coral], 3);
    aloha(g, torso, rings, levels);
    return;
  }
  const chest = look.woman ? .171 : look.broad ? .232 : .207;
  const hem = circle(8, angle => look.woman
    ? torso(.153 * sin(angle), 1.069, .108 * cos(angle))
    : torso((chest + .004) * sin(angle), .947 + .114 * raise(angle), .159 * cos(angle)));
  const rings = [hem,
    oval(torso, 1.159, look.woman ? .138 : chest * .86, look.woman ? .104 : .132, 8),
    oval(torso, 1.356, chest, .142, 8, look.woman ? -.014 : 0),
    oval(torso, 1.459, chest * 1.036, .112, 8), oval(torso, 1.521, .073, .068, 8)];
  if (style === 3) {
    rings.splice(2, 0, oval(torso, 1.211, .206, .135, 8), oval(torso, 1.277, .216, .139, 8));
    loft(g, rings, [ivory, teal, ivory, teal, ivory, teal], 3);
  } else {
    loft(g, rings, look.shirt, 3);
  }
  if (look.tank || style === 1) {
    loft(g, [oval(torso, 1.503, .12, .086, 8), oval(torso, 1.53, .071, .065, 8)], style === 1 ? '#154d45' : ivory);
  }
}

function wristwatch(g, wrist, axis) {
  const center = add(wrist, axis, .039);
  const normal = unit(cross(axis, cross([-.9, 0, .42], axis)));
  const dial = (height, radius) => section(add(center, normal, height), normal, 10, radius, radius, 0, axis);
  loft(g, [section(add(center, axis, -.014), axis, 10, .039, .041),
    section(add(center, axis, .014), axis, 10, .041, .043)], '#392d26', 0, 6);
  loft(g, [dial(.032, .025), dial(.046, .025), dial(.047, .021)], gold, 0, 3);
  cap(g, dial(.047, .021), ink, 2);
  const hand = add(center, normal, .048);
  const tangent = cross(normal, axis);
  g.tri(add(hand, tangent, -.002), add(hand, tangent, .002), add(hand, axis, .016), ivory);
  g.tri(add(hand, axis, -.002), add(hand, tangent, -.012), add(hand, axis, .002), gold);
}

function hand(g, { look, gait, hero }, { wrist, side, direction }, base) {
  const axis = unit(add(direction, right, -.102 * side));
  const across = unit(cross(axis, cross(right, axis)));
  const curl = gait === 2 ? .037 : .018;
  const palm = (length, bend, width, depth) => section(add(add(wrist, axis, length), across, -side * bend),
    axis.map(value => -value), base.length, width, depth);
  const tip = palm(gait === 2 ? .119 : .163, curl, .014, .029);
  const knuckles = palm(.087, .002, .026, .046);
  if (!hero) {
    loft(g, [tip, knuckles, base], look.skin, 1);
    return;
  }
  loft(g, [tip, palm(gait === 2 ? .111 : .137, curl * .46, .021, .041), knuckles, palm(.044, 0, .023, .043), base], look.skin, 1);
  const thumb = (length, inward, radius) => section(add(add(wrist, axis, length), across, -inward * side),
    axis.map(value => -value), 5, radius, radius, -.038);
  loft(g, [thumb(.093, .03, .009), thumb(.065, .024, .016), thumb(.032, 0, .014)], look.skin, 3);
  if (side < 0) wristwatch(g, wrist, direction.map(value => -value));
}

function arm(g, person, limb) {
  const { look, hero } = person;
  const { wrist, elbow, shoulder, side } = limb;
  const lower = unit(sub(elbow, wrist)), upper = unit(sub(shoulder, elbow));
  const count = hero ? 8 : 6;
  const scale = look.woman ? .855 : look.broad ? 1.074 : 1;
  const forearm = (ratio, width, depth) => section(mix(wrist, elbow, ratio), lower, count, width * scale, depth * scale);
  const bicep = (ratio, width, depth) => section(mix(elbow, shoulder, ratio), upper, count, width * scale, depth * scale);
  const base = forearm(0, .028, .034);
  const skin = [base, forearm(.634, .047, .051), section(elbow, unit(add(upper, lower)), count, .042 * scale, .046 * scale, .007),
    bicep(.29, .052, .058), bicep(.719, .058, .065)];
  if (hero) {
    const bend = unit(add(upper, lower));
    const round = (axis, sign, edge) => {
      const ring = section(add(elbow, axis, sign * .024), unit(add(axis, bend, .5)), count, .043, .046, .006);
      return circle(count, (angle, index) => mix(mix(skin[2][index], edge[index], .34), ring[index], clamp(.29 + cos(angle))));
    };
    skin.splice(2, 1, round(lower, -1, skin[1]), skin[2], round(upper, 1, skin[3]));
    skin.splice(1, 0, forearm(.25, .035, .039));
  }
  if (look.tank) {
    skin.push(section(shoulder, unit(add(up, upper)), count, .063 * scale, .067 * scale),
      section(add(add(shoulder, up, .047), right, -.022 * side), up, count, .033, .039));
  }
  loft(g, skin, look.skin, look.tank ? 2 : 0);
  hand(g, person, limb, base);
  if (look.tank) return;
  const segments = hero ? 10 : 6;
  const sleeve = (ratio, radius, depth) => section(mix(elbow, shoulder, ratio), upper, segments, radius * scale, depth * scale);
  const summit = add(add(shoulder, up, .055), right, -.037 * side);
  const crown = section(summit, up, segments, .041 * scale, .048 * scale);
  const shoulderRing = section(shoulder, unit(add(up, upper)), segments, .077 * scale, .09 * scale);
  if (!hero) {
    loft(g, [sleeve(.332, .071, .077), sleeve(.696, .082, .085), shoulderRing, crown], look.shirt, 3);
    return;
  }
  const rings = [sleeve(.329, .078, .084), sleeve(.368, .08, .085), sleeve(.392, .079, .084),
    sleeve(.688, .081, .092), shoulderRing, crown];
  loft(g, rings, [vermilion, '#ffaf8e', coral, coral, coral], 3);
  const print = fabric(rings, [0, .012, .02, .115, .214, .27], .079);
  blossom(g, print, side * .051, .105, .039, .25, ivory);
  blossom(g, print, side * .175, .151, .036, 1.32, '#ffcb82');
}

function shades(g, head, hero) {
  const outline = [[-.92, .64], [-.66, -.69], [-.364, -.96], [.54, -.89], [.92, -.45], [1, .76], [.79, .97], [-.68, .94]];
  for (const side of sides) {
    const lens = (width, height, depth) => outline.map(([horizontal, vertical]) => {
      const lateral = .042 + width * horizontal;
      return head(side * lateral, 1.696 + height * vertical, depth + lateral * .293);
    });
    const rim = lens(.037, .026, -.111);
    const glass = lens(.033, .022, -.112);
    cap(g, glass, '#142e33', 2);
    if (hero) {
      for (let index = 0; index < rim.length; index++) {
        const next = (index + 1) % rim.length;
        g.quad(rim[index], rim[next], glass[next], glass[index], ink);
      }
      g.quad(rim[5], rim[6], head(side * .09, 1.707, -.021), head(side * .09, 1.699, -.021), gold, 3);
    }
    g.quad(rim[5], head(side * .083, 1.705, -.087), head(side * .089, 1.683, .022), head(side * .089, 1.692, .019), ink);
  }
  g.quad(head(-.013, 1.702, -.111), head(.013, 1.702, -.111), head(.012, 1.709, -.11), head(-.012, 1.709, -.11), gold, 3);
}

function face(g, person) {
  const { hero, head, torso, look, style } = person;
  const count = hero ? 12 : 8;
  const skin = look.skin;
  const neck = look.woman ? .048 : .059;
  const neckRings = [oval(torso, 1.49, neck * 1.4, .075, count, -.009), oval(head, 1.636, neck, .062, count, .023)];
  if (hero) neckRings.splice(1, 0, oval(head, 1.563, .058, .066, count, .023));
  loft(g, neckRings, skin);
  const ring = (level, width, depth, offset) => oval(head, level, width * (look.woman ? .935 : 1), depth, count, offset);
  const jaw = [ring(1.58, .039, .042, -.048), ring(1.623, .068, .084, -.015),
    ring(1.676, .082, .099, .001), ring(1.73, .08, .096, .002), ring(1.774, .06, .078, .004)];
  if (hero) {
    jaw.splice(1, 0, ring(1.594, .059, .067, -.032));
    jaw.splice(3, 0, ring(1.65, .077, .092, -.005));
    jaw.splice(5, 0, ring(1.703, .08, .099, .001));
    loft(g, jaw, ['#774833', '#a56447', skin, skin, skin, skin, skin], 3);
  } else {
    loft(g, jaw, skin, 3);
  }
  const nose = head(0, 1.659, -.122);
  for (const side of sides) {
    const nostril = head(side * .017, 1.651, -.1);
    g.tri(head(0, 1.706, -.099), nose, nostril, skin);
    g.tri(nose, head(0, 1.646, -.101), nostril, hero ? '#9c563e' : skin);
    const earX = side * (look.woman ? .076 : .082);
    if (hero) {
      const ear = (level, width, depth) => circle(6, angle => head(earX + width * sin(angle), level, depth * cos(angle)));
      loft(g, [ear(1.639, .008, .01), ear(1.666, .016, .02), ear(1.694, .011, .013)], skin, 3);
      g.tri(head(.096 * side, 1.673, -.01), head(.092 * side, 1.651, .003), head(.098 * side, 1.677, .008), '#ab6447');
    } else {
      g.quad(head(earX, 1.642, -.012), head(earX * 1.17, 1.668, -.004), head(earX, 1.69, .018), head(earX * .9, 1.658, .018), skin);
      if (look.woman) {
        g.tri(head(earX, 1.65, -.004), head(earX * 1.13, 1.63, .005), head(earX, 1.65, .009), gold, 3);
      }
      if (style !== 3) {
        const eye = (lateral, height) => head(side * lateral, height, -.102 + lateral * .48);
        g.quad(eye(.023, 1.69), eye(.043, 1.692), eye(.044, 1.699), eye(.024, 1.699), ink);
        g.tri(eye(.017, 1.706), eye(.051, 1.714), eye(.027, 1.713), look.hair);
      }
    }
  }
  g.quad(head(-.025, 1.626, -.094), head(0, 1.62, -.102), head(.025, 1.626, -.094), head(0, 1.625, -.103), look.woman ? '#aa4537' : '#743f32');
  if (hero || style === 3) shades(g, head, hero);
}

function quiff(g, { head, look }) {
  const line = (width, depth, level, dip, lift, shift) => circle(16, angle => {
    const rear = max(0, cos(angle)), front = max(0, -cos(angle));
    const taper = level < 1.71 ? .041 * rear ** 3 : 0;
    return head(width * sin(angle) + shift, level - dip * rear + lift * front + .004 * sin(angle * 3),
      (depth - taper) * cos(angle) + .004);
  });
  const hair = [line(.082, .104, 1.702, .083, .038, 0), line(.086, .104, 1.724, .055, .024, 0),
    line(.089, .108, 1.747, .037, .012, 0), line(.094, .109, 1.771, .032, .007, -.005),
    line(.081, .092, 1.798, .028, .005, -.012), oval(head, 1.813, .049, .057, 16, -.007),
    oval(head, 1.82, .021, .025, 16, -.029)];
  loft(g, hair, ['#604336', '#473129', look.hair, '#37251f', '#3e2a23', '#432d23'], 3);
  for (const side of sides) {
    g.tri(head(.086 * side, 1.733, -.034), head(.079 * side, 1.673, -.029), head(.082 * side, 1.712, .002), look.hair);
  }
  for (let index = 0; index < 8; index++) {
    const fraction = index / 7, lateral = .148 * fraction - .074;
    const slope = (fraction - .5) ** 2;
    const start = head(lateral, 1.742 + .008 * fraction, -.101 + .167 * slope);
    const crest = head(lateral - .012, 1.82 - .082 * slope, -.048 - .015 * fraction);
    const end = head(lateral * .99 - .012, 1.745 - .051 * slope, .118 - .152 * slope);
    const left = head(lateral - .031, 1.798 - .128 * slope, .024);
    const rightEdge = head(lateral + .014, 1.807 - .135 * slope, .031);
    const sweep = head(lateral - .026, 1.815 - .096 * slope, .041);
    g.tri(start, left, crest, '#3b2720');
    g.tri(start, crest, rightEdge, '#50362a');
    g.quad(crest, left, end, sweep, look.hair);
    g.quad(crest, sweep, end, rightEdge, index % 3 ? '#452f24' : '#5b3e2f');
  }
}

function hairstyle(g, person) {
  const { style, head, look, phase, gait } = person;
  const bob = style === 6, bun = style === 4;
  const hair = look.hair;
  const hairline = circle(10, angle => {
    const front = max(0, -cos(angle)), rear = max(0, cos(angle));
    const base = bob ? 1.556 + .195 * min(1, front * 1.32) : 1.696 - .064 * rear + .046 * front;
    return head((bob ? .106 : .087) * sin(angle), base, (bob ? .125 : .107 - .016 * rear) * cos(angle));
  });
  const capHeight = bun ? 1.784 : 1.82;
  const crown = (height, width, depth) => oval(head, height, width, depth, 10, .005);
  const cut = [hairline, crown(1.751, bob ? .105 : .093, .112),
    crown(capHeight - .027, .085, .096), crown(capHeight, .043, .056)];
  const tint = style === 1 ? [hair, ivory, ivory] : style === 5 ? [hair, coral, hair] : hair;
  loft(g, cut, tint, 2);
  if (style === 1) {
    cap(g, oval(head, 1.753, .086, .078, 8, -.091), teal);
    g.quad(head(-.031, 1.748, .114), head(.031, 1.748, .114), head(.029, 1.771, .107), head(-.029, 1.771, .107), teal);
  } else if (style === 2) {
    const swing = sin(phase - .55) * (.012 + .033 * gait);
    const tail = (height, width, depth, shift) => circle(6, angle => head(swing * shift + width * sin(angle), height, depth + width * cos(angle)));
    loft(g, [tail(1.39, .026, .203, 1), tail(1.512, .049, .194, .84), tail(1.658, .054, .156, .24),
      tail(1.711, .037, .122, .08), tail(1.732, .041, .1, 0), tail(1.768, .036, .091, 0)],
    [hair, hair, hair, coral, hair], 3);
  } else if (bun) {
    loft(g, [oval(head, 1.699, .044, .051, 8, .09), oval(head, 1.746, .08, .083, 8, .095),
      oval(head, 1.798, .065, .073, 8, .097), oval(head, 1.82, .035, .043, 8, .087)], hair, 3);
    loft(g, [crown(1.744, .095, .115), crown(1.763, .093, .112)], gold);
  } else if (style === 5 || bob) {
    for (let index = 0; index < 10; index++) {
      const next = (index + 1) % 10, angle = (index + .9) * turn / 10;
      const edge = bob ? head(.093 * sin(angle), 1.72, .108 * cos(angle))
        : head(.108 * sin(angle), 1.752 + .026 * sin(3 * angle), .13 * cos(angle));
      g.tri(cut[2][index], cut[2][next], edge, hair);
    }
  }
}

export function buildPerson(g, style = 0, phase = 0, pace = 0, air = false) {
  const person = pose(style, phase, pace, air);
  trousers(g, person);
  shirt(g, person);
  for (const limb of person.arms) arm(g, person, limb);
  face(g, person);
  if (person.hero) quiff(g, person);
  else hairstyle(g, person);
}
