(() => {
  const figure = document.querySelector("[data-vla-story]");
  if (!figure) return;
  const board = figure.querySelector(".vla-board");
  const prepare = prepareMethodMedia(figure, board);
  const button = figure.querySelector("[data-vla-play]");
  const narrow = matchMedia("(max-width: 820px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const blue = "#437bc6", violet = "#8175c0";
  const sub = n => String(n).replace(/\d/g, d => "₀₁₂₃₄₅₆₇₈₉"[d]);
  const progress = (t, start, span) => Math.max(0, Math.min(1, (t - start) / span));
  const ease = t => t * t * (3 - 2 * t);
  const start = 1900, cycle = 2820, duration = start + 4 * cycle;
  let render, elapsed = 0, last, frame, playing = false, visible = false;
  let autoplay = !navigator.connection?.saveData;

  function node(parent, tag, attrs) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    parent.append(el);
    return el;
  }

  function group(parent, x = 0, y = 0, style = "") {
    return node(parent, "g", {transform: `translate(${x} ${y})`, class: style});
  }

  function text(parent, x, y, content, style = "", anchor = "middle") {
    const label = node(parent, "text", {x, y, class: style, "text-anchor": anchor});
    label.textContent = content;
    return label;
  }

  function box(parent, x, y, width, height, fill, stroke = "none", rx = 6) {
    return node(parent, "rect", {x, y, width, height, rx, fill, stroke});
  }

  function line(parent, d, stroke = "#afc2da", width = 1.1) {
    return node(parent, "path", {d, fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round"});
  }

  function fade(el, opacity) {
    if (el.style.opacity === "" || Number(el.style.opacity) !== opacity)
      el.style.opacity = opacity.toFixed(3);
  }

  function signal(parent, d, color = blue, width = 1.1) {
    fade(line(parent, d, color, width), .28);
    const pulse = line(parent, d, color, 3);
    pulse.setAttribute("pathLength", 100);
    pulse.setAttribute("stroke-dasharray", "9 110");
    return p => {
      fade(pulse, Math.min(1, p * 8, (1 - p) * 8));
      if (p > 0 && p < 1) pulse.setAttribute("stroke-dashoffset", 9 - p * 109);
    };
  }

  function inputs(svg, wires, mobile) {
    const width = mobile ? 350 : 912, height = mobile ? 516 : 416;
    const size = mobile ? 82 : 106;
    const frames = [...board.querySelectorAll("img[data-src]")];
    const tags = [];
    if (mobile) {
      text(svg, 1, 20, "Policy inputs", "heading", "start");
      text(svg, 349, 20, "System prompt + task instruction", "", "end");
    } else {
      text(svg, 1, 26, "Policy inputs", "heading", "start");
      text(svg, 1, 45, "System prompt + task instruction", "", "start");
    }
    const prompt = group(svg, 1, mobile ? 32 : 62);
    box(prompt, 0, 0, mobile ? 348 : 171, 30, "#e9f1fc", "#bdcfe7", 8);
    text(prompt, mobile ? 174 : 85.5, 20, "“Stack the green block”", "label");
    if (!mobile) text(svg, 1, 120, "Observation–action history", "label", "start");

    frames.forEach((image, i) => {
      const x = mobile ? 1 + i * 133 : 33;
      const y = mobile ? 104 : 168 + i * 84;
      image.style.width = size / width * 100 + "%";
      image.style.left = x / width * 100 + "%";
      image.style.top = (y - size * 9/32) / height * 100 + "%";
      if (i === 2) return;
      const tag = group(svg, mobile ? x + 107 : 86, mobile ? y : y + 42);
      line(tag, mobile ? "M-25 0H26" : "M0 -10V10");
      box(tag, -18, -9, 36, 18, "#edf2fb", "#c5d4ec", 5);
      text(tag, 0, 4, i ? "aₜ₋₁" : "aₜ₋₂", "token");
      tags.push(tag);
    });
    const links = mobile
      ? ["M175 62V81", "M175 127V153"]
      : ["M172 77C212 77 194 193 240 193", "M139 168C202 168 191 207 240 207",
         "M139 252C193 252 200 221 240 221", "M139 336C215 336 190 235 240 235"];
    const paths = links.map(d => signal(wires, d));
    return time => {
      fade(prompt, .54 + .46 * progress(time, 0, 300));
      frames.forEach((img, i) => {
        const p = ease(progress(time, 200 + i * 290, 450));
        fade(img, .48 + .52 * p);
        img.style.transform = `translateY(${5 * (1 - p)}px)`;
      });
      tags.forEach((tag, i) => fade(tag, .36 + .64 * progress(time, 430 + i * 290, 300)));
      paths.forEach((move, i) => move(progress(time, mobile ? i * 920 : 570 + i * 160, 640)));
    };
  }

  function policy(svg, mobile) {
    const defs = node(svg, "defs", {});
    const glass = node(defs, "linearGradient", {id: "vla-glass", x2: ".9", y2: "1"});
    node(glass, "stop", {offset: 0, "stop-color": "#f7fbff"});
    node(glass, "stop", {offset: 1, "stop-color": "#d8e7fd"});
    const panel = group(svg, mobile ? 47 : 240, mobile ? 153 : 136, "shadow");
    const w = mobile ? 246 : 157, h = mobile ? 72 : 155;
    for (let i = 2; i >= 0; i--)
      box(panel, i * 3, i * 3, w, h, "url(#vla-glass)", "#a4bedf", 13);
    const icon = group(panel, mobile ? 36 : w/2, mobile ? 45 : 51);
    const layers = ["#78a4e1", "#aac9ef", "#d8e8ff"].map((fill, i) => {
      const layer = group(icon);
      node(layer, "path", {d: "M-23 0L0 -11L23 0L0 11Z", fill, stroke: blue});
      return layer;
    });
    text(panel, mobile ? 145 : w/2, mobile ? 27 : 88, "AR VLA", "heading");
    const cache = group(panel, mobile ? 67 : 10, mobile ? 38 : 103);
    box(cache, 0, 0, mobile ? 172 : 137, mobile ? 24 : 39, "#f6faff", "#b9cee9", 7);
    text(cache, mobile ? 43 : 68, mobile ? 16 : 14, "Cached prefix", "label");
    const memory = [0,1,2].map(i => {
      const x = (mobile ? 87 : 28) + i * 28, y = mobile ? 4 : 19;
      box(cache, x, y, 24, 16, "#e6effb", "#d4e0f1", 4);
      const chip = group(cache, x, y);
      box(chip, 0, 0, 24, 16, "#cddffc", "#93b5eb", 4);
      text(chip, 12, 12, "c" + sub(i+1), "token");
      return chip;
    });
    return (time, phase) => {
      layers.forEach((layer, i) => {
        const rise = Math.sin(Math.PI * progress(time, 1380 + 70 * i, 550))
          + Math.sin(Math.PI * progress(phase, 70 * i, 620));
        layer.setAttribute("transform", `translate(0 ${-i * 8 - 4 * rise})`);
      });
      memory.forEach((chip, i) => fade(chip, ease(progress(time, start + i * cycle + 2430, 310))));
    };
  }

  function outputs(svg, wires, mobile) {
    const slots = [];
    if (mobile) {
      text(svg, 6, 501, "Action chunk", "heading", "start");
      text(svg, 325, 501, "4 commands · 20 Hz control", "", "end");
    } else {
      text(svg, 733, 26, "Action chunk", "heading", "start");
      text(svg, 733, 45, "4 commands · 20 Hz control", "", "start");
    }
    const tail = mobile
      ? "H327 Q338 471 338 460 V202 Q338 191 327 191 H300"
      : "V367 Q894 384 877 384 H336 Q318 384 318 366 V298";
    line(wires, mobile ? "M306 187l-6 4 6 4" : "M314 304l4 -6 4 6", blue, 1.5);
    if (mobile) text(svg, 323, 181, "Append", "", "middle");
    else text(svg, 610, 404, "Append the command to the cached prefix", "label");

    // The final command closes the chunk. Only its predecessors feed another pass.
    const feedback = group(svg);
    box(feedback, mobile ? -10 : -15, -10, mobile ? 20 : 30, 20, "#dbe9ff", "#719bd7");
    const returning = text(feedback, 0, 4, "", "token");
    for (let i = 0; i < 4; i++) {
      const x = mobile ? 6 + 83 * i : 733, y = mobile ? 412 : 72 + i * 77;
      const w = mobile ? 70 : 143, h = mobile ? 46 : 52;
      const slot = group(svg, x, y);
      box(slot, 0, 0, w, h, "#f0f3f8", "#d3deec", 9);
      const face = group(slot, 0, 0, "shadow");
      box(face, 0, 0, w, h, "url(#vla-glass)", "#98b6df", 9);
      text(slot, mobile ? 35 : 27, mobile ? 17 : 31, "c" + sub(i+1), "token");
      const values = Array.from({length: 14}, (_, j) => {
        const size = mobile ? 5 : 8;
        const dx = (mobile ? 11 : 50) + (j % 7) * (size + (mobile ? 2 : 3));
        const dy = (mobile ? 23 : 16) + (j < 7 ? 0 : size + 3);
        box(slot, dx, dy, size, size, "#d5dfec", "none", 2);
        const tile = box(slot, dx, dy, size, size, j < 7 ? blue : violet, "none", 2);
        return {tile, x: x + dx + size/2, y: y + dy + size/2};
      });
      let append;
      if (i < 3) {
        line(wires, mobile ? `M${x+w} 435h13m-4 -3l4 3-4 3` : `M804 ${y+h}v25m-4 -5l4 5 4 -5`);
        const bend = mobile
          ? `M${x+35} 458 Q${x+35} 471 ${x+48} 471`
          : `M876 ${y+26} Q894 ${y+26} 894 ${y+40}`;
        const path = line(wires, bend + tail, blue, 1.4);
        fade(path, 0);
        fade(line(wires, bend + (i === 0 ? tail : ""), blue, 1.4), .35);
        const length = path.getTotalLength();
        append = t => {
          const p = ease(progress(t, 1580, 1040));
          fade(path, .42 * Math.sin(Math.PI * p));
          if (p <= 0 || p >= 1) return;
          const {x, y} = path.getPointAtLength(length * p);
          returning.textContent = "c" + sub(i+1);
          feedback.setAttribute("transform", `translate(${x} ${y})`);
          fade(feedback, Math.min(1, p*10, (1-p)*10));
        };
      }
      slots.push({values, face, append});
    }
    svg.append(feedback);
    return {
      slots,
      draw(time) {
        fade(feedback, 0);
        slots.forEach(({values, face, append}, i) => {
          const local = time - start - i * cycle;
          fade(face, ease(progress(local, 1010, 500)));
          values.forEach(({tile}) => fade(tile, ease(progress(local, 1380, 170))));
          append?.(local);
        });
      }
    };
  }

  function decoder(svg, wires, mobile, slots) {
    const names = ["x", "y", "z", "rx", "ry", "rz", "grip"];
    text(svg, mobile ? 1 : 482, mobile ? 255 : 26, "Parallel decoding", "heading", "start");
    text(svg, mobile ? 329 : 482, mobile ? 255 : 45, "14 fields in one pass", "", mobile ? "end" : "start");
    const tokens = group(svg);
    const channels = Array.from({length: 14}, (_, i) => {
      const color = i < 7 ? blue : violet;
      const x = mobile ? 12.5 + i * 23.6 : 482;
      const y = mobile ? 298 : 77 + i * 20.5 + (i < 7 ? 0 : 10);
      const port = mobile ? 166 + (i - 6.5) * 3.6 : 216 + (i - 6.5) * 6;
      const incoming = signal(wires, mobile
        ? `M${port} 231 C${port} 276 ${x} 261 ${x} 298`
        : `M403 ${port} C447 ${port} 438 ${y} 482 ${y}`, color);
      const field = group(svg, x, y);
      field.style.setProperty("--field-color", i < 7 ? "#305e9f" : "#66569b");
      const label = (i < 7 ? "L" : "R") + names[i % 7];
      const bg = i < 7 ? "#e4effe" : "#eeebfb";
      box(field, mobile ? -11 : 0, mobile ? 0 : -9, mobile ? 22 : 67, mobile ? 22 : 18, bg, "none", 5);
      const query = text(field, mobile ? 0 : 33, mobile ? 15 : 4, label, "field");
      if (mobile && label.length > 4) {
        query.setAttribute("textLength", 20);
        query.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
      const value = group(field, mobile ? 0 : 108, mobile ? 337-y : 0);
      if (!mobile) line(field, "M67 0H80");
      box(value, mobile ? -11 : -28, mobile ? -12 : -9, mobile ? 22 : 56, mobile ? 24 : 18, bg, color, 5);
      text(value, 0, 4, "v" + sub(i+1), "token");
      const dot = box(tokens, -3.5, -3.5, 7, 7, color, "none", 2);
      return {incoming, value, dot, x: mobile ? x : x+136, y: mobile ? 350 : y};
    });
    // All fields move on the same clock. Each pass changes only the destination command.
    svg.append(tokens);
    const routes = slots.map(({values}) => {
      const bundle = group(wires);
      const paths = channels.map(({x, y}, i) => {
        const to = values[i];
        const d = mobile
          ? `M${x} ${y} C${x} 383 ${to.x} 380 ${to.x} 412`
          : `M${x} ${y} C681 ${y} 675 ${to.y} 733 ${to.y + (i%7 - 3)*1.8}`;
        const path = line(bundle, d, i < 7 ? blue : violet);
        return {path, length: path.getTotalLength()};
      });
      return {bundle, paths};
    });
    return (phase, index) => {
      const p = ease(progress(phase, 810, 710));
      const strength = .2 + .8 * ease(progress(phase, 380, 320));
      const blend = ease(progress(phase, 0, 380));
      routes.forEach(({bundle}, k) => {
        const intensity = k === index ? (index ? blend : 1) : k === index - 1 ? 1 - blend : 0;
        fade(bundle, .016 + .304 * intensity);
      });
      channels.forEach(({incoming, value, dot}, i) => {
        incoming(progress(phase, 0, 490));
        fade(value, strength);
        fade(dot, Math.min(1, p*7, (1-p)*10));
        if (p <= 0 || p >= 1) return;
        const {path, length} = routes[index].paths[i];
        const point = path.getPointAtLength(length * Math.min(1, p/.78));
        const to = slots[index].values[i];
        const land = progress(p, .78, .22);
        const x = point.x + (to.x - point.x) * land;
        const y = point.y + (to.y - point.y) * land;
        dot.setAttribute("transform", `translate(${x} ${y})`);
      });
    };
  }

  function layout() {
    const mobile = narrow.matches;
    const svg = board.querySelector(".vla-flow");
    svg.replaceChildren();
    svg.setAttribute("viewBox", mobile ? "0 0 350 516" : "0 0 912 416");
    const wires = group(svg);
    const drawInput = inputs(svg, wires, mobile);
    const drawPolicy = policy(svg, mobile);
    const output = outputs(svg, wires, mobile);
    const decode = decoder(svg, wires, mobile, output.slots);
    let previous;
    render = () => {
      const time = reduced.matches ? duration : elapsed;
      const index = Math.min(3, Math.max(0, Math.floor((time - start) / cycle)));
      const phase = time - start - index * cycle;
      if (previous === undefined || time < start || previous < start) drawInput(time);
      drawPolicy(time, phase);
      decode(phase, index);
      output.draw(time);
      previous = time;
    };
    render();
  }

  function controls() {
    const label = playing ? "Pause" : elapsed === duration ? "Replay" : "Play";
    button.hidden = reduced.matches;
    button.toggleAttribute("data-playing",playing);
    button.setAttribute("aria-label", label+" AR VLA animation");
    button.querySelector("span").textContent = label;
  }

  function pause() {
    cancelAnimationFrame(frame);
    last = undefined;
    playing = false;
    controls();
  }

  function tick(now) {
    elapsed = Math.min(duration, elapsed + Math.min(now - (last ?? now),100));
    last = now;
    render();
    if (elapsed < duration) frame = requestAnimationFrame(tick);
    else {
      autoplay = false;
      pause();
    }
  }

  async function play(manual = false) {
    if (playing || reduced.matches || !await prepare()) return;
    if (playing || reduced.matches || !autoplay || (!manual && !visible)) return;
    if (elapsed === duration) elapsed = 0;
    playing = true;
    controls();
    frame = requestAnimationFrame(tick);
  }

  button.addEventListener("click", () => {
    autoplay = !playing;
    if (playing) return pause();
    if (figure.getBoundingClientRect().top < document.querySelector(".site-header").offsetHeight)
      figure.scrollIntoView({block:"start",behavior:"smooth"});
    play(true);
  });
  reduced.addEventListener("change", () => {
    pause();
    render();
    if (visible && autoplay) play();
  });
  narrow.addEventListener("change",layout);
  layout();
  controls();
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .27;
    if (visible && autoplay) play();
    else if (!visible && playing) pause();
  }, {threshold:.27}).observe(board);
})();
