(() => {
  const figure = document.querySelector("[data-vla-story]");
  if (!figure) return;
  const board = figure.querySelector(".vla-board");
  const prepare = prepareMethodMedia(figure, board);
  const button = figure.querySelector("[data-vla-play]");
  const narrow = matchMedia("(max-width: 820px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const blue = "#527eb9", teal = "#248c86", gold = "#c08b36";
  const sub = n => String(n).replace(/\d/g, d => "₀₁₂₃₄₅₆₇₈₉"[d]);
  const progress = (t, start, span) => Math.max(0, Math.min(1, (t - start) / span));
  const ease = t => t * t * (3 - 2 * t);
  const cycle = 1920, start = 3940, duration = start + cycle * 4;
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

  function fade(el, opacity) { el.style.opacity = opacity.toFixed(3); }

  // Settled parts of the diagram stay still while the next stage runs.
  function stage(draw, end) {
    let previous;
    return t => {
      const time = Math.min(t,end);
      if (time !== previous) draw(time);
      previous = time;
    };
  }

  // Animate along the same SVG path that defines the connector.
  function signal(parent, d, color = blue, base = true) {
    if (base) line(parent, d, color).setAttribute("opacity", .34);
    const pulse = line(parent, d, color, 3);
    pulse.setAttribute("pathLength", 100);
    pulse.setAttribute("stroke-dasharray", "7 110");
    return phase => {
      if (phase === 0 || phase === 1) {
        pulse.style.opacity = "0";
        return;
      }
      fade(pulse, Math.min(1, phase * 8, (1 - phase) * 8));
      pulse.setAttribute("stroke-dashoffset", 7 - phase * 107);
    };
  }

  function context(svg, mobile) {
    const w = mobile ? 350 : 912, h = mobile ? 217 : 135;
    const defs = node(svg, "defs", {});
    const grad = node(defs, "linearGradient", {id:"vla-glass", x2:".9", y2:"1"});
    node(grad, "stop", {offset:0, "stop-color":"#f6faff"});
    node(grad, "stop", {offset:1, "stop-color":"#d9e7fc"});
    const modelX = mobile ? 202 : 738;
    const historyY = mobile ? 167 : 75;
    const first = mobile ? 1 : 234, step = mobile ? 133 : 168;
    const width = mobile ? 82 : 104;
    text(svg, 1, 24, "Policy inputs", "heading", "start");
    text(svg, first, mobile ? 130 : 24, "Interleaved history", mobile ? "label" : "heading", "start");
    const prompts = group(svg);
    box(prompts, 1, 43, 165, 26, "#e8eff8", "#c3d4e8");
    text(prompts, 83, 60, "System prompt", "label");
    box(prompts, 1, 75, 165, 29, "#eef4fb", "#c3d4e8");
    text(prompts, 83, 94, "“Stack the green block”", "label");
    const inputs = signal(svg, mobile ? "M166 58 H199" : "M166 75 H233");
    const history = signal(svg, mobile ? "M308 143 Q308 120 274 99" : "M674 75 H735");
    line(svg, mobile ? "M193 54l6 4-6 4" : "M729 71l6 4-6 4",blue);
    const frames = [...board.querySelectorAll("img[data-src]")];
    const actions = [];
    frames.forEach((image, i) => {
      const x = first + step * i;
      image.style.left = x / w * 100 + "%";
      image.style.top = (historyY - width * 9/32) / h * 100 + "%";
      if (i === 2) return;
      const action = group(svg, x + (step + width) / 2, historyY);
      line(action, `M${(width-step)/2} 0 H${(step-width)/2}`);
      box(action, -19, -13, 38, 26, "#fff5dc", "#dfc48b");
      text(action, 0, 4, i ? "aₜ₋₁" : "aₜ₋₂", "token value");
      actions.push(action);
    });
    const model = group(svg, modelX, mobile ? 18 : 31, "shadow");
    const mw = w - modelX - 7;
    for (let i = 2; i >= 0; i--)
      box(model, 3*i, 3*i, mw, 75, "url(#vla-glass)", "#a1bbdc", 10);
    const layers = [0,1,2].map(i => {
      const layer = group(model, mw/2, 26 - i*5);
      node(layer, "path", {d:"M-18 0 L0 -8 L18 0 L0 8Z", fill:["#80a7d9","#b2cced","#d2e5fc"][i], stroke:blue});
      return layer;
    });
    text(model, mw/2, 50, "AR VLA", "label");
    text(model, mw/2, 65, "Native LM head");
    line(svg, `M0 ${h-4} H${w}`, "#d5deeb");
    return t => {
      inputs(progress(t, 120, 450));
      history(progress(t, 1210, 490));
      frames.forEach((img, i) => {
        const p = ease(progress(t, 260 + i*400, 430));
        fade(img, .55 + .45*p);
        img.style.transform = `translateY(${(1-p)*5}px)`;
      });
      actions.forEach((a,i) => fade(a, .35 + .65*progress(t, 500 + i*400, 330)));
      layers.forEach((layer,i) => {
        const pulse = Math.sin(Math.PI*progress(t, 1400+i*100, 650));
        layer.setAttribute("transform", `translate(${mw/2} ${26-i*5-pulse*5})`);
      });
    };
  }

  function training(svg, mobile) {
    const w = mobile ? 350 : 300;
    const top = mobile ? 88 : 102, gap = mobile ? 44 : 54, dx = w-94;
    text(svg, 1, 28, "Supervised fine-tuning", "heading", "start");
    text(svg, 1, 48, "Shuffle query–value pairs within each command", "", "start");
    const pairs = [["Lx","v₁"], ["Lgrip","v₇"], ["Rrz","v₁₃"]];
    const paths = group(svg);
    function pair(x, y, fields) {
      const g = group(svg, x, y, "shadow");
      box(g, 0, -17, 93, 34, "#f9fcff", "#c4d4e5", 8);
      box(g, 4, -13, 43, 26, "#e0f3ef", "#9bcec8", 5);
      text(g, 25, 4, fields[0], "query");
      const value = group(g);
      box(value, 51, -13, 38, 26, "#fff1cd", "#dfc186", 5);
      text(value, 70, 4, fields[1], "token value");
      return {g, value};
    }
    const lanes = pairs.map((fields, i) => {
      const y = top + gap*i, end = top + gap*[1,2,0][i];
      const from = pair(1,y,fields), to = pair(dx,end,fields);
      const moving = pair(0,0,fields);
      const d = `M94 ${y} C${w*.51} ${y} ${w*.49} ${end} ${dx} ${end}`;
      const travel = signal(paths, d, [teal,blue,"#8872ad"][i]);
      return t => {
        const p = ease(progress(t,1710+i*490,650));
        travel(p);
        fade(from.g, 1-.23*p);
        fade(to.g, .32 + .68*progress(p,.81,.19));
        fade(moving.g, Math.min(1,p*6,(1-p)*6));
        moving.g.setAttribute("transform", `translate(${1+(dx-1)*p} ${y+(end-y)*ease(p)})`);
        const pulse = Math.sin(Math.PI*progress(t,3330,610));
        to.value.setAttribute("transform", `translate(0 ${-4*pulse})`);
        fade(to.value, .66 + .34*progress(t,3330,250));
      };
    });
    for (const x of [47, dx+46]) text(svg,x,top+gap*2+32,"⋯","label");
    const legend = group(svg, 1, mobile ? 233 : 279);
    box(legend, 0,-9,10,10,"#d2efea","#7ab5b0",3);
    text(legend, 16,0,"Query · no loss","query","start");
    box(legend, 116,-9,10,10,"#ffebbb","#d4ae65",3);
    text(legend, 132,0,"Value · cross-entropy loss","value","start");
    if (mobile) line(svg,"M0 256H350","#d5deeb");
    return t => lanes.forEach(move => move(t));
  }

  function inference(svg, mobile) {
    const w = mobile ? 350 : 570, center = w/2;
    const step = (w - (mobile ? 16 : 46))/14, tile = step - (mobile ? 1.5 : 4);
    const cache = center-90, right = w-4, slot = mobile ? 75 : 109;
    text(svg, 0, 28, "RL and deployment", "heading", "start");
    text(svg, 0, 48, "Decode all 14 fields in parallel from one cached prefix", "", "start");
    const wires = group(svg);
    const prefix = group(svg, cache, 67, "shadow");
    box(prefix, 0,0,180,31,"url(#vla-glass)","#a1bbdc",8);
    text(prefix, 53,20,"Cached prefix","label");
    const memory = Array.from({length:4},(_,i) => {
      box(prefix,104+i*17,9,13,13,"#eef5ff","#bbcee7",3);
      return box(prefix,104+i*17,9,13,13,"#edc16c","#d6ab5a",3);
    });
    const collect = group(svg,center,218);
    box(collect,-67,-12,134,24,"#fff5de","#ddc48d");
    text(collect,0,4,"Complete command","value");
    const fields = ["x","y","z","rx","ry","rz","grip"];
    const channels = Array.from({length:14},(_,i) => {
      const x = center + (i-6.5)*step;
      const port = center+(i-6.5)*9;
      const incoming = signal(wires,`M${port} 98 C${port} 113 ${x} 108 ${x} 130`,teal);
      const outgoing = signal(wires,`M${x} 178 C${x} 198 ${port} 192 ${port} 206`,gold);
      const field = group(svg,x,130);
      box(field,-tile/2,0,tile,22,"#e0f3ef","#92c7c3",5);
      const name = (i<7?"L":"R")+fields[i%7];
      const query = text(field,0,15,name,"query field");
      if (mobile && name.length>4) {
        query.setAttribute("textLength", tile-2);
        query.setAttribute("lengthAdjust","spacingAndGlyphs");
      }
      const value = group(field);
      box(value,-tile/2,26,tile,22,"#fff0c9","#dfc186",5);
      text(value,0,41,"v"+sub(i+1),"token value");
      return phase => {
        incoming(progress(phase,0,420));
        fade(value,.23+.77*ease(progress(phase,390,230)));
        value.setAttribute("transform",`translate(0 ${-3*Math.sin(Math.PI*progress(phase,400,350))})`);
        outgoing(progress(phase,620,390));
      };
    });
    const returnPath = signal(wires, `M${right-14} 288 H${right-9} Q${right} 288 ${right} 278 V92 Q${right} 82 ${right-10} 82 H${center+90}`);
    line(wires,`M${center+96} 78 l-6 4 6 4`,blue,1.5);
    text(svg, center+98, 74, "Append", "", "start");
    const slots = memory.map((cell,i) => {
      const x = center + (i-1.5)*slot;
      const append = signal(wires, `M${x} 280 Q${x} 288 ${x+9} 288 H${right-14}`,blue,i===0);
      if (i) line(wires, `M${x} 280 Q${x} 288 ${x+9} 288`, "#b3c6dd");
      const send = signal(wires, `M${center} 230 C${center} 242 ${x} 236 ${x} 248`,gold);
      const command = group(svg,x,264);
      const width = slot*.84;
      box(command,-width/2,-16,width,32,"#eef2f6","#c6d3e2",7);
      const active = group(command);
      box(active,-width/2,-16,width,32,"#fff1cf","#dbb469",7);
      for(let j=0;j<14;j++) {
        const size = mobile ? 3.2 : 4.6;
        box(active, -1+(j%7)*(size+1.5), j<7?-size-1:1,size,size,"#c89438","none",1);
      }
      text(command,-width/4,5,"c"+sub(i+1),"token value");
      if(i<3) line(wires,`M${x+width/2} 264 h${slot-width} m-4 -3 l4 3 -4 3`, "#a7bace");
      return t => {
        const phase = t-start-i*cycle;
        const p = ease(progress(phase,1080,230));
        send(progress(phase,960,300));
        append(progress(phase,1290,230));
        fade(active,p);
        fade(cell,ease(progress(phase,1670,220)));
        command.setAttribute("transform",`translate(${x} ${264-4*Math.sin(Math.PI*p)})`);
      };
    });
    text(svg,center,310,"Four commands per action chunk · 20 Hz control","label");
    return t => {
      const phase = t < start ? -1 : Math.min(t-start,4*cycle-1)%cycle;
      channels.forEach(move => move(phase));
      fade(collect,.42+.58*ease(progress(phase,820,220)));
      slots.forEach(move => move(t));
      returnPath(progress(phase,1520,360));
    };
  }

  function layout() {
    const mobile = narrow.matches;
    const stages = [context, training, inference].map((draw,i) => {
      const svg = board.querySelectorAll("svg")[i];
      svg.replaceChildren();
      svg.setAttribute("viewBox","0 0 " + (mobile ? ["350 217","350 260","350 324"] : ["912 135","300 320","570 320"])[i]);
      return stage(draw(svg,mobile), [2250,start,duration][i]);
    });
    render = () => stages.forEach(draw => draw(reduced.matches ? duration : elapsed));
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
