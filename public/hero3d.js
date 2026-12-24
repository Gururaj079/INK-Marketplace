/* INK — 3D hero.
   A floating, exploded-view microchip over layered circuit boards, with orbiting rings,
   drifting components and light particles. Built with Three.js (r128, loaded from cdnjs).

   Safety: if Three.js or WebGL is unavailable, or anything throws, the original SVG circuit
   art stays visible. Rendering pauses off-screen / in background tabs, pixel ratio is capped,
   and particle counts drop on small screens so phones don't overheat or crash. */
(function () {
  "use strict";

  var hero = document.querySelector(".tech-hero");
  var mount = document.getElementById("hero-3d");
  if (!hero || !mount) return;

  function start() {
    if (!window.THREE) return; // CDN blocked → keep SVG fallback
    var THREE = window.THREE;

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var isSmall = window.matchMedia && window.matchMedia("(max-width: 700px)").matches;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSmall,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch (err) {
      return; // no WebGL → SVG fallback stays
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall ? 1.25 : 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    var canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;";
    mount.appendChild(canvas);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 3.6, 9.4);
    camera.lookAt(0, 0, 0);

    /* ---------- palette (matches the beige / ink / green site theme) ---------- */
    var INK = 0x15160f;
    var GREEN = 0xa7e783;
    var GREEN_DEEP = 0x2d5c32;
    var ORANGE = 0xff5a1f;
    var GOLD = 0xc9b27a;

    /* ---------- lights ---------- */
    scene.add(new THREE.AmbientLight(0xfff3dc, 0.75));
    var key = new THREE.DirectionalLight(0xffffff, 1.05);
    key.position.set(4, 8, 5);
    scene.add(key);
    var rim = new THREE.PointLight(GREEN, 1.6, 16);
    rim.position.set(-3, -1.5, 3);
    scene.add(rim);
    var warm = new THREE.PointLight(ORANGE, 0.7, 14);
    warm.position.set(4, 1, -2);
    scene.add(warm);

    var rig = new THREE.Group();
    scene.add(rig);

    /* ---------- procedural textures ---------- */
    function makeCanvas(size) {
      var c = document.createElement("canvas");
      c.width = c.height = size;
      return c;
    }

    function chipTexture() {
      var c = makeCanvas(512), g = c.getContext("2d");
      g.fillStyle = "#16170f";
      g.fillRect(0, 0, 512, 512);
      // fine brushed grid
      g.strokeStyle = "rgba(167,231,131,0.08)";
      g.lineWidth = 1;
      for (var i = 0; i <= 512; i += 16) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
      }
      // traces fanning out of the die
      g.strokeStyle = "rgba(167,231,131,0.55)";
      g.lineWidth = 2;
      g.lineCap = "round";
      var t = [
        [[256, 150], [256, 70], [180, 70], [180, 24]],
        [[300, 150], [300, 96], [380, 96], [380, 24]],
        [[150, 256], [70, 256], [70, 180], [24, 180]],
        [[150, 300], [96, 300], [96, 380], [24, 380]],
        [[362, 256], [440, 256], [440, 330], [488, 330]],
        [[362, 300], [416, 300], [416, 420], [488, 420]],
        [[220, 362], [220, 440], [300, 440], [300, 488]],
        [[300, 362], [300, 400], [380, 400], [380, 488]],
      ];
      t.forEach(function (p) {
        g.beginPath();
        g.moveTo(p[0][0], p[0][1]);
        for (var k = 1; k < p.length; k++) g.lineTo(p[k][0], p[k][1]);
        g.stroke();
        g.fillStyle = "#a7e783";
        g.beginPath(); g.arc(p[p.length - 1][0], p[p.length - 1][1], 4, 0, 6.283); g.fill();
      });
      // die
      g.fillStyle = "#0c0d08";
      g.strokeStyle = "rgba(167,231,131,0.9)";
      g.lineWidth = 3;
      g.beginPath();
      if (g.roundRect) g.roundRect(150, 150, 212, 212, 18); else g.rect(150, 150, 212, 212);
      g.fill(); g.stroke();
      // wordmark
      g.fillStyle = "#f4eddf";
      g.font = "800 76px 'DM Sans', 'Segoe UI', Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("INK", 256, 246);
      g.fillStyle = "#a7e783";
      g.font = "600 17px 'DM Sans', 'Segoe UI', Arial, sans-serif";
      g.fillText("STUDENT  EXCHANGE", 256, 304);
      // pin-1 marker
      g.fillStyle = "#ff5a1f";
      g.beginPath(); g.arc(178, 178, 7, 0, 6.283); g.fill();
      var tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      return tex;
    }

    function boardTexture(tint) {
      var c = makeCanvas(256), g = c.getContext("2d");
      g.clearRect(0, 0, 256, 256);
      g.strokeStyle = tint;
      g.lineWidth = 1.5;
      for (var i = 8; i < 256; i += 32) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
      }
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(8, 200); g.lineTo(72, 200); g.lineTo(72, 136); g.lineTo(168, 136); g.lineTo(168, 72); g.lineTo(248, 72);
      g.stroke();
      g.fillStyle = tint;
      [[8, 200], [248, 72], [72, 136], [168, 72]].forEach(function (p) {
        g.beginPath(); g.arc(p[0], p[1], 4, 0, 6.283); g.fill();
      });
      var tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    /* ---------- chip body ---------- */
    var chip = new THREE.Group();
    rig.add(chip);

    var top = new THREE.MeshStandardMaterial({ map: chipTexture(), roughness: 0.38, metalness: 0.35 });
    var side = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.5, metalness: 0.5 });
    var chipBody = new THREE.Mesh(new THREE.BoxGeometry(3, 0.34, 3), [side, side, top, side, side, side]);
    chip.add(chipBody);

    var edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(3.02, 0.36, 3.02)),
      new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.85 })
    );
    chip.add(edges);

    // pins — one InstancedMesh (cheap on mobile)
    var pinsPerSide = 9;
    var pinGeo = new THREE.BoxGeometry(0.12, 0.07, 0.34);
    var pinMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, metalness: 0.9 });
    var pins = new THREE.InstancedMesh(pinGeo, pinMat, pinsPerSide * 4);
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
    var idx = 0;
    for (var side4 = 0; side4 < 4; side4++) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Math.PI / 2) * side4);
      for (var p = 0; p < pinsPerSide; p++) {
        var off = (p - (pinsPerSide - 1) / 2) * 0.3;
        pos.set(off, -0.02, 1.62).applyQuaternion(q);
        m.compose(pos, q, s);
        pins.setMatrixAt(idx++, m);
      }
    }
    pins.instanceMatrix.needsUpdate = true;
    chip.add(pins);

    chip.position.y = 0.55;
    chip.rotation.y = Math.PI / 5;

    /* ---------- exploded layers beneath the chip ---------- */
    var layers = [];
    [
      { y: -0.35, color: "rgba(45,92,50,0.9)", fill: 0xf1e8d4, op: 0.55 },
      { y: -1.0, color: "rgba(21,22,15,0.75)", fill: 0xe6dac0, op: 0.5 },
      { y: -1.65, color: "rgba(255,90,31,0.8)", fill: 0xf4eddf, op: 0.45 },
    ].forEach(function (L, i) {
      var mat = new THREE.MeshStandardMaterial({
        map: boardTexture(L.color),
        color: L.fill,
        transparent: true,
        opacity: L.op,
        roughness: 0.8,
        metalness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      var plate = new THREE.Mesh(new THREE.BoxGeometry(4.3 - i * 0.2, 0.05, 4.3 - i * 0.2), mat);
      plate.position.y = L.y;
      plate.rotation.y = Math.PI / 5 + i * 0.12;
      var outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(plate.geometry),
        new THREE.LineBasicMaterial({ color: i === 2 ? ORANGE : i === 1 ? INK : GREEN_DEEP, transparent: true, opacity: 0.6 })
      );
      plate.add(outline);
      rig.add(plate);
      layers.push(plate);
    });

    // vertical "data beams" connecting the layers to the chip
    var beamMat = new THREE.LineBasicMaterial({ color: GREEN, transparent: true, opacity: 0.55 });
    var beamPts = [];
    [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].forEach(function (c) {
      beamPts.push(new THREE.Vector3(c[0], 0.4, c[1]), new THREE.Vector3(c[0], -1.65, c[1]));
    });
    var beams = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(beamPts), beamMat);
    beams.rotation.y = Math.PI / 5;
    rig.add(beams);

    /* ---------- orbit rings ---------- */
    function ring(radius, tube, color, opacity, tiltX, tiltZ) {
      var mesh = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 8, isSmall ? 72 : 128),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity })
      );
      mesh.rotation.x = Math.PI / 2 + tiltX;
      mesh.rotation.z = tiltZ;
      rig.add(mesh);
      return mesh;
    }
    var ringA = ring(3.1, 0.012, GREEN_DEEP, 0.75, 0.18, 0.1);
    var ringB = ring(3.8, 0.008, INK, 0.5, -0.32, 0.4);
    var ringC = ring(2.5, 0.01, ORANGE, 0.7, 0.55, -0.3);

    // orbiting components sitting on the rings
    var orbiters = [];
    function orbiter(geo, mat, ringMesh, radius, speed, phase) {
      var mesh = new THREE.Mesh(geo, mat);
      rig.add(mesh);
      orbiters.push({ mesh: mesh, ring: ringMesh, r: radius, speed: speed, phase: phase });
    }
    var greenMat = new THREE.MeshStandardMaterial({ color: GREEN, emissive: GREEN, emissiveIntensity: 0.55, roughness: 0.35 });
    var inkMat = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.4, metalness: 0.6 });
    var orangeMat = new THREE.MeshStandardMaterial({ color: ORANGE, emissive: ORANGE, emissiveIntensity: 0.4, roughness: 0.4 });
    orbiter(new THREE.SphereGeometry(0.13, 16, 12), greenMat, ringA, 3.1, 0.35, 0);
    orbiter(new THREE.BoxGeometry(0.34, 0.16, 0.16), inkMat, ringB, 3.8, -0.22, 2.1);
    orbiter(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 12), orangeMat, ringC, 2.5, 0.5, 4);
    orbiter(new THREE.OctahedronGeometry(0.15), greenMat, ringB, 3.8, -0.22, 5);
    orbiter(new THREE.SphereGeometry(0.08, 12, 10), inkMat, ringA, 3.1, 0.35, 3.3);

    /* ---------- particles ---------- */
    var count = isSmall ? 55 : 130;
    var pPos = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var r = 2.2 + Math.random() * 3.2;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
      pPos[i * 3 + 2] = Math.sin(a) * r;
    }
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    var particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: GREEN_DEEP, size: 0.045, transparent: true, opacity: 0.7, depthWrite: false })
    );
    rig.add(particles);

    // soft ground glow
    var glowC = makeCanvas(128), gg = glowC.getContext("2d");
    var grad = gg.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, "rgba(167,231,131,0.55)");
    grad.addColorStop(1, "rgba(167,231,131,0)");
    gg.fillStyle = grad; gg.fillRect(0, 0, 128, 128);
    var glow = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 7),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowC), transparent: true, depthWrite: false })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -2.1;
    rig.add(glow);

    /* ---------- sizing ---------- */
    function resize() {
      var w = mount.clientWidth || 1, h = mount.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = w / h < 0.9 ? 12.5 : 9.4;
      camera.updateProjectionMatrix();
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(mount);
    else window.addEventListener("resize", resize);

    /* ---------- pointer parallax ---------- */
    var targetX = 0, targetY = 0, curX = 0, curY = 0;
    function onPointer(e) {
      var r = hero.getBoundingClientRect();
      targetY = ((e.clientX - r.left) / r.width - 0.5) * 0.7;
      targetX = ((e.clientY - r.top) / r.height - 0.5) * 0.35;
    }
    if (!isSmall) hero.addEventListener("pointermove", onPointer, { passive: true });

    /* ---------- loop (pauses when hidden) ---------- */
    var clock = new THREE.Clock();
    var tmpV = new THREE.Vector3();
    var running = false, visible = true, raf = 0, lost = false;

    function frame() {
      raf = 0;
      if (!running || lost) return;
      var t = clock.getElapsedTime();
      curX += (targetX - curX) * 0.05;
      curY += (targetY - curY) * 0.05;
      rig.rotation.x = curX;
      rig.rotation.y = t * 0.16 + curY;
      rig.position.y = Math.sin(t * 0.9) * 0.1;
      chip.position.y = 0.55 + Math.sin(t * 1.3) * 0.07;
      layers.forEach(function (l, i) { l.position.y += Math.sin(t * 1.1 + i) * 0.0009; });
      ringA.rotation.z += 0.0016;
      ringB.rotation.z -= 0.0011;
      ringC.rotation.z += 0.0022;
      edges.material.opacity = 0.6 + Math.sin(t * 2.2) * 0.25;
      rim.intensity = 1.4 + Math.sin(t * 1.6) * 0.35;
      orbiters.forEach(function (o) {
        var ang = o.phase + t * o.speed;
        var v = tmpV.set(Math.cos(ang) * o.r, Math.sin(ang) * o.r, 0);
        v.applyEuler(o.ring.rotation);
        o.mesh.position.copy(v);
        o.mesh.rotation.x += 0.02;
        o.mesh.rotation.y += 0.03;
      });
      particles.rotation.y = -t * 0.04;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    }

    function setRunning(on) {
      if (reduceMotion) return;
      running = on && visible && !document.hidden;
      if (running && !raf) { clock.start(); raf = requestAnimationFrame(frame); }
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        setRunning(true);
      }, { threshold: 0.02 }).observe(hero);
    }
    document.addEventListener("visibilitychange", function () { setRunning(true); });

    canvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      lost = true;
      hero.classList.remove("hero-3d-on"); // fall back to the SVG art
    });
    canvas.addEventListener("webglcontextrestored", function () {
      lost = false;
      hero.classList.add("hero-3d-on");
      setRunning(true);
    });

    // first paint (also the only paint for reduced-motion users)
    rig.rotation.y = 0.5;
    renderer.render(scene, camera);
    hero.classList.add("hero-3d-on");
    if (!reduceMotion) setRunning(true);
  }

  function boot() {
    try { start(); } catch (err) { /* keep SVG fallback */ if (window.console) console.warn("INK 3D hero disabled:", err); }
  }

  if (window.THREE) boot();
  else window.addEventListener("load", boot, { once: true });
})();
