const TAU = Math.PI * 2;
const masterLevel = 0.74;
const clamp = value => Math.min(1, Math.max(0, value || 0));
const pitch = note => 440 * 2 ** ((note - 69) / 12);
const vary = amount => 1 + (Math.random() * 2 - 1) * amount;
const ratios = [498, 321, 229, 174, 138, 110];
const cooldown = new Map([
  ['horn', 0.36], ['crash', 0.23], ['door', 0.3], ['checkpoint', 0.24],
  ['finish', 1.8], ['click', 0.045], ['jump', 0.2],
]);

function gain(output, level) {
  const node = output.context.createGain();
  node.gain.value = level;
  node.connect(output);
  return node;
}

function pan(output, position) {
  if (!output.context.createStereoPanner) return output;
  const node = output.context.createStereoPanner();
  node.pan.value = position;
  node.connect(output);
  return node;
}

function filter(output, type, frequency, quality) {
  const node = output.context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = quality;
  node.connect(output);
  return node;
}

function wave(context, harmonics) {
  return context.createPeriodicWave(new Float32Array(harmonics.length + 1), Float32Array.of(0, ...harmonics));
}

function oscillator(context, shape, frequency) {
  const node = context.createOscillator();
  if (typeof shape === 'string') node.type = shape;
  else node.setPeriodicWave(shape);
  node.frequency.value = frequency;
  return node;
}

function sample(context, seconds, render, rate = 16000) {
  const buffer = context.createBuffer(1, Math.ceil(rate * seconds), rate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index++) data[index] = render(index / rate);
  return buffer;
}

function source(context, buffer, rate = 1) {
  const node = context.createBufferSource();
  node.buffer = buffer;
  node.playbackRate.value = rate;
  return node;
}

function fade(param, target, now, duration) {
  const current = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  param.linearRampToValueAtTime(target, now + duration);
}

function fire(output, node, time, volume, attack, hold, decay, offset = 0) {
  const envelope = gain(output, 0);
  const stop = time + attack + hold + decay;
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(volume, time + attack);
  if (hold > 0) envelope.gain.setValueAtTime(volume, time + attack + hold);
  envelope.gain.exponentialRampToValueAtTime(0.00001, stop);
  node.connect(envelope);
  node.start(time, offset);
  node.stop(stop + 0.005);
}

function tone(output, time, shape, from, to, volume, decay, attack = 0.004, hold = 0) {
  const node = oscillator(output.context, shape, from);
  if (from !== to) {
    node.frequency.setValueAtTime(from, time);
    node.frequency.exponentialRampToValueAtTime(to, time + Math.min(0.11, decay * 0.38));
  }
  fire(output, node, time, volume, attack, hold, decay);
}

function burst(output, noise, time, frequency, quality, volume, decay, attack = 0.002) {
  const band = filter(output, 'bandpass', frequency, quality);
  fire(band, source(output.context, noise), time, volume, attack, 0, decay, Math.random() * 2);
}

function motorLayer(output, harmonics) {
  const level = gain(output, 0);
  const motor = oscillator(output.context, wave(output.context, harmonics), 15);
  motor.connect(level);
  motor.start();
  return (now, frequency, volume) => {
    motor.frequency.setTargetAtTime(frequency, now, 0.045);
    level.gain.setTargetAtTime(volume, now, 0.032);
  };
}

function noiseLayer(output, noise, type, quality, rate, position, smoothing) {
  const level = gain(pan(output, position), 0);
  const band = filter(level, type, 500, quality);
  const loop = source(output.context, noise, rate);
  loop.loop = true;
  loop.connect(band);
  loop.start(0, Math.random() * noise.duration);
  return (now, frequency, volume) => {
    band.frequency.setTargetAtTime(frequency, now, smoothing);
    level.gain.setTargetAtTime(volume, now, smoothing);
  };
}

class Soundscape {
  constructor(output, noise) {
    this.output = output;
    this.noise = noise;
    this.gear = 0;
    this.lastShift = -1;
    this.nextStep = 0;
    this.foot = 1;
    this.exhaust = motorLayer(output, [0.03, 0.13, 0.42, 0.09, 0.14, 1, 0.11, 0.06, 0.22, 0.05, 0.08, 0.38, 0, 0, 0.1, 0, 0, 0.15]);
    this.intake = motorLayer(output, [0.1, 0.3, 0.58, 0.12, 0.15, 0.72, 0.06, 0.08, 0.46, 0, 0.06, 0.27, 0, 0, 0.14]);
    this.road = noiseLayer(output, noise, 'bandpass', 0.78, 0.79, 0, 0.1);
    this.scrub = noiseLayer(output, noise, 'bandpass', 1.5, 1.04, -0.14, 0.045);
    this.skid = noiseLayer(output, noise, 'bandpass', 32, 0.91, 0.19, 0.024);
    this.air = noiseLayer(output, noise, 'lowpass', -3, 0.67, -0.11, 0.23);
    this.swell = noiseLayer(output, noise, 'lowpass', -2, 0.96, -0.52, 0.28);
    this.foam = noiseLayer(output, noise, 'bandpass', 0.72, 1.13, 0.58, 0.26);
  }

  drive(now, speed, throttle, drift, inCar) {
    const load = inCar ? throttle : 0;
    const slip = inCar ? drift * clamp(speed / 4) : 0;
    const motion = inCar ? clamp(speed / 48) : 0;
    let gear = this.gear;
    if (!inCar || speed < 1) gear = 0;
    else if (!this.driving || now - this.lastShift > 0.44) {
      while (gear < ratios.length - 1 && speed * ratios[gear] > 4300 + 2050 * load) gear++;
      while (gear > 0 && speed * ratios[gear - 1] < 3100 + 1750 * load) gear--;
    }
    if (inCar && this.driving && this.gear !== gear) {
      this.lastShift = now;
      tone(this.output, now, 'sine', 103, 57, 0.045, 0.23, 0.011);
      burst(this.output, this.noise, now, 460, 0.9, 0.09, 0.23, 0.018);
    }
    this.gear = gear;
    this.driving = inCar;
    const clutch = clamp((now - this.lastShift) / 0.19);
    const idle = 860 + 15 * Math.sin(now * 9.3) + 9 * Math.sin(now * 17.7);
    const rpm = Math.min(7160, Math.max(idle + load * 1250, speed * ratios[gear] + 320 * load) + 1180 * slip);
    const crank = rpm / 60 * (1 - 0.045 * (1 - clutch));
    const power = inCar ? (0.55 + 0.45 * clutch) * (0.37 + 0.63 * load) : 0;
    this.exhaust(now, crank / 2, power * (0.114 + 0.038 * motion));
    this.intake(now, crank * (1.002 + 0.001 * Math.sin(now * 4.1)), power * (0.014 + 0.07 * load));
    this.road(now, 140 + 280 * motion + 85 * load, 0.17 * Math.sqrt(motion) + 0.042 * load);
    const flutter = Math.sin(now * 23) + 0.6 * Math.sin(now * 37.8);
    this.scrub(now, 740 + motion * 540 + flutter * 58, 0.25 * slip);
    this.skid(now, 925 + motion * 280 + slip * 215 + flutter * 46, 0.56 * slip ** 1.6);
  }

  update(now, { speed, throttle, drift, inCar, nearSea, walking }) {
    this.drive(now, speed, throttle, drift, inCar);
    const breeze = 0.5 + 0.28 * Math.sin(now * 0.55) + 0.2 * Math.sin(now * 1.21);
    const wind = clamp(speed / 58);
    this.air(now, 320 + 230 * breeze + 890 * wind, 0.023 + 0.02 * breeze + 0.12 * wind);
    const coast = nearSea * (inCar ? 0.48 : 1);
    const phase = now * 1.08 + 0.62 * Math.sin(0.37 * now);
    const crest = (0.5 + 0.5 * Math.sin(phase)) ** 2;
    const wash = (0.5 + 0.5 * Math.sin(phase - 0.89)) ** 3;
    this.swell(now, 380 + 490 * crest, coast * (0.064 + 0.2 * crest));
    this.foam(now, 1160 + 820 * wash, coast * (0.023 + 0.09 * wash));
    if (inCar || walking < 0.06) {
      this.nextStep = now;
    } else if (now >= this.nextStep) {
      this.foot *= -1;
      const step = pan(this.output, this.foot * 0.18);
      const weight = (0.36 + walking * 0.64) * vary(0.09);
      tone(step, now, 'sine', 146 * vary(0.1), 68, 0.091 * weight, 0.19);
      burst(step, this.noise, now, 430 * vary(0.18), 0.85, 0.43 * weight, 0.18);
      burst(step, this.noise, now + 0.056, 1870 * vary(0.25), 0.8, 0.13 * weight, 0.19, 0.012);
      this.nextStep = now + vary(0.035) / (1.48 + walking * 1.76);
    }
  }
}

function effect(output, noise, name, now, speed) {
  switch (name) {
    case 'horn': {
      const brass = wave(output.context, [0.75, 1, 0.53, 0.31, 0.16, 0.11, 0.04]);
      tone(pan(output, -0.12), now, brass, 342, 349, 0.138, 0.18, 0.021, 0.265);
      tone(pan(output, 0.12), now + 0.009, brass, 434, 441, 0.112, 0.16, 0.017, 0.238);
      break;
    }
    case 'crash': {
      const impact = 0.47 + 0.53 * clamp(speed / 30);
      tone(output, now, 'sine', 158, 45, 0.41 * impact, 0.54);
      burst(output, noise, now, 330, 0.7, 1.4 * impact, 0.52);
      burst(output, noise, now + 0.012, 2350, 0.9, 0.74 * impact, 0.29);
      for (const [index, frequency] of [315, 534, 892, 1463].entries()) {
        const time = now + index * 0.032 * vary(0.28);
        const side = pan(output, index % 2 ? 0.32 : -0.32);
        tone(side, time, 'triangle', frequency * vary(0.06), frequency * 0.92, 0.062 * impact, 0.39);
        burst(side, noise, time + 0.09, 3100 * vary(0.4), 2, 0.2 * impact, 0.18);
      }
      break;
    }
    case 'door': {
      const side = pan(output, -0.32);
      burst(side, noise, now, 1950, 1.5, 0.42, 0.12);
      tone(side, now + 0.074, 'sine', 128, 56, 0.29, 0.36);
      burst(side, noise, now + 0.07, 295, 0.72, 1.15, 0.28);
      burst(side, noise, now + 0.103, 1410, 1.2, 0.38, 0.14);
      break;
    }
    case 'click':
      tone(output, now, 'sine', 940, 630, 0.077, 0.077, 0.002);
      burst(output, noise, now, 2600, 1.1, 0.115, 0.051);
      break;
    case 'jump':
      tone(output, now, 'sine', 83, 183, 0.107, 0.38, 0.015);
      burst(output, noise, now, 830, 0.67, 0.27, 0.42, 0.065);
      break;
    case 'checkpoint':
    case 'finish': {
      const finish = name === 'finish';
      const notes = finish ? [66, 69, 76, 73, 78, 81, 86] : [74, 81, 85];
      const bell = wave(output.context, [1, 0.29, 0.06, 0.12]);
      notes.forEach((note, index) => {
        const time = now + index * (finish ? 0.112 : 0.078);
        const frequency = pitch(note);
        tone(pan(output, index % 2 ? -0.25 : 0.25), time, bell, frequency, frequency, 0.106, finish ? 1.08 : 0.61);
        tone(output, time + 0.014, 'sine', frequency * 0.501, frequency * 0.501, 0.038, 0.78);
      });
      if (finish) {
        burst(output, noise, now + 0.21, 2300, 0.7, 0.19, 1.5, 0.45);
        tone(output, now + 0.66, 'triangle', 147, 147, 0.12, 1.65);
      }
      break;
    }
  }
}

const stepTime = 60 / 108 / 4;
const Gmaj9 = [31, 54, 57, 59, 62];
const A13 = [33, 55, 59, 61, 66];
const Fsm9 = [30, 52, 56, 57, 61];
const Bm9 = [35, 54, 57, 61, 62];
const Em9 = [28, 55, 59, 62, 66];
const Fsm7 = [30, 52, 57, 61, 64];
const Dmaj9 = [38, 54, 57, 61, 64];
const Fs9 = [30, 52, 58, 61, 68];
const Am9 = [33, 55, 59, 60, 64];
const Gm6 = [31, 52, 57, 58, 62];

const verse = [
  [Gmaj9, [1, 71, 1.3], [3, 74, 2], [6, 78, 3.6], [11, 76, 1], [13, 74, 2]],
  [A13,   [0, 73, 4.5], [6, 69, 1.4], [9, 71, 1], [10, 73, 1.6], [14, 69, 1.5]],
  [Fsm9,  [1, 68, 1.3], [3, 69, 2], [6, 76, 3.4], [11, 73, 1], [13, 69, 1.4]],
  [Bm9,   [0, 71, 5.5], [9, 66, 1], [11, 69, 1.8], [14, 73, 1.3]],
  [Em9,   [0, 74, 3], [4, 71, 1.5], [7, 67, 1.4], [10, 66, 1], [11, 67, 1], [13, 71, 2]],
  [Fsm7,  [0, 69, 2.4], [3, 66, 2.4], [8, 73, 1.5], [10, 76, 3.5]],
  [Gmaj9, [1, 71, 1.2], [3, 74, 2], [6, 78, 2.4], [10, 81, 1.3], [12, 78, 2.6]],
  [A13,   [0, 76, 4.2], [6, 73, 2.6], [10, 71, 1.4], [13, 69, 1], [14, 73, 1.3]],
];

const chorus = [
  [Dmaj9, [0, 78, 5.6], [7, 76, 1.5], [10, 81, 2.5], [13, 78, 1.5], [15, 76, 0.8]],
  [Fs9,   [0, 73, 3.6], [6, 70, 1], [7, 73, 1.3], [10, 76, 4.5]],
  [Bm9,   [0, 74, 1.6], [3, 73, 1.6], [6, 71, 4], [12, 66, 1], [14, 69, 1.4]],
  [Am9,   [0, 72, 3.4], [5, 71, 1.3], [7, 69, 1.6], [10, 76, 2.6], [14, 72, 1.3]],
  [Gmaj9, [0, 71, 5], [7, 69, 1.5], [10, 74, 2.2], [13, 71, 1.5], [15, 69, 0.8]],
  [Fsm7,  [0, 66, 3.5], [6, 69, 1.5], [9, 73, 1.5], [11, 76, 3.5]],
  [Em9,   [0, 79, 2.4], [3, 78, 2.3], [6, 74, 1.6], [9, 71, 2.2], [12, 67, 2]],
  [A13,   [0, 69, 1.3], [3, 71, 2], [6, 73, 4.5], [12, 76, 1], [14, 74, 1.4]],
];

const bridge = [
  [Bm9,   [2, 66, 1.4], [5, 73, 1.2], [7, 74, 2.5], [12, 69, 1.5]],
  [Fsm7,  [2, 66, 1.4], [5, 69, 1.2], [7, 76, 3]],
  [Gmaj9, [2, 67, 1.4], [5, 71, 1.2], [7, 78, 2.5], [12, 74, 1.5]],
  [Gm6,   [2, 67, 1.4], [5, 70, 1.2], [7, 76, 3], [13, 74, 1.7]],
  [Dmaj9, [0, 73, 4], [6, 69, 1.4], [9, 66, 1], [11, 64, 2.6]],
  [Bm9,   [0, 66, 3], [4, 69, 1.4], [7, 71, 4.2], [13, 74, 1]],
  [Em9,   [0, 76, 3.6], [6, 71, 1.4], [9, 74, 1.4], [12, 78, 2.8]],
  [A13,   [0, 76, 1.5], [3, 73, 2.6], [6, 69, 4.4], [14, 73, 1.4]],
];

const score = [...verse, ...chorus, ...verse, ...bridge, ...chorus];
const bassLines = [
  [[0, 0, 2.4], [3, 12, 0.7], [6, 7, 1.6], [8, 0, 1.5], [11, 12, 1], [14, 7, 1.3]],
  [[0, 0, 3], [5, 7, 0.8], [7, 12, 1.3], [10, 0, 2.3], [13, 7, 1]],
  [[0, 0, 2], [3, 7, 1], [6, 12, 1.2], [9, 0, 0.9], [11, 7, 1.6], [14, 12, 1]],
  [[0, 0, 3.6], [6, 7, 1], [8, 12, 1], [10, 0, 2.3], [13, 7, 1]],
];

function instruments(context) {
  const keys = sample(context, 1.8, time => {
    const phase = TAU * 220 * time;
    const tine = Math.sin(phase * 2.003) * (0.28 + 1.19 * Math.exp(-9 * time));
    return (0.74 * Math.sin(phase + tine) + 0.25 * Math.sin(phase * 0.997)) * Math.exp(-1.7 * time);
  });
  const bass = sample(context, 1.45, time => {
    const phase = TAU * 55 * time + 0.44 * (1 - Math.exp(-85 * time));
    const bite = Math.sin(phase * 3) * 0.23 + Math.sin(phase * 5) * 0.12 + Math.sin(phase * 7) * 0.08;
    return (0.74 * Math.sin(phase) + 0.29 * Math.sin(phase * 2) + bite * Math.exp(-12 * time)) * Math.exp(-1.9 * time);
  });
  const mallet = sample(context, 1.1, time => {
    const phase = TAU * 440 * time;
    const ring = 0.28 * Math.sin(phase * 2.014) + 0.19 * Math.sin(phase * 3.986);
    return (0.71 * Math.sin(phase) + ring * Math.exp(-8 * time)) * Math.exp(-5.4 * time);
  });
  const kick = sample(context, 0.51, time => {
    const phase = TAU * (51 * time + 3.9 * (1 - Math.exp(-37 * time)));
    return Math.sin(phase) * Math.exp(-13 * time) + (Math.random() - 0.5) * 0.36 * Math.exp(-450 * time);
  });
  return { keys, bass, mallet, kick };
}

const kicks = [[0, 6, 10], [0, 3, 7, 10], [0, 6, 9, 14], [0, 6, 10, 13]];
const hatLevels = [0.043, 0.015, 0.067, 0.021];

class CoastRadio {
  constructor(output, noise) {
    this.context = output.context;
    this.noise = noise;
    this.bus = gain(output, 0);
    this.kit = instruments(this.context);
    this.left = pan(this.bus, -0.54);
    this.right = pan(this.bus, 0.54);
    this.hats = filter(this.left, 'highpass', 6700, -3);
    this.clav = filter(this.right, 'bandpass', 1720, 0.85);
    this.reed = wave(this.context, [1, 0.39, 0.16, 0.12, 0.056, 0.048, 0.028]);
    this.strum = wave(this.context, [0.4, 0.52, 0.27, 0.43, 0.12, 0.25, 0.1, 0.15, 0.08]);
    this.solo = gain(this.bus, 1);
    for (const [beats, side, volume] of [[3, this.right, 0.23], [6, this.left, 0.11]]) {
      const echo = this.context.createDelay();
      echo.delayTime.value = beats * stepTime;
      this.solo.connect(echo);
      echo.connect(filter(gain(side, volume), 'lowpass', 2600, -3));
    }
    this.cursor = 0;
    this.nextTime = 0;
    this.playing = false;
  }

  setPlaying(playing) {
    if (this.playing === playing) return;
    this.playing = playing;
    const now = this.context.currentTime;
    fade(this.bus.gain, playing ? 0.79 : 0, now, playing ? 0.09 : 0.17);
    if (playing) {
      this.nextTime = Math.max(this.nextTime, now + 0.025);
      this.schedule(now);
    }
  }

  schedule(now) {
    if (!this.playing) return;
    if (this.nextTime < now) this.nextTime = now + 0.01;
    while (this.nextTime < now + 0.32) {
      const bar = Math.floor(this.cursor / 16);
      const step = this.cursor % 16;
      this.playStep(this.nextTime, bar, step);
      this.nextTime += stepTime * (step % 2 ? 0.925 : 1.075);
      this.cursor = (this.cursor + 1) % (score.length * 16);
    }
  }

  drums(time, bar, step, sparse) {
    const fill = bar % 8 === 7 && step >= 12;
    if (sparse ? step === 0 : !fill && kicks[bar % 4].includes(step)) {
      fire(this.bus, source(this.context, this.kit.kick), time, step ? 0.215 : 0.25, 0.001, 0.16, 0.31);
    }
    if ((!sparse && step === 4) || step === 12) {
      const backbeat = time + 0.011;
      tone(this.bus, backbeat, 'sine', 226, 165, 0.13, 0.28, 0.001);
      burst(this.bus, this.noise, backbeat, 2200, 0.72, 0.35, 0.36);
      burst(this.right, this.noise, backbeat + 0.017, 1160, 0.85, 0.285, 0.29);
      burst(this.left, this.noise, backbeat + 0.029, 1530, 1.1, 0.22, 0.33);
    }
    if (fill) {
      const drum = [246, 207, 166, 125][step - 12];
      tone(step % 2 ? this.left : this.right, time, 'triangle', drum * 1.23, drum, 0.126, 0.41);
      if (step === 12) burst(this.bus, this.noise, time, 3800, 0.8, 0.16, 1.35, stepTime * 4);
    } else if (step === 3 || step === 11 || (step === 14 && bar % 2)) {
      const conga = step === 11 ? 288 : 387;
      tone(this.right, time, 'sine', conga * 1.19, conga, sparse ? 0.097 : 0.051, 0.24);
      burst(this.right, this.noise, time, 1800, 1, 0.11, 0.09);
    }
    if (!sparse || step % 2 === 0) {
      const open = step === 14 && bar % 2 === 0;
      const hat = source(this.context, this.noise, vary(0.1));
      fire(this.hats, hat, time, hatLevels[step % 4] * vary(0.1), 0.001, 0, open ? 0.56 : 0.115, Math.random() * 3);
    }
  }

  melody(time, note, length, bar) {
    const frequency = pitch(note);
    const muted = bar >= 24 && bar < 28;
    const answer = bar >= 16 && bar < 24 && bar % 2 === 1;
    const mallet = source(this.context, this.kit.mallet, frequency / 440);
    fire(this.solo, mallet, time, muted || answer ? 0.161 : 0.062, 0.003, length * stepTime, 0.38);
    if (muted || answer) return;
    const lead = oscillator(this.context, this.reed, frequency);
    lead.detune.setValueAtTime(length > 2 ? -34 : -10, time);
    lead.detune.setTargetAtTime(0, time + 0.004, 0.018);
    let vibrato = 9;
    for (let tick = 0.14; tick < length * stepTime; tick += 0.096) {
      lead.detune.setTargetAtTime(vibrato, time + tick, 0.032);
      vibrato = -vibrato;
    }
    fire(this.solo, lead, time, 0.085, 0.022, length * stepTime * 0.77, 0.39);
    if (bar >= 32) tone(this.left, time + 0.012, 'triangle', frequency * 0.502, frequency * 0.502, 0.039, 0.35, 0.019, length * stepTime * 0.7);
  }

  playStep(time, bar, step) {
    const row = score[bar];
    const chord = row[0];
    const sparse = bar >= 24 && bar < 28;
    const refrain = (bar >= 8 && bar < 16) || bar >= 32;
    this.drums(time, bar, step, sparse);
    for (const [beat, interval, duration] of bassLines[bar % 4]) {
      if (step !== beat || (sparse && step % 2)) continue;
      const bass = source(this.context, this.kit.bass, pitch(chord[0] + interval) / 55);
      fire(this.bus, bass, time + 0.006, interval ? 0.165 : 0.19, 0.005, duration * stepTime, 0.21);
    }
    if (step === 15 && bar % 2 === 1 && bar % 8 !== 7) {
      const nextRoot = score[(bar + 1) % score.length][0][0];
      const pickup = source(this.context, this.kit.bass, pitch(nextRoot - 1) / 55);
      fire(this.bus, pickup, time, 0.127, 0.004, 0.067, 0.13);
    }
    if (step === 0 || (!sparse && (step === 6 || step === (bar % 2 ? 11 : 10)))) {
      const hold = sparse ? 0.89 : step === 0 ? 0.36 : step === 6 ? 0.1 : 0.24;
      for (let voice = 1; voice < chord.length; voice++) {
        const key = source(this.context, this.kit.keys, pitch(chord[voice]) / 220);
        fire(voice % 2 ? this.left : this.right, key, time + voice * 0.006, 0.056, 0.007, hold, 0.59);
      }
    }
    if (!sparse && (step === 2 || step === 9 || (step === 14 && refrain))) {
      for (let voice = 2; voice < chord.length; voice++) {
        const frequency = pitch(chord[voice] + 12);
        tone(this.clav, time + 0.005 * voice, this.strum, frequency, frequency, 0.053, 0.15, 0.002, 0.028);
      }
    }
    for (let index = 1; index < row.length; index++) {
      const [beat, note, length] = row[index];
      if (step === beat) this.melody(time, note, length, bar);
    }
  }
}

export class GameAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.paused = false;
    this.radio = false;
    this.inCar = false;
    this.speed = 0;
    this.lastPlayed = new Map();
  }

  async unlock() {
    if (this.context?.state === 'running') return true;
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return false;
    if (!this.context || this.context.state === 'closed') {
      let context;
      try {
        context = new Context();
        this.master = gain(context.destination, this.muted || this.paused ? 0 : masterLevel);
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 8;
        limiter.ratio.value = 6;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.17;
        limiter.connect(this.master);
        this.mix = filter(limiter, 'highpass', 28, -3);
        this.background = gain(this.mix, 1);
        this.noise = sample(context, 4.3, () => Math.random() * 2 - 1, Math.min(32000, context.sampleRate));
        this.world = new Soundscape(this.background, this.noise);
        this.station = null;
        this.nextMix = 0;
        this.lastPlayed.clear();
        this.context = context;
      } catch {
        context?.close?.()?.catch(() => {});
        return false;
      }
    }
    try {
      if (this.context.state !== 'running') await this.context.resume();
      this.syncVolume();
      return true;
    } catch {
      return false;
    }
  }

  setMuted(value) {
    if (this.muted === !!value) return;
    this.muted = !!value;
    this.syncVolume();
  }

  setRadio(value) {
    this.radio = !!value;
    this.syncRadio();
  }

  syncVolume() {
    if (!this.context) return;
    const silent = this.muted || this.paused;
    const context = this.context;
    fade(this.master.gain, silent ? 0 : masterLevel, context.currentTime, silent ? 0.014 : 0.034);
    clearTimeout(this.sleepTimer);
    if (silent) {
      this.sleepTimer = setTimeout(() => {
        if (context.state !== 'running') return;
        context.suspend().then(() => {
          if (!this.paused && !this.muted && context === this.context) return context.resume();
        }).catch(() => {});
      }, 65);
    } else {
      if (context.state === 'suspended') context.resume().catch(() => {});
      this.nextMix = 0;
      this.syncRadio();
    }
  }

  syncRadio() {
    if (!this.context) return;
    const playing = this.radio && this.inCar;
    if (playing && !this.station && !this.muted && !this.paused) {
      this.station = new CoastRadio(this.background, this.noise);
    }
    this.station?.setPlaying(playing);
  }

  update({ speed = 0, throttle, drift, inCar, nearSea, walking, paused } = {}) {
    this.speed = Math.min(120, Math.max(0, speed || 0));
    const changed = this.inCar !== !!inCar;
    this.inCar = !!inCar;
    if (this.paused !== !!paused) {
      this.paused = !!paused;
      this.syncVolume();
    }
    if (changed) this.syncRadio();
    if (!this.context || this.paused || this.muted) return;
    const now = this.context.currentTime;
    if (changed || now >= this.nextMix) {
      this.nextMix = now + 0.023;
      this.world.update(now, {
        speed: this.speed, inCar: this.inCar, throttle: clamp(throttle), drift: clamp(drift),
        nearSea: clamp(nearSea), walking: clamp(walking),
      });
    }
    this.station?.schedule(now);
  }

  play(name) {
    if (!this.context || this.muted || this.paused || !cooldown.has(name)) return;
    const now = this.context.currentTime;
    if (now < (this.lastPlayed.get(name) ?? 0)) return;
    this.lastPlayed.set(name, now + cooldown.get(name));
    if (name === 'finish' || name === 'checkpoint') {
      fade(this.background.gain, 0.62, now, 0.019);
      this.background.gain.setTargetAtTime(1, now + (name === 'finish' ? 0.92 : 0.24), 0.18);
    }
    effect(this.mix, this.noise, name, now, this.speed);
  }
}
